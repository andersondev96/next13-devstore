import { beforeEach, describe, expect, it, vi } from 'vitest'

import { syncStripeProductLinks } from '@/lib/stripe-products'

const mocks = vi.hoisted(() => {
  const catalog = [] as {
    id: string
    name: string
    description: string
    metadata: Record<string, string>
  }[]
  const databaseProducts = [
    {
      externalId: 7,
      slug: 'teclado-dev',
      title: 'Teclado Dev',
      description: 'Teclado para desenvolvimento',
      stripeProductId: null as string | null,
    },
  ]

  return {
    catalog,
    databaseProducts,
    productFindMany: vi.fn(async () => databaseProducts),
    productUpdate: vi.fn(async () => ({})),
    stripe: {
      products: {
        list: vi.fn(() => ({
          autoPagingEach: vi.fn(
            async (callback: (product: (typeof catalog)[number]) => void) => {
              catalog.forEach(callback)
            },
          ),
        })),
        update: vi.fn(async (id: string) => ({ id })),
        create: vi.fn(),
      },
    },
  }
})

vi.mock('@/lib/prisma', () => ({
  prisma: {
    product: {
      findMany: mocks.productFindMany,
      update: mocks.productUpdate,
    },
  },
}))
vi.mock('@/lib/stripe', () => ({
  getStripe: () => mocks.stripe,
}))

describe('syncStripeProductLinks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.catalog.splice(0, mocks.catalog.length)
    mocks.databaseProducts.splice(0, mocks.databaseProducts.length, {
      externalId: 7,
      slug: 'teclado-dev',
      title: 'Teclado Dev',
      description: 'Teclado para desenvolvimento',
      stripeProductId: null,
    })
  })

  it('associa produtos existentes pelo slug e persiste os IDs no banco', async () => {
    mocks.catalog.push({
      id: 'prod_existing',
      name: 'Teclado Dev',
      description: 'Teclado para desenvolvimento',
      metadata: { slug: 'teclado-dev' },
    })

    await expect(syncStripeProductLinks()).resolves.toEqual(
      new Map([[7, 'prod_existing']]),
    )

    expect(mocks.stripe.products.list).toHaveBeenCalledWith({
      active: true,
      limit: 100,
    })
    expect(mocks.stripe.products.create).not.toHaveBeenCalled()
    expect(mocks.productUpdate).toHaveBeenCalledWith({
      where: { externalId: 7 },
      data: { stripeProductId: 'prod_existing' },
    })
    expect(mocks.stripe.products.update).toHaveBeenCalledWith('prod_existing', {
      name: 'Teclado Dev',
      description: 'Teclado para desenvolvimento',
      metadata: { databaseProductId: '7', slug: 'teclado-dev' },
    })
  })

  it('reutiliza vínculos legados pelo ID do banco e atualiza o slug', async () => {
    mocks.catalog.push({
      id: 'prod_legacy',
      name: 'Teclado Dev',
      description: 'Teclado para desenvolvimento',
      metadata: { databaseProductId: '7' },
    })

    await expect(syncStripeProductLinks()).resolves.toEqual(
      new Map([[7, 'prod_legacy']]),
    )
    expect(mocks.stripe.products.create).not.toHaveBeenCalled()
    expect(mocks.stripe.products.update).toHaveBeenCalledWith('prod_legacy', {
      name: 'Teclado Dev',
      description: 'Teclado para desenvolvimento',
      metadata: { databaseProductId: '7', slug: 'teclado-dev' },
    })
  })

  it('associa um produto existente pelo nome quando ainda não tem metadata', async () => {
    mocks.catalog.push({
      id: 'prod_named',
      name: 'Teclado Dev',
      description: 'Descrição já existente',
      metadata: {},
    })

    await expect(syncStripeProductLinks()).resolves.toEqual(
      new Map([[7, 'prod_named']]),
    )
    expect(mocks.stripe.products.create).not.toHaveBeenCalled()
    expect(mocks.stripe.products.update).toHaveBeenCalledWith('prod_named', {
      name: 'Teclado Dev',
      description: 'Teclado para desenvolvimento',
      metadata: { databaseProductId: '7', slug: 'teclado-dev' },
    })
  })

  it('não cria produtos no Stripe quando não existe correspondência', async () => {
    await expect(syncStripeProductLinks()).rejects.toThrow(
      'O produto "teclado-dev" não foi encontrado no catálogo do Stripe.',
    )

    expect(mocks.stripe.products.create).not.toHaveBeenCalled()
    expect(mocks.productUpdate).not.toHaveBeenCalled()
  })

  it('rejeita múltiplos produtos Stripe com o mesmo slug', async () => {
    mocks.catalog.push(
      {
        id: 'prod_one',
        name: 'Teclado Dev',
        description: '',
        metadata: { slug: 'teclado-dev' },
      },
      {
        id: 'prod_two',
        name: 'Teclado Dev cópia',
        description: '',
        metadata: { slug: 'teclado-dev' },
      },
    )

    await expect(syncStripeProductLinks()).rejects.toThrow(
      'Mais de um produto Stripe corresponde ao slug "teclado-dev".',
    )
    expect(mocks.productUpdate).not.toHaveBeenCalled()
  })
})
