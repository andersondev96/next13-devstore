import "server-only";

import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export async function syncStripeCoupons(): Promise<void> {
  const stripe = getStripe();
  const [stripeCoupons, stripePromotionCodes] = await Promise.all([
    (async () => {
      const coupons: Awaited<ReturnType<typeof stripe.coupons.list>>["data"] = [];
      await stripe.coupons
        .list({ limit: 100 })
        .autoPagingEach((coupon) => {
          coupons.push(coupon);
        });
      return coupons;
    })(),
    (async () => {
      const promotionCodes: Awaited<
        ReturnType<typeof stripe.promotionCodes.list>
      >["data"] = [];
      await stripe.promotionCodes
        .list({ active: true, limit: 100 })
        .autoPagingEach((promotionCode) => {
          promotionCodes.push(promotionCode);
        });
      return promotionCodes;
    })(),
  ]);
  const couponsByStripeId = new Map(
    stripeCoupons.map((coupon) => [coupon.id, coupon]),
  );
  const promotionsByCode = new Map<string, (typeof stripePromotionCodes)[number]>();

  for (const promotionCode of stripePromotionCodes) {
    const normalizedCode = promotionCode.code.trim().toUpperCase();
    if (promotionsByCode.has(normalizedCode)) {
      throw new Error(`O Stripe retornou códigos promocionais duplicados: ${normalizedCode}.`);
    }
    promotionsByCode.set(normalizedCode, promotionCode);
  }

  const syncedCouponIds: string[] = [];
  const syncedPromotionCodeIds: string[] = [];

  await prisma.$transaction(async (transaction) => {
    for (const coupon of stripeCoupons) {
      const brlAmountOff = coupon.currency_options?.brl?.amount_off;
      syncedCouponIds.push(coupon.id);
      await transaction.coupon.upsert({
        where: { stripeCouponId: coupon.id },
        create: {
          stripeCouponId: coupon.id,
          name: coupon.name,
          amountOff: brlAmountOff ?? coupon.amount_off,
          percentOff: coupon.percent_off,
          currency: brlAmountOff ? "brl" : coupon.currency,
          duration: coupon.duration,
          durationInMonths: coupon.duration_in_months,
          redeemBy: coupon.redeem_by ? new Date(coupon.redeem_by * 1000) : null,
          valid: coupon.valid,
          maxRedemptions: coupon.max_redemptions,
          timesRedeemed: coupon.times_redeemed,
        },
        update: {
          name: coupon.name,
          amountOff: brlAmountOff ?? coupon.amount_off,
          percentOff: coupon.percent_off,
          currency: brlAmountOff ? "brl" : coupon.currency,
          duration: coupon.duration,
          durationInMonths: coupon.duration_in_months,
          redeemBy: coupon.redeem_by ? new Date(coupon.redeem_by * 1000) : null,
          valid: coupon.valid,
          maxRedemptions: coupon.max_redemptions,
          timesRedeemed: coupon.times_redeemed,
        },
      });
    }

    for (const promotionCode of stripePromotionCodes) {
      const stripeCoupon = promotionCode.promotion.coupon;
      const stripeCouponId =
        typeof stripeCoupon === "string" ? stripeCoupon : stripeCoupon?.id;
      if (!stripeCouponId) {
        throw new Error(
          `O código promocional "${promotionCode.code}" não está vinculado a um cupom Stripe.`,
        );
      }
      const coupon = couponsByStripeId.get(stripeCouponId);
      if (!coupon) {
        throw new Error(
          `O cupom Stripe "${stripeCouponId}" do código "${promotionCode.code}" não foi encontrado.`,
        );
      }

      const normalizedCode = promotionCode.code.trim().toUpperCase();
      const restrictions = promotionCode.restrictions;
      const brlMinimumAmount = restrictions.currency_options?.brl?.minimum_amount;
      syncedPromotionCodeIds.push(promotionCode.id);
      await transaction.couponPromotionCode.upsert({
        where: { stripePromotionCodeId: promotionCode.id },
        create: {
          stripePromotionCodeId: promotionCode.id,
          couponId: stripeCouponId,
          code: normalizedCode,
          active: true,
          expiresAt: promotionCode.expires_at
            ? new Date(promotionCode.expires_at * 1000)
            : null,
          maxRedemptions: promotionCode.max_redemptions,
          timesRedeemed: promotionCode.times_redeemed,
          firstTimeTransaction: restrictions.first_time_transaction,
          minimumAmount: brlMinimumAmount ?? restrictions.minimum_amount,
          minimumAmountCurrency: brlMinimumAmount
            ? "brl"
            : restrictions.minimum_amount_currency,
        },
        update: {
          couponId: stripeCouponId,
          code: normalizedCode,
          active: true,
          expiresAt: promotionCode.expires_at
            ? new Date(promotionCode.expires_at * 1000)
            : null,
          maxRedemptions: promotionCode.max_redemptions,
          timesRedeemed: promotionCode.times_redeemed,
          firstTimeTransaction: restrictions.first_time_transaction,
          minimumAmount: brlMinimumAmount ?? restrictions.minimum_amount,
          minimumAmountCurrency: brlMinimumAmount
            ? "brl"
            : restrictions.minimum_amount_currency,
        },
      });
    }

    await transaction.couponPromotionCode.deleteMany({
      where: {
        ...(syncedPromotionCodeIds.length
          ? { stripePromotionCodeId: { notIn: syncedPromotionCodeIds } }
          : {}),
      },
    });
    await transaction.coupon.deleteMany({
      where: {
        ...(syncedCouponIds.length
          ? { stripeCouponId: { notIn: syncedCouponIds } }
          : {}),
      },
    });
  });
}
