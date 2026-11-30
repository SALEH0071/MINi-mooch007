import { and, or } from "@prisma/orm-postgres/orm-client";
import service from "../../service.mjs";

/** ── MiniMooch database access (Prisma 8 via the Composer service) ───────
 *  The app never reads DATABASE_URL: the client comes from the service
 *  declaration (`service.load()`), wired to the app's Postgres database on
 *  Prisma Compute and to the local emulator under `prisma dev`. The client
 *  is built once on the first query — never at module scope, because
 *  `next build` imports every route module without the runtime environment.
 *
 *  The Prisma 8 client is fluent (`db.client.orm.public.User.where(…).first()`).
 *  To keep the app's data access in one place, this module exposes the same
 *  small repository API the app has always used (`db.user.findUnique(…)`,
 *  `db.$transaction(…)`) on top of that client.                        */

/** Model repos the app uses, mapped to their contract model names. */
const MODELS: Record<string, string> = {
  user: "User",
  listing: "Listing",
  transaction: "Transaction",
  notification: "Notification",
  message: "Message",
  supportMessage: "SupportMessage",
  payment: "Payment",
  loginCode: "LoginCode",
  badgeAward: "BadgeAward",
};

/* eslint-disable @typescript-eslint/no-explicit-any */

let binding: any;

/** The Prisma 8 client, built on the first query of the process. */
function client(): any {
  if (!binding) binding = (service as any).load().db;
  return binding.client;
}

function collectionOf(source: any, model: string): any {
  return source.orm.public[model];
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** Translate one old-style filter value into a predicate on the row proxy. */
function valueCondition(row: any, field: string, value: any): any {
  const f = row[field];
  if (value === null) return f.isNull();
  if (value instanceof Date || typeof value !== "object" || Array.isArray(value)) return f.eq(value);
  const conds: any[] = [];
  if ("in" in value) conds.push(f.in(value.in));
  if ("gt" in value) conds.push(f.gt(value.gt));
  if ("gte" in value) conds.push(f.gte(value.gte));
  if ("lt" in value) conds.push(f.lt(value.lt));
  if ("lte" in value) conds.push(f.lte(value.lte));
  if ("not" in value) conds.push(f.neq(value.not));
  if ("contains" in value) conds.push(f.ilike(`%${escapeLike(String(value.contains))}%`));
  if (conds.length === 1) return conds[0];
  if (conds.length > 1) return and(...conds);
  return f.eq(value);
}

/** Translate an old-style `where` object into a `.where(...)` predicate. */
function wherePredicate(where: any): (row: any) => any {
  return (row) => {
    const conds: any[] = [];
    for (const [key, value] of Object.entries(where)) {
      if (key === "OR" || key === "AND") {
        const combine = key === "OR" ? or : and;
        const subs = (value as any[]).map((sub) => wherePredicate(sub)(row));
        conds.push(subs.length === 1 ? subs[0] : combine(...subs));
      } else {
        conds.push(valueCondition(row, key, value));
      }
    }
    if (conds.length === 1) return conds[0];
    return and(...conds);
  };
}

/** Old-style `orderBy: { field: "desc" }` → the fluent order callback. */
function applyOrderBy(collection: any, orderBy: any): any {
  const [field, direction] = Object.entries(orderBy ?? {})[0] ?? [];
  if (!field) return collection;
  return collection.orderBy((row: any) =>
    direction === "desc" ? row[field].desc() : row[field].asc(),
  );
}

/** Old-style `select` / `include` → `.select(...)` and chained `.include(...)`. */
function applyProjections(collection: any, query: any): any {
  let out = collection;
  if (query?.select) {
    const keys = Object.keys(query.select).filter((k) => (query.select as any)[k]);
    if (keys.length) out = out.select(...keys);
  }
  if (query?.include) {
    for (const [rel, spec] of Object.entries(query.include)) {
      out = out.include(rel, (branch: any) => {
        const s = spec as any;
        if (!s || s === true) return branch;
        let b = branch;
        if (s.select) {
          const keys = Object.keys(s.select).filter((k) => s.select[k]);
          if (keys.length) b = b.select(...keys);
        }
        b = applyOrderBy(b, s.orderBy);
        if (typeof s.take === "number") b = b.limit(s.take);
        if (typeof s.skip === "number") b = b.offset(s.skip);
        return b;
      });
    }
  }
  return out;
}

function applyQuery(collection: any, query: any): any {
  let out = collection;
  if (query?.where && Object.keys(query.where).length) {
    out = out.where(wherePredicate(query.where));
  }
  out = applyProjections(out, query);
  out = applyOrderBy(out, query?.orderBy);
  if (typeof query?.take === "number") out = out.limit(query.take);
  if (typeof query?.skip === "number") out = out.offset(query.skip);
  return out;
}

/** Resolve an old-style update payload — `{ increment }`/`{ decrement }`
 *  read the row's current value, everything else is written as is. */
function updatePatch(data: any, row: any): any {
  const patch: any = {};
  for (const [key, value] of Object.entries(data)) {
    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !(value instanceof Date)
    ) {
      const v: any = value;
      if ("increment" in v) {
        if (!row) throw new Error("increment needs the row's current value");
        patch[key] = row[key] + v.increment;
        continue;
      }
      if ("decrement" in v) {
        if (!row) throw new Error("decrement needs the row's current value");
        patch[key] = row[key] - v.decrement;
        continue;
      }
    }
    patch[key] = value;
  }
  return patch;
}

