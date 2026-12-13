-- Add indexes used by catalog filtering and sorting.
CREATE INDEX "Product_featured_idx" ON "Product"("featured");
CREATE INDEX "Product_price_idx" ON "Product"("price");
CREATE INDEX "Product_rating_idx" ON "Product"("rating");
