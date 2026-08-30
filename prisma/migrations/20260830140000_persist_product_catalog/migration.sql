-- Mantém o identificador numérico exposto pela API sem abrir mão do UUID
-- interno usado pelos relacionamentos do catálogo.
CREATE SEQUENCE "Product_externalId_seq";

ALTER TABLE "Product"
ADD COLUMN "externalId" INTEGER;

ALTER TABLE "Product"
ADD COLUMN "ratingCount" INTEGER NOT NULL DEFAULT 0;

ALTER SEQUENCE "Product_externalId_seq"
OWNED BY "Product"."externalId";

ALTER TABLE "Product"
ALTER COLUMN "externalId" SET DEFAULT nextval('"Product_externalId_seq"');

SELECT setval(
    '"Product_externalId_seq"',
    COALESCE((SELECT MAX("externalId") FROM "Product"), 0) + 1,
    false
);

UPDATE "Product"
SET "externalId" = nextval('"Product_externalId_seq"')
WHERE "externalId" IS NULL;

ALTER TABLE "Product"
ALTER COLUMN "externalId" SET NOT NULL;

CREATE UNIQUE INDEX "Product_externalId_key" ON "Product"("externalId");

ALTER TYPE "Size" ADD VALUE IF NOT EXISTS 'S34';
ALTER TYPE "Size" ADD VALUE IF NOT EXISTS 'S35';
