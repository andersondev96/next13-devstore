import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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
    items: [
      {
        productId: 1,
        title: 'Camiseta Lumen',
        price: 99.9,
        image: '/camiseta.png',
        quantity: 1,
        stock: 10,
        size: 'M',
      },
    ],
    totalPrice: 99.9,
    coupon: null,
    discount: 0,
    totalWithDiscount: 129.8,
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
  vi.unstubAllGlobals()
})

describe('CheckoutPageContent', () => {
  it('avança pelas etapas e impede seguir com endereço inválido', async () => {
    const user = userEvent.setup()

    render(<CheckoutPageContent addresses={[]} />)

    await user.click(
      screen.getByRole('button', { name: 'Continuar para endereço' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Continuar para pagamento' }),
    )

    expect(screen.getByText('Dê um nome para o endereço.')).toBeInTheDocument()
  })

  it('confirma o pedido e mostra a tela de sucesso', async () => {
    const user = userEvent.setup()

    render(
      <CheckoutPageContent
        addresses={[
          {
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
          },
        ]}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Continuar para endereço' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Continuar para pagamento' }),
    )
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }))
    await user.click(
      screen.getByRole('button', { name: 'Ir para pagamento seguro' }),
    )

    await waitFor(() => {
      expect(placeOrderActionMock).toHaveBeenCalled()
      expect(screen.getByText('Obrigado pela sua compra!')).toBeInTheDocument()
    })
  })

  it('bloqueia a edição de cidade/estado e substitui rua/bairro ao consultar o CEP', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          street: 'Rua retornada pela BrasilAPI',
          neighborhood: 'Bairro retornado',
          city: 'Cidade retornada',
          state: 'RJ',
        }),
      }),
    )

    render(<CheckoutPageContent addresses={[]} />)
    await user.click(
      screen.getByRole('button', { name: 'Continuar para endereço' }),
    )

    const cityInput = screen.getByPlaceholderText('São Paulo')
    const stateInput = screen.getByPlaceholderText('SP')
    expect(cityInput).toHaveAttribute('readonly')
    expect(stateInput).toHaveAttribute('readonly')

    const streetInput = screen.getByPlaceholderText('Rua das Flores')
    const neighborhoodInput = screen.getByPlaceholderText('Centro')
    await user.type(streetInput, 'Rua digitada antes do CEP')
    await user.type(neighborhoodInput, 'Bairro digitado antes do CEP')

    fireEvent.change(screen.getByLabelText('CEP'), {
      target: { value: '01001000' },
    })

    await waitFor(() => {
      expect(streetInput).toHaveValue('Rua retornada pela BrasilAPI')
      expect(neighborhoodInput).toHaveValue('Bairro retornado')
      expect(cityInput).toHaveValue('Cidade retornada')
      expect(stateInput).toHaveValue('RJ')
    })
  })

  it('exibe um checkbox interativo para consentir em salvar o endereço', async () => {
    const user = userEvent.setup()

    render(<CheckoutPageContent addresses={[]} />)
    await user.click(
      screen.getByRole('button', { name: 'Continuar para endereço' }),
    )

    const saveAddressCheckbox = screen.getByRole('checkbox', {
      name: 'Salvar este endereço na minha conta para próximas compras.',
    })
    expect(
      screen.getByText(
        'Salvar este endereço na minha conta para próximas compras.',
      ),
    ).toBeVisible()
    expect(saveAddressCheckbox).not.toBeChecked()

    await user.click(
      screen.getByText(
        'Salvar este endereço na minha conta para próximas compras.',
      ),
    )
    expect(saveAddressCheckbox).toBeChecked()
  })

  it('envia o cliente ao checkout do Stripe sem coletar os dados do cartão na loja', async () => {
    const user = userEvent.setup()
    placeOrderActionMock.mockResolvedValue({
      success: false,
      message: 'Não foi possível iniciar o pagamento. Tente novamente.',
    })

    render(
      <CheckoutPageContent
        addresses={[
          {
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
          },
        ]}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Continuar para endereço' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Continuar para pagamento' }),
    )
    await user.click(screen.getByRole('button', { name: /Cartão de crédito/ }))
    expect(
      screen.getByText(/página de pagamento hospedada pelo Stripe/),
    ).toBeVisible()
    expect(screen.queryByLabelText('Número do cartão')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Validade')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('CVV')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }))
    await user.click(
      screen.getByRole('button', { name: 'Ir para pagamento seguro' }),
    )

    await waitFor(() => {
      expect(placeOrderActionMock).toHaveBeenCalledWith(
        expect.objectContaining({ paymentMethod: 'card' }),
      )
    })
    expect(placeOrderActionMock.mock.calls[0][0]).not.toHaveProperty('card')
  })
})
