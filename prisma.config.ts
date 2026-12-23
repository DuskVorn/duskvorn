import "dotenv/config";
import { definePrismaConfig } from "prisma/config";
import {
  defineConfig as definePostgresConfig,
  postgres15,
  postgresDriver,
  prisma7Schema,
} from "@prisma/orm-postgres/config";

export default definePrismaConfig({
  orm: definePostgresConfig({
    contract: prisma7Schema("prisma/schema.prisma", {
      // Prisma ORM 8 requires PostgreSQL 15+. Use the oldest supported
      // capability so the contract remains compatible with the full
      // supported PostgreSQL range, including CI's PostgreSQL 16 service.
      requiredCapabilities: [...postgres15, ...postgresDriver],
    }),
    output: "generated/prisma8",
    db: {
      connection: process.env["DATABASE_URL"],
    },
  }),
});
