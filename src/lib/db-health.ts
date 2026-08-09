import { prisma } from "@/lib/prisma";

/**
 * Verifica se a aplicação consegue se conectar e executar uma query
 * simples no banco de dados configurado.
 *
 */
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    console.error("Falha na conexão com o banco de dados:", error);
    return false;
  }
}
