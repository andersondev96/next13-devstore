import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CheckoutPageContent } from '@/app/(store)/checkout/checkout-page-content-client'
import { useCart } from '@/context/cart-context'
import { placeOrderAction } from '@/app/api/checkout/actions'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock('@/context/cart-context', () => ({
  useCart: vi.fn(),
}))

vi.mock('@/app/api/checkout/actions', () => ({
  placeOrderAction: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const useCartMock = vi.mocked(useCart)
const placeOrderActionMock = vi.mocked(placeOrderAction)

beforeEach(() => {
  useCartMock.mockReturnValue({
    items: [{
      productId: 1,
      title: 'Camiseta Lumen',
      price: 99.9,
      image: '/camiseta.png',
      quantity: 1,
      stock: 10,
      size: 'M',
    }],
    totalPrice: 99.9,
    coupon: null,
    discount: 0,
    totalWithDiscount: 99.9,
    isLoading: false,
    clearCart: vi.fn(),
  } as unknown as ReturnType<typeof useCart>)
  placeOrderActionMock.mockResolvedValue({
    success: true,
    message: 'Pedido confirmado com sucesso.',
    orderId: 'LM-ABC123',
    total: 99.9,
  })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('CheckoutPageContent', () => {
  it('avança pelas etapas e impede seguir com endereço inválido', async () => {
    const user = userEvent.setup()

    render(<CheckoutPageContent addresses={[]} />)

    await user.click(screen.getByRole('button', { name: 'Continuar para endereço' }))
    await user.click(screen.getByRole('button', { name: 'Continuar para pagamento' }))

    expect(screen.getByText('Dê um nome para o endereço.')).toBeInTheDocument()
  })

  it('confirma o pedido e mostra a tela de sucesso', async () => {
    const user = userEvent.setup()

    render(
      <CheckoutPageContent
        addresses={[{
          id: 'address-1',
          label: 'Casa',
          recipientName: 'Cliente Teste',
          street: 'Rua das Flores',
          number: '123',
          complement: '',
          zipCode: '01000-000',
          city: 'São Paulo',
          state: 'SP',
          isDefault: true,
        }]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Continuar para endereço' }))
    await user.click(screen.getByRole('button', { name: 'Continuar para pagamento' }))
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar compra' }))

    await waitFor(() => {
      expect(placeOrderActionMock).toHaveBeenCalled()
      expect(screen.getByText('Obrigado pela sua compra!')).toBeInTheDocument()
    })
  })
})
