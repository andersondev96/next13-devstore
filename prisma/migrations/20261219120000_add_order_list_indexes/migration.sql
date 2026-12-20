-- Índices para a listagem paginada e o contador de pedidos ativos da conta.
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");
CREATE INDEX "Order_userId_status_idx" ON "Order"("userId", "status");
