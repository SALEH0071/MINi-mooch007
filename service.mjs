// @ts-check
import nextjs from "@prisma/composer/nextjs";
import { compute } from "@prisma/composer-prisma-cloud";
import { dataContract, postgres } from "@prisma/composer-prisma-cloud/orm";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const contract = dataContract(contractJson);

export default compute({
  name: "web",
  deps: { db: postgres(contract) },
  build: nextjs({ module: import.meta.url, appDir: "." }),
});
