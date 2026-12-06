export type StoredOrderStatus = 'Processando' | 'Confirmada' | 'Cancelada'
export type PersistedOrderStatus =
  | 'PENDING'
  | 'PAID'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELED'

export function toStoredOrderStatus(
  status: PersistedOrderStatus,
  paymentMethod: string,
): StoredOrderStatus {
  if (status === 'CANCELED') return 'Cancelada'
  if (status === 'PENDING' || (status === 'PAID' && paymentMethod === 'PIX')) {
    return 'Processando'
  }
  return 'Confirmada'
}
