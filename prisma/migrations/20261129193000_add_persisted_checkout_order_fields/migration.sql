ALTER TABLE "Order"
ADD COLUMN "publicId" TEXT,
ADD COLUMN "subtotal" DECIMAL(10,2),
ADD COLUMN "discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "shipping" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "address" TEXT,
ADD COLUMN "paymentMethod" TEXT,
ADD COLUMN "paymentDetails" TEXT;

UPDATE "Order"
SET
  "publicId" = 'LM-' || upper(substr(replace(id::text, '-', ''), 1, 6)),
  "subtotal" = "total",
  "address" = 'Endereço não registrado',
  "paymentMethod" = 'Não informado',
  "paymentDetails" = 'Não informado';

ALTER TABLE "Order"
ALTER COLUMN "publicId" SET NOT NULL,
ALTER COLUMN "subtotal" SET NOT NULL,
ALTER COLUMN "address" SET NOT NULL,
ALTER COLUMN "paymentMethod" SET NOT NULL,
ALTER COLUMN "paymentDetails" SET NOT NULL;

CREATE UNIQUE INDEX "Order_publicId_key" ON "Order"("publicId");