/** One model's repository: the app's data-access API on the Prisma 8 client.
 *  `getSource()` yields the client or a transaction; `inTx` tells whether
 *  a repo method that wants a transaction is already inside one.          */
function modelRepo(model: string, getSource: () => any, inTx: boolean): any {
  const coll = () => collectionOf(getSource(), model);
  const inTransaction = (fn: (source: any) => any) =>
    inTx ? fn(getSource()) : client().transaction(fn);

  return {
    async findUnique(query: any) {
      return applyQuery(coll(), query).first();
    },
    async findFirst(query: any) {
      return applyQuery(coll(), query).first();
    },
    async findMany(query: any) {
      return applyQuery(coll(), query).all();
    },
    async create(query: any) {
      return coll().create(query?.data ?? query);
    },
    async update(query: any) {
      // Increment/decrement need the row's current value; read+write runs in
      // one transaction so a concurrent write cannot slip between them.
      return inTransaction(async (source) => {
        const row = await applyQuery(collectionOf(source, model), query).first();
        if (!row) throw new Error("Record to update not found");
        return applyQuery(collectionOf(source, model), { where: query.where }).update(
          updatePatch(query.data, row),
        );
      });
    },
    async updateMany(query: any) {
      const data = query?.data ?? {};
      const needsRows = Object.values(data).some(
        (v) =>
          v !== null &&
          typeof v === "object" &&
          !Array.isArray(v) &&
          !(v instanceof Date) &&
          ("increment" in (v as any) || "decrement" in (v as any)),
      );
      if (!needsRows) {
        const count = await applyQuery(coll(), { where: query?.where }).updateAndCount(
          updatePatch(data, null),
        );
        return { count };
      }
      return inTransaction(async (source) => {
        const rows = await applyQuery(collectionOf(source, model), query).all();
        for (const row of rows) {
          await applyQuery(collectionOf(source, model), {
            where: { id: (row as any).id },
          }).update(updatePatch(data, row));
        }
        return { count: rows.length };
      });
    },
    async deleteMany(query?: any) {
      const count = await applyQuery(coll(), { where: query?.where }).deleteAndCount();
      return { count };
    },
    async count(query?: any) {
      const result = await applyQuery(coll(), query).aggregate((a: any) => ({
        total: a.count(),
      }));
      return result.total;
    },
  };
}

function modelFacade(model: string, getSource: () => any, inTx: boolean): any {
  return new Proxy({} as Record<string, unknown>, {
    get(_target, method) {
      return (...args: any[]) => {
        const repo = modelRepo(model, getSource, inTx);
        return (repo as any)[method as string](...args);
      };
    },
  });
}

/** A transaction handle with the same repository API, bound to `tx`. */
function txFacade(tx: any): any {
  return new Proxy({} as Record<string, unknown>, {
    get(_target, prop) {
      if (typeof prop === "string" && prop === "$transaction") {
        return (fn: (inner: any) => Promise<unknown>) =>
          tx.transaction((inner: any) => fn(txFacade(inner)));
      }
      const model = MODELS[prop as string];
      if (!model) return undefined;
      return modelFacade(model, () => tx, true);
    },
  });
}

export const db: any = new Proxy({} as Record<string, unknown>, {
  get(_target, prop) {
    if (typeof prop === "string" && prop === "$transaction") {
      return (fn: (tx: any) => Promise<unknown>) =>
        client().transaction((tx: any) => fn(txFacade(tx)));
    }
    const model = MODELS[prop as string];
    if (!model) return undefined;
    return modelFacade(model, client, false);
  },
});

/* eslint-enable @typescript-eslint/no-explicit-any */
