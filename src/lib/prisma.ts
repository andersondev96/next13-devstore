import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

let _prisma: PrismaClient | any;

// If running tests, or running locally without a DATABASE_URL, provide a
// lightweight mock so the dev server and tests don't fail when PostgreSQL is
// not available. In production we always use the real Prisma client.
if (
  process.env.NODE_ENV === "test" ||
  (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production")
) {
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
  };

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });

  _prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
      adapter,
    });

  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = _prisma;
}

export const prisma = _prisma as PrismaClient;
