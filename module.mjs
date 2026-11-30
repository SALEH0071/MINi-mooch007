// @ts-check
import { appRoot } from "@prisma/composer";
import { dataContract, postgres } from "@prisma/composer-prisma-cloud/orm";
import web from "./service.mjs";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const data = dataContract(contractJson);

export default appRoot("prisma-postgres-purple-diamond", ({ provision }) => {
  const db = provision(
    postgres({ name: "db", contract: data, config: "./prisma.config.ts" }),
  );
  provision(web, { deps: { db } });
});
