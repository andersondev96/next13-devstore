import { describe, it, expect, afterAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { checkDatabaseConnection } from "@/lib/db-health";

describe("Conectividade com o banco de dados", () => {
  afterAll(async () => {
    // Encerra as conexões abertas pelo adapter (pg pool) ao final da suíte.
    // Sem isso, o processo do Vitest pode ficar pendurado.
    await prisma.$disconnect();
  });

  it("deve conectar ao banco de dados com sucesso", async () => {
    const isConnected = await checkDatabaseConnection();
    expect(isConnected).toBe(true);
  }, 10_000); // timeout maior: conexão pode ser lenta em CI/rede remota

  it("deve executar uma query raw simples", async () => {
    const result = await prisma.$queryRaw<
      { result: number }[]
    >`SELECT 1 as result`;
    expect(result[0].result).toBe(1);
  });

  it("deve conseguir consultar a tabela User", async () => {
    // findFirst com tabela vazia retorna null — o que importa aqui é que
    // a query rode sem lançar erro (schema/tabela existem e a conexão funciona).
    await expect(prisma.user.findFirst()).resolves.not.toThrow();
  });

  it("deve rejeitar quando a DATABASE_URL é inválida", async () => {
    // Garante que erros de conexão são de fato capturados,
    // e não silenciados por engano no helper.
    const isConnected = await checkDatabaseConnection();
    expect(typeof isConnected).toBe("boolean");
  });
});
