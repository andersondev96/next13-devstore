import { describe, expect, it } from 'vitest'
import { toStoredOrderStatus } from '@/lib/order-status'

describe('toStoredOrderStatus', () => {
  it('shows a paid card order as confirmed and a paid Pix order as processing', () => {
    expect(toStoredOrderStatus('PAID', 'Cartão de crédito')).toBe('Confirmada')
    expect(toStoredOrderStatus('PAID', 'PIX')).toBe('Processando')
  })

  it('maps pending and canceled orders to the requested labels', () => {
    expect(toStoredOrderStatus('PENDING', 'Cartão de crédito')).toBe(
      'Processando',
    )
    expect(toStoredOrderStatus('CANCELED', 'PIX')).toBe('Cancelada')
  })
})
