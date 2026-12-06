ALTER TABLE "Product"
ADD COLUMN "stripeProductId" TEXT;

CREATE UNIQUE INDEX "Product_stripeProductId_key"
ON "Product"("stripeProductId");
