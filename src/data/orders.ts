import {
  getAccountOrderSummaryByUserId,
  getOrdersPageByUserId,
  getStoredOrders,
  type OrdersPage,
  type OrdersPageOptions,
  type StoredOrder,
} from "@/lib/order-store";

export type OrderItem = StoredOrder["items"][number];
export type Order = StoredOrder;

export async function getOrdersByUserId(
  userId: string,
  options?: OrdersPageOptions,
): Promise<Order[]> {
  if (!options) return getStoredOrders(userId);
  return (await getOrdersPageByUserId(userId, options)).orders;
}

export async function getOrdersPage(
  userId: string,
  options?: OrdersPageOptions,
): Promise<OrdersPage> {
  return getOrdersPageByUserId(userId, options);
}

export async function getAccountOrderSummary(userId: string) {
  return getAccountOrderSummaryByUserId(userId);
}
