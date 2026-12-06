import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  syncStripeCoupons: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    couponPromotionCode: {
      findUnique: mocks.findUnique,
    },
    order: {
      findFirst: mocks.findFirst,
    },
  },
}));
vi.mock("@/lib/stripe-coupons", () => ({
  syncStripeCoupons: mocks.syncStripeCoupons,
}));

import { validateCoupon } from "@/lib/coupons";

describe("validateCoupon", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUnique.mockResolvedValue(null);
    mocks.findFirst.mockResolvedValue(null);
  });

  it("only accepts promotion codes synchronized from Stripe", async () => {
    const result = await validateCoupon("LOCALONLY", 100);

    expect(result).toEqual({ success: false, message: "Cupom inválido." });
    expect(mocks.syncStripeCoupons).toHaveBeenCalledOnce();
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { code: "LOCALONLY" },
      include: { coupon: true },
    });
  });

  it("returns the Stripe promotion code ID and its discount", async () => {
    mocks.findUnique.mockResolvedValue({
      code: "BEMVINDO10",
      active: true,
      expiresAt: null,
      maxRedemptions: null,
      timesRedeemed: 0,
      minimumAmount: null,
      minimumAmountCurrency: null,
      stripePromotionCodeId: "promo_stripe",
      coupon: {
        valid: true,
        redeemBy: null,
        maxRedemptions: null,
        timesRedeemed: 0,
        percentOff: 10,
        amountOff: null,
        currency: null,
      },
    });

    await expect(validateCoupon("bemvindo10", 120)).resolves.toMatchObject({
      success: true,
      coupon: { code: "BEMVINDO10", type: "percentage", value: 10 },
      discount: 14.99,
      stripePromotionCodeId: "promo_stripe",
    });
  });

  it("enforces the Stripe promotion code minimum purchase", async () => {
    mocks.findUnique.mockResolvedValue({
      code: "MINIMO",
      active: true,
      expiresAt: null,
      maxRedemptions: null,
      timesRedeemed: 0,
      minimumAmount: 13000,
      minimumAmountCurrency: "brl",
      stripePromotionCodeId: "promo_minimum",
      coupon: {
        valid: true,
        redeemBy: null,
        maxRedemptions: null,
        timesRedeemed: 0,
        percentOff: 10,
        amountOff: null,
        currency: null,
      },
    });

    await expect(validateCoupon("MINIMO", 99.99)).resolves.toEqual({
      success: false,
      message: "Este cupom exige um subtotal mínimo de R$ 130,00.",
    });
  });

  it("rejects a first-purchase promotion for an account with a paid order", async () => {
    mocks.findUnique.mockResolvedValue({
      code: "PRIMEIRACOMPRA",
      active: true,
      expiresAt: null,
      maxRedemptions: null,
      timesRedeemed: 0,
      firstTimeTransaction: true,
      minimumAmount: null,
      minimumAmountCurrency: null,
      stripePromotionCodeId: "promo_first_order",
      coupon: {
        valid: true,
        redeemBy: null,
        maxRedemptions: null,
        timesRedeemed: 0,
        percentOff: 10,
        amountOff: null,
        currency: null,
      },
    });
    mocks.findFirst.mockResolvedValue({ id: "paid-order" });

    await expect(
      validateCoupon("PRIMEIRACOMPRA", 100, "user-1"),
    ).resolves.toEqual({
      success: false,
      message: "Este cupom é válido somente na primeira compra.",
    });
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
      },
      select: { id: true },
    });
  });

  it("requires a signed-in account to validate first-purchase promotions", async () => {
    mocks.findUnique.mockResolvedValue({
      code: "PRIMEIRACOMPRA",
      active: true,
      expiresAt: null,
      maxRedemptions: null,
      timesRedeemed: 0,
      firstTimeTransaction: true,
      minimumAmount: null,
      minimumAmountCurrency: null,
      stripePromotionCodeId: "promo_first_order",
      coupon: {
        valid: true,
        redeemBy: null,
        maxRedemptions: null,
        timesRedeemed: 0,
        percentOff: 10,
        amountOff: null,
        currency: null,
      },
    });

    await expect(validateCoupon("PRIMEIRACOMPRA", 100)).resolves.toEqual({
      success: false,
      message: "Entre na sua conta para usar este cupom de primeira compra.",
    });
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });
});
