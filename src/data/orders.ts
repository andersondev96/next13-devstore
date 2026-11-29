import { getOrdersByUserId as getOrdersFromStore, getStoredOrders, type StoredOrder } from "@/lib/order-store";

export type OrderItem = StoredOrder["items"][number];
export type Order = StoredOrder;

export async function getOrdersByUserId(userId: string): Promise<Order[]> {
  return getOrdersFromStore(userId);
}
