import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ProductList } from '@/app/(store)/(home)/product-list'
import { Product } from '@/data/types/product'

vi.mock('@/context/cart-context', () => ({
  useCart: () => ({
    getQuantityInCart: () => 0,
  }),
}))

vi.mock('@/app/(store)/(home)/product-card', () => ({
  ProductCard: ({
    product,
    isAboveFold,
  }: {
    product: Product
    isAboveFold: boolean
  }) => <article data-eager={isAboveFold}>{product.title}</article>,
}))

function product(id: number, title: string): Product {
  return {
    id,
    title,
    slug: `produto-${id}`,
    price: 10,
    image: '/produto.png',
    description: 'Descrição',
    featured: false,
    stock: 3,
    category: 'roupas',
  }
}

type ObserverCallback = (entries: Array<{ isIntersecting: boolean }>) => void

let observerCallback: ObserverCallback | null = null

class FakeIntersectionObserver {
  constructor(callback: ObserverCallback) {
    observerCallback = callback
  }

  observe() {
    observerCallback?.([{ isIntersecting: true }])
  }

  disconnect() {}
  unobserve() {}
}

function emitIntersection(isIntersecting: boolean) {
  observerCallback?.([{ isIntersecting }])
}

beforeEach(() => {
  observerCallback = null
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('ProductList', () => {
  it('carrega eager as imagens dos três primeiros produtos da grade', () => {
    render(
      <ProductList
        initialProducts={[
          product(1, 'Produto 1'),
          product(2, 'Produto 2'),
          product(3, 'Caderno Dev Notes'),
          product(4, 'Produto 4'),
        ]}
        initialPage={1}
        totalPages={1}
      />,
    )

    expect(
      screen.getByText('Caderno Dev Notes').closest('article'),
    ).toHaveAttribute('data-eager', 'true')
    expect(screen.getByText('Produto 4').closest('article')).toHaveAttribute(
      'data-eager',
      'false',
    )
  })

  it('não busca a próxima página enquanto o usuário não pede mais produtos', () => {
    render(
      <ProductList
        initialProducts={[product(1, 'Moletom')]}
        initialPage={1}
        totalPages={3}
        filtersQuery="q=moletom"
      />,
    )

    expect(screen.getByText('Moletom')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('carrega a próxima página no cliente, sem alterar a URL', async () => {
    const user = userEvent.setup()
    const replaceState = vi.spyOn(window.history, 'replaceState')
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        products: [product(2, 'Camiseta')],
        page: 2,
        totalPages: 3,
        total: 12,
      }),
    } as Response)

    render(
      <ProductList
        initialProducts={[product(1, 'Moletom')]}
        initialPage={1}
        totalPages={3}
        filtersQuery="q=moletom&categoria=roupas"
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Carregar mais' }))

    await waitFor(() => {
      expect(screen.getByText('Camiseta')).toBeInTheDocument()
    })

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(
      '/api/products?q=moletom&categoria=roupas&page=2',
    )
    expect(replaceState).not.toHaveBeenCalled()
    expect(screen.getByText('Moletom')).toBeInTheDocument()
  })

  it('não oferece carregamento progressivo quando a página atual é a última', () => {
    render(
      <ProductList
        initialProducts={[product(1, 'Moletom')]}
        initialPage={1}
        totalPages={1}
      />,
    )

    expect(screen.getByText('Você chegou ao fim')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Carregar mais' }),
    ).not.toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('busca a página seguinte ao rolar até o fim e não encadeia enquanto o sentinel continua visível', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      const page = Number(
        new URL(url, 'http://localhost').searchParams.get('page'),
      )

      return {
        ok: true,
        json: async () => ({
          products: [product(page, `Página ${page}`)],
          page,
          totalPages: 4,
          total: 30,
        }),
      } as Response
    })

    render(
      <ProductList
        initialProducts={[product(1, 'Página 1')]}
        initialPage={1}
        totalPages={4}
        filtersQuery="q=moletom"
      />,
    )

    window.dispatchEvent(new Event('scroll'))
    emitIntersection(true)

    await waitFor(() => {
      expect(screen.getByText('Página 2')).toBeInTheDocument()
    })
    expect(fetch).toHaveBeenCalledTimes(1)

    emitIntersection(true)
    expect(fetch).toHaveBeenCalledTimes(1)

    emitIntersection(false)
    emitIntersection(true)

    await waitFor(() => {
      expect(screen.getByText('Página 3')).toBeInTheDocument()
    })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch).toHaveBeenLastCalledWith('/api/products?q=moletom&page=3')
  })
})
