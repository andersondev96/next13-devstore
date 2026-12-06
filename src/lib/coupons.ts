import "server-only";

import { prisma } from "@/lib/prisma";
import { calculateShipping } from "@/lib/shipping";
import { syncStripeCoupons } from "@/lib/stripe-coupons";

export type CouponType = "percentage" | "fixed";

export interface AppliedCoupon {
  code: string;
  type: CouponType;
  value: number;
}

export interface ValidateCouponResult {
  success: boolean;
  message: string;
  coupon?: AppliedCoupon;
  discount?: number;
}

export interface ValidatedCouponResult extends ValidateCouponResult {
  stripePromotionCodeId?: string;
}

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export async function validateCoupon(
  rawCode: string,
  subtotal: number,
  userId?: string,
): Promise<ValidatedCouponResult> {
  const code = rawCode.trim().toUpperCase();

  if (!code) {
    return { success: false, message: "Informe um código de cupom." };
  }

  await syncStripeCoupons();
  const promotionCode = await prisma.couponPromotionCode.findUnique({
    where: { code },
    include: { coupon: true },
  });

  if (!promotionCode || !promotionCode.active || !promotionCode.coupon.valid) {
    return { success: false, message: "Cupom inválido." };
  }

  const discountableSubtotal = subtotal + calculateShipping(subtotal);
  const now = new Date();
  const hasExpired =
    (promotionCode.expiresAt && now > promotionCode.expiresAt) ||
    (promotionCode.coupon.redeemBy && now > promotionCode.coupon.redeemBy);
  const hasReachedRedemptionLimit =
    (promotionCode.maxRedemptions !== null &&
      promotionCode.timesRedeemed >= promotionCode.maxRedemptions) ||
    (promotionCode.coupon.maxRedemptions !== null &&
      promotionCode.coupon.timesRedeemed >=
        promotionCode.coupon.maxRedemptions);
  if (hasExpired || hasReachedRedemptionLimit) {
    return { success: false, message: "Este cupom não está mais disponível." };
  }

  if (promotionCode.firstTimeTransaction) {
    if (!userId) {
      return {
        success: false,
        message: "Entre na sua conta para usar este cupom de primeira compra.",
      };
    }

    const previousPaidOrder = await prisma.order.findFirst({
      where: {
        userId,
        status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
      },
      select: { id: true },
    });
    if (previousPaidOrder) {
      return {
        success: false,
        message: "Este cupom é válido somente na primeira compra.",
      };
    }
  }

  const minimumAmount = promotionCode.minimumAmount;
  if (minimumAmount !== null) {
    if (promotionCode.minimumAmountCurrency !== "brl") {
      return {
        success: false,
        message: "Este cupom não é válido para compras em reais.",
      };
    }
    if (Math.round(discountableSubtotal * 100) < minimumAmount) {
      return {
        success: false,
        message: `Este cupom exige um subtotal mínimo de ${formatBRL(minimumAmount / 100)}.`,
      };
    }
  }

  const stripeCoupon = promotionCode.coupon;
  const isPercentage = stripeCoupon.percentOff !== null;
  if (!isPercentage && stripeCoupon.currency !== "brl") {
    return {
      success: false,
      message: "Este cupom não é válido para compras em reais.",
    };
  }

  const type: CouponType = isPercentage ? "percentage" : "fixed";
  const value = isPercentage
    ? stripeCoupon.percentOff!
    : (stripeCoupon.amountOff ?? 0) / 100;
  const discount =
    type === "percentage"
      ? Number(((discountableSubtotal * value) / 100).toFixed(2))
      : Math.min(value, discountableSubtotal);

  return {
    success: true,
    message: "Cupom aplicado com sucesso!",
    coupon: { code: promotionCode.code, type, value },
    discount,
    stripePromotionCodeId: promotionCode.stripePromotionCodeId,
  };
}
