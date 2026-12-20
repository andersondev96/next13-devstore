import { beforeEach, describe, expect, it, vi } from 'vitest'

import { syncStripeCoupons } from '@/lib/stripe-coupons'

const mocks = vi.hoisted(() => {
  const stripeCoupons = [] as {
    id: string
    name: string | null
    amount_off: number | null
    percent_off: number | null
    currency: string | null
    currency_options?: { brl?: { amount_off: number } }
    duration: string
    duration_in_months: number | null
    redeem_by: number | null
    valid: boolean
    max_redemptions: number | null
    times_redeemed: number
  }[]
  const stripePromotionCodes = [] as {
    id: string
    code: string
    active: boolean
    promotion: { coupon: string | null }
    expires_at: number | null
    max_redemptions: number | null
    times_redeemed: number
    restrictions: {
      first_time_transaction: boolean
      minimum_amount: number | null
      minimum_amount_currency: string | null
      currency_options?: { brl?: { minimum_amount: number } }
    }
  }[]
  const transactionClient = {
    coupon: {
      upsert: vi.fn(async () => ({})),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    couponPromotionCode: {
      upsert: vi.fn(async () => ({})),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
  }
  return {
    stripeCoupons,
    stripePromotionCodes,
    transactionClient,
    transaction: vi.fn(
      async (callback: (client: typeof transactionClient) => Promise<void>) =>
        callback(transactionClient),
    ),
    stripe: {
      coupons: {
        list: vi.fn(() => ({
          autoPagingEach: vi.fn(
            async (
              callback: (coupon: (typeof stripeCoupons)[number]) => void,
            ) => {
              stripeCoupons.forEach(callback)
            },
          ),
        })),
      },
      promotionCodes: {
        list: vi.fn(() => ({
          autoPagingEach: vi.fn(
            async (
              callback: (
                promotionCode: (typeof stripePromotionCodes)[number],
              ) => void,
            ) => {
              stripePromotionCodes.forEach(callback)
            },
          ),
        })),
      },
    },
  }
})

vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({
  prisma: { $transaction: mocks.transaction },
}))
vi.mock('@/lib/stripe', () => ({
  getStripe: () => mocks.stripe,
}))

describe('syncStripeCoupons', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.stripeCoupons.splice(0, mocks.stripeCoupons.length, {
      id: 'coupon_stripe',
      name: 'Bem-vindo',
      amount_off: null,
      percent_off: 10,
      currency: null,
      duration: 'once',
      duration_in_months: null,
      redeem_by: null,
      valid: true,
      max_redemptions: null,
      times_redeemed: 0,
    })
    mocks.stripePromotionCodes.splice(0, mocks.stripePromotionCodes.length, {
      id: 'promo_stripe',
      code: 'bemvindo10',
      active: true,
      promotion: { coupon: 'coupon_stripe' },
      expires_at: null,
      max_redemptions: null,
      times_redeemed: 0,
      restrictions: {
        first_time_transaction: false,
        minimum_amount: null,
        minimum_amount_currency: null,
      },
    })
  })

  it('persists Stripe coupons and linked active promotion codes, then removes stale records', async () => {
    await syncStripeCoupons()

    expect(mocks.stripe.coupons.list).toHaveBeenCalledWith({ limit: 100 })
    expect(mocks.stripe.promotionCodes.list).toHaveBeenCalledWith({
      active: true,
      limit: 100,
    })
    expect(mocks.transactionClient.coupon.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { stripeCouponId: 'coupon_stripe' },
        create: expect.objectContaining({
          stripeCouponId: 'coupon_stripe',
          percentOff: 10,
        }),
      }),
    )
    expect(
      mocks.transactionClient.couponPromotionCode.upsert,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { stripePromotionCodeId: 'promo_stripe' },
        create: expect.objectContaining({
          stripePromotionCodeId: 'promo_stripe',
          couponId: 'coupon_stripe',
          code: 'BEMVINDO10',
        }),
      }),
    )
    expect(
      mocks.transactionClient.couponPromotionCode.deleteMany,
    ).toHaveBeenCalledWith({
      where: { stripePromotionCodeId: { notIn: ['promo_stripe'] } },
    })
    expect(mocks.transactionClient.coupon.deleteMany).toHaveBeenCalledWith({
      where: { stripeCouponId: { notIn: ['coupon_stripe'] } },
    })
  })

  it('rejects a promotion code that references a missing Stripe coupon', async () => {
    mocks.stripePromotionCodes[0].promotion.coupon = 'missing_coupon'

    await expect(syncStripeCoupons()).rejects.toThrow(
      'O cupom Stripe "missing_coupon" do código "bemvindo10" não foi encontrado.',
    )
  })
})
