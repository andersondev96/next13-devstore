-- Corrige dados antigos antes de criar a constraint de integridade.
-- Para cada usuário, mantém como padrão o endereço marcado mais antigo;
-- quando nenhum estava marcado, escolhe o primeiro criado.
WITH ranked_addresses AS (
    SELECT
        "id",
        ROW_NUMBER() OVER (
            PARTITION BY "userId"
            ORDER BY "isDefault" DESC, "createdAt" ASC, "id" ASC
        ) AS position
    FROM "Address"
)
UPDATE "Address" AS address
SET "isDefault" = ranked.position = 1
FROM ranked_addresses AS ranked
WHERE address."id" = ranked."id";

-- Um usuário pode ter vários endereços, mas somente um pode ser padrão.
CREATE UNIQUE INDEX "Address_one_default_per_user_idx"
ON "Address" ("userId")
WHERE "isDefault" = true;
