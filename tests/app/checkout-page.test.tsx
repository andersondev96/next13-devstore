import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getServerSessionMock, redirectMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
  redirectMock: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
}))

vi.mock('next/navigation', () => ({ redirect: redirectMock }))
vi.mock('next-auth/next', () => ({ getServerSession: getServerSessionMock }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/users', () => ({ findUserById: vi.fn() }))
vi.mock('@/lib/cart-store', () => ({ saveServerCart: vi.fn() }))
vi.mock('@/lib/order-store', () => ({ updateStoredOrderPaymentStatus: vi.fn() }))
vi.mock('@/lib/stripe', () => ({ getStripe: vi.fn() }))
vi.mock('@/app/(store)/checkout/checkout-page-content-client', () => ({
  CheckoutPageContent: vi.fn(),
}))

import CheckoutPage from '@/app/(store)/checkout/page'

describe('CheckoutPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getServerSessionMock.mockResolvedValue(null)
  })

  it('redireciona visitantes não autenticados ao login com retorno para o carrinho', async () => {
    await expect(
      CheckoutPage({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow('NEXT_REDIRECT:/account?callbackUrl=%2Fcart')

    expect(redirectMock).toHaveBeenCalledWith(
      '/account?callbackUrl=%2Fcart',
    )
  })
})
