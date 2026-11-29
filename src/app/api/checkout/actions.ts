"use server";

import { z } from "zod";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { findUserById } from "@/lib/users";
import { saveServerCart } from "@/lib/cart-store";
import data from "../products/data.json";
import { validateCoupon } from "@/lib/coupons";
import { createStoredOrder } from "@/lib/order-store";
import { prisma } from "@/lib/prisma";

const addressSchema = z.object({
  label: z.string().trim().min(1),
  recipientName: z.string().trim().min(1),
  street: z.string().trim().min(1),
  neighborhood: z.string().trim().optional(),
  number: z.string().trim().min(1),
  complement: z.string().trim().optional(),
  zipCode: z.string().trim().regex(/^\d{5}-?\d{3}$/),
  city: z.string().trim().min(1),
  state: z.string().trim().min(2),
});

const checkoutSchema = z.object({
  addressId: z.string().optional(),
  saveAddress: z.boolean().optional().default(false),
  address: addressSchema,
  paymentMethod: z.enum(["card", "pix"]),
  card: z
    .object({
      holderName: z.string().trim().min(1),
      number: z.string().trim().min(13),
      expiry: z.string().trim().regex(/^(0[1-9]|1[0-2])\/\d{2}$/),
      cvv: z.string().trim().regex(/^\d{3,4}$/),
    })
    .optional(),
  items: z.array(
    z.object({
      productId: z.number().int().positive(),
      quantity: z.number().int().positive(),
      size: z.string().optional(),
    }),
  ).min(1),
  couponCode: z.string().trim().optional(),
});

export interface CheckoutResult {
  success: boolean;
  message: string;
  orderId?: string;
  total?: number;
}

export async function placeOrderAction(input: z.infer<typeof checkoutSchema>): Promise<CheckoutResult> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { success: false, message: "Você precisa entrar para finalizar a compra." };
  }

  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Revise os dados de endereço e pagamento." };
  }

  if (parsed.data.paymentMethod === "card") {
    if (!parsed.data.card) {
      return { success: false, message: "Informe os dados do cartão." };
    }

    const digits = parsed.data.card.number.replace(/\D/g, "");
    if (digits.length < 13 || digits.length > 19) {
      return { success: false, message: "Informe um número de cartão válido." };
    }

    let sum = 0;
    let double = false;
    for (let index = digits.length - 1; index >= 0; index -= 1) {
      let digit = Number(digits[index]);
      if (double) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
      double = !double;
    }
    if (sum % 10 !== 0) {
      return { success: false, message: "Informe um número de cartão válido." };
    }
    if (digits.endsWith("0000")) {
      return { success: false, message: "Pagamento recusado pela operadora do cartão. Tente outro cartão ou PIX." };
    }

    const [monthText, yearText] = parsed.data.card.expiry.split("/");
    const month = Number(monthText);
    const year = 2000 + Number(yearText);
    const now = new Date();
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
      return { success: false, message: "A validade do cartão já expirou." };
    }
  }

  const user = await findUserById(session.user.id);
  if (!user) {
    return { success: false, message: "Não foi possível localizar sua conta." };
  }

  if (parsed.data.addressId) {
    const savedAddress = user.addresses.find((address) => address.id === parsed.data.addressId);
    if (!savedAddress) {
      return { success: false, message: "O endereço selecionado não pertence à sua conta." };
    }
  }

  let subtotal = 0;
  const quantitiesByProduct = new Map<number, number>();
  for (const item of parsed.data.items) {
    const product = data.products.find((candidate) => candidate.id === item.productId);
    if (!product || product.stock <= 0) {
      return { success: false, message: "Um dos itens não está mais disponível." };
    }
    quantitiesByProduct.set(
      item.productId,
      (quantitiesByProduct.get(item.productId) ?? 0) + item.quantity,
    );
    subtotal += product.price * item.quantity;
  }

  for (const [productId, quantity] of quantitiesByProduct) {
    const product = data.products.find((candidate) => candidate.id === productId);
    if (!product || quantity > product.stock) {
      return { success: false, message: "Um dos itens excedeu o estoque disponível." };
    }
  }

  let discount = 0;
  if (parsed.data.couponCode) {
    const couponResult = validateCoupon(parsed.data.couponCode, subtotal);
    if (couponResult.success && couponResult.coupon) {
      discount =
        couponResult.coupon.type === "percentage"
          ? (subtotal * couponResult.coupon.value) / 100
          : couponResult.coupon.value;
      discount = Math.min(discount, subtotal);
    }
  }

  const total = Math.max(subtotal - discount, 0);
  const orderId = `LM-${crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;

  const addressText = [
    `${parsed.data.address.street}${parsed.data.address.neighborhood ? `, ${parsed.data.address.neighborhood}` : ""}, ${parsed.data.address.number}${parsed.data.address.complement ? ` - ${parsed.data.address.complement}` : ""}`,
    `${parsed.data.address.city} - ${parsed.data.address.state}`,
    parsed.data.address.zipCode,
  ].join(", ");

  const cardLastFour = parsed.data.card?.number.replace(/\D/g, "").slice(-4);
  const paymentMethod = parsed.data.paymentMethod === "pix" ? "PIX" : "Cartão de crédito";
  const paymentDetails = parsed.data.paymentMethod === "pix" ? "Pagamento instantâneo" : `•••• ${cardLastFour}`;
  const paymentText = `${paymentMethod} — ${paymentDetails}`;

  if (parsed.data.saveAddress && !parsed.data.addressId) {
    try {
      await prisma.$transaction(async (tx: any) => {
        const existingAddresses = await tx.address.count({ where: { userId: session.user.id } });
        await tx.address.updateMany({
          where: { userId: session.user.id },
          data: { isDefault: false },
        });
        await tx.address.create({
          data: {
            userId: session.user.id,
            label: parsed.data.address.label,
            receiptName: parsed.data.address.recipientName,
            street: parsed.data.address.street,
            neighborhood: parsed.data.address.neighborhood || null,
            number: parsed.data.address.number,
            complement: parsed.data.address.complement || null,
            zipCode: parsed.data.address.zipCode,
            city: parsed.data.address.city,
            state: parsed.data.address.state,
            country: "BR",
            isDefault: true,
          },
        });
        if (existingAddresses > 0) {
          await tx.address.updateMany({
            where: { userId: session.user.id, isDefault: true },
            data: { isDefault: true },
          });
        }
      });
    } catch (error) {
      console.error("Não foi possível salvar o endereço autorizado pelo usuário.", error);
      return { success: false, message: "Não foi possível salvar o endereço. Tente novamente." };
    }
  }

  try {
    await createStoredOrder({
      userId: session.user.id,
      publicId: orderId,
      address: `${parsed.data.address.recipientName} — ${addressText}`,
      paymentMethod,
      paymentDetails,
      payment: paymentText,
      items: parsed.data.items,
      subtotal,
      discount,
      shipping: 0,
      total,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") {
      return { success: false, message: "Um produto do pedido não está disponível no catálogo." };
    }
    console.error("Não foi possível persistir o pedido.", error);
    throw error;
  }

  saveServerCart(session.user.id, { items: [], coupon: null });

  return {
    success: true,
    message: "Pedido confirmado com sucesso.",
    orderId,
    total,
  };
}
