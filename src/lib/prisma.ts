import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

let _prisma: PrismaClient | any;
const PRISMA_SCHEMA_VERSION = "20261129-persisted-orders-neighborhood-v2";

// Os testes unitários não precisam iniciar uma conexão com o PostgreSQL. Fora
// deles, a aplicação deve sempre usar o banco configurado; um mock em
// desenvolvimento escondia erros de configuração e fazia o login parecer
// funcionar sem persistir os dados.
if (process.env.NODE_ENV === "test") {
  const mock: any = {
    $queryRaw: async () => [{ result: 1 }],
    $disconnect: async () => {},
    user: {
      findFirst: async () => null,
      findUnique: async () => null,
      findMany: async () => [],
      create: async (_: any) => null,
      update: async (_: any) => null,
      findUniqueOrThrow: async () => {
        throw new Error("Not implemented in test mock");
      },
    },
    $transaction: async (fn: any) => {
      const tx = {
        user: mock.user,
        address: {
          deleteMany: async () => {},
          upsert: async () => {},
        },
      };
      return fn(tx);
    },
  };

  _prisma = mock as unknown as PrismaClient;
} else {
  const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
    prismaSchemaVersion: string | undefined;
  };

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL não configurada. Defina a conexão do PostgreSQL antes de iniciar a aplicação.",
    );
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });

  if (globalForPrisma.prismaSchemaVersion !== PRISMA_SCHEMA_VERSION) {
    globalForPrisma.prisma = new PrismaClient({ adapter });
    globalForPrisma.prismaSchemaVersion = PRISMA_SCHEMA_VERSION;
  }

  _prisma = globalForPrisma.prisma;

  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = _prisma;
}

export const prisma = _prisma as PrismaClient;
