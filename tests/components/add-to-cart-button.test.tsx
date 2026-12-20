import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AddToCartButton } from '@/components/add-to-cart-button'
import { addToCartAction } from '@/app/api/products/[slug]/actions'
import { useCart } from '@/context/cart-context'
import { toast } from 'sonner'

vi.mock('@/app/api/products/[slug]/actions', () => ({
  addToCartAction: vi.fn(),
}))

vi.mock('@/context/cart-context', () => ({
  useCart: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

// Evita depender da implementação real de Button (que importa `@/shared/lib/cn`).
vi.mock('@/shared/ui/components/button', () => ({
  Button: (props: any) => <button {...props} />,
}))

const addToCartActionMock = vi.mocked(addToCartAction)
const useCartMock = vi.mocked(useCart)

const getQuantityInCartMock = vi.fn()
const addOrUpdateItemMock = vi.fn()

const baseProps = {
  productId: 1,
  productTitle: 'Camiseta Básica',
  productPrice: 79.9,
  productImage: '/camiseta.png',
  stock: 5,
}

function mockProductResult(
  overrides: Partial<Awaited<ReturnType<typeof addToCartAction>>> = {},
) {
  return {
    success: true,
    message: 'Carrinho atualizado.',
    quantity: 1,
    product: {
      id: baseProps.productId,
      title: baseProps.productTitle,
      price: baseProps.productPrice,
      image: baseProps.productImage,
      stock: baseProps.stock,
    },
    ...overrides,
  }
}

beforeEach(() => {
  getQuantityInCartMock.mockReturnValue(0)
  useCartMock.mockReturnValue({
    getQuantityInCart: getQuantityInCartMock,
    addOrUpdateItem: addOrUpdateItemMock,
  } as unknown as ReturnType<typeof useCart>)
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('AddToCartButton', () => {
  it('renderiza habilitado quando há estoque disponível', () => {
    render(<AddToCartButton {...baseProps} />)

    const button = screen.getByRole('button', { name: 'Adicionar ao carrinho' })
    expect(button).toBeEnabled()
  })

  it('renderiza desabilitado e com "Fora de estoque" quando a quantidade no carrinho atinge o estoque', () => {
    getQuantityInCartMock.mockReturnValue(baseProps.stock)

    render(<AddToCartButton {...baseProps} />)

    const button = screen.getByRole('button', { name: 'Fora de estoque' })
    expect(button).toBeDisabled()
  })

  it('respeita a prop `disabled` vinda de fora, mesmo com estoque disponível', () => {
    render(<AddToCartButton {...baseProps} disabled />)

    expect(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    ).toBeDisabled()
  })

  it('adiciona o produto ao carrinho e mostra toast de sucesso ao clicar', async () => {
    getQuantityInCartMock.mockReturnValue(0)
    addToCartActionMock.mockResolvedValue(mockProductResult())

    const user = userEvent.setup()
    render(<AddToCartButton {...baseProps} />)

    await user.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    )

    expect(addToCartActionMock).toHaveBeenCalledWith(baseProps.productId, 0)

    await waitFor(() => {
      expect(addOrUpdateItemMock).toHaveBeenCalledWith({
        productId: baseProps.productId,
        title: baseProps.productTitle,
        price: baseProps.productPrice,
        image: baseProps.productImage,
        stock: baseProps.stock,
        size: undefined,
      })
    })

    expect(toast.success).toHaveBeenCalledWith(
      `${baseProps.productTitle} adicionado ao carrinho.`,
    )
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('inclui o tamanho na mensagem de sucesso e no item adicionado quando `productSize` é informado', async () => {
    addToCartActionMock.mockResolvedValue(mockProductResult())

    const user = userEvent.setup()
    render(<AddToCartButton {...baseProps} productSize="M" />)

    await user.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    )

    await waitFor(() => {
      expect(addOrUpdateItemMock).toHaveBeenCalledWith(
        expect.objectContaining({ size: 'M' }),
      )
    })

    expect(toast.success).toHaveBeenCalledWith(
      `${baseProps.productTitle} (Tamanho: M) adicionado ao carrinho.`,
    )
  })

  it('usa os dados atualizados retornados pela action (title/price/image/stock) em vez das props originais', async () => {
    addToCartActionMock.mockResolvedValue(
      mockProductResult({
        product: {
          id: baseProps.productId,
          title: 'Camiseta Básica (Promo)',
          price: 59.9,
          image: '/camiseta-promo.png',
          stock: 3,
        },
      }),
    )

    const user = userEvent.setup()
    render(<AddToCartButton {...baseProps} />)

    await user.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    )

    await waitFor(() => {
      expect(addOrUpdateItemMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Camiseta Básica (Promo)',
          price: 59.9,
          image: '/camiseta-promo.png',
          stock: 3,
        }),
      )
    })

    expect(toast.success).toHaveBeenCalledWith(
      'Camiseta Básica (Promo) adicionado ao carrinho.',
    )
  })

  it('usa os valores das props quando a action retorna sucesso sem dados de produto', async () => {
    addToCartActionMock.mockResolvedValue(
      mockProductResult({
        product: undefined,
      }),
    )

    const user = userEvent.setup()
    render(<AddToCartButton {...baseProps} productSize="G" />)

    await user.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    )

    await waitFor(() => {
      expect(addOrUpdateItemMock).toHaveBeenCalledWith({
        productId: baseProps.productId,
        title: baseProps.productTitle,
        price: baseProps.productPrice,
        image: baseProps.productImage,
        stock: baseProps.stock,
        size: 'G',
      })
    })

    expect(toast.success).toHaveBeenCalledWith(
      `${baseProps.productTitle} (Tamanho: G) adicionado ao carrinho.`,
    )
  })

  it('mostra toast de erro e não adiciona o item quando a action falha', async () => {
    addToCartActionMock.mockResolvedValue({
      success: false,
      message:
        'Quantidade indisponível. Restam apenas 0 unidade(s) em estoque.',
      quantity: 0,
    })

    const user = userEvent.setup()
    render(<AddToCartButton {...baseProps} />)

    await user.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    )

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Quantidade indisponível. Restam apenas 0 unidade(s) em estoque.',
      )
    })

    expect(addOrUpdateItemMock).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('mostra "Adicionando..." e desabilita o botão enquanto a requisição está pendente', async () => {
    let resolveAction: (
      value: Awaited<ReturnType<typeof addToCartAction>>,
    ) => void = () => {}
    addToCartActionMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve
        }),
    )

    const user = userEvent.setup()
    render(<AddToCartButton {...baseProps} />)

    await user.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    )

    const pendingButton = screen.getByRole('button', { name: 'Adicionando...' })
    expect(pendingButton).toBeDisabled()

    resolveAction(mockProductResult())

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
      ).toBeEnabled()
    })
  })
})
