'use server'

import { z } from 'zod'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { findUserById } from '@/lib/users'
import type Stripe from 'stripe'
import { validateCoupon } from '@/lib/coupons'
import {
  createStoredOrder,
  setStoredOrderStripeSessionId,
  updateStoredOrderPaymentStatus,
} from '@/lib/order-store'
import { prisma } from '@/lib/prisma'
import { getAppUrl, getStripe } from '@/lib/stripe'
import { getProductsForCheckout } from '@/lib/products'
import {
  StripeCatalogSyncError,
  syncStripeProductLinks,
} from '@/lib/stripe-products'
import { isInstallmentsAvailable } from '@/lib/installments'
import { calculateShipping } from '@/lib/shipping'
import { getOrCreateStripeCustomerId } from '@/lib/stripe-customers'

const addressSchema = z.object({
  label: z.string().trim().min(1).max(100),
  recipientName: z.string().trim().min(1).max(100),
  street: z.string().trim().min(1).max(100),
  neighborhood: z.string().trim().max(100).optional(),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(100).optional(),
  zipCode: z
    .string()
    .trim()
    .regex(/^\d{5}-?\d{3}$/),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(2).max(2),
})

const checkoutSchema = z.object({
  addressId: z.string().optional(),
  saveAddress: z.boolean().optional().default(false),
  address: addressSchema,
  paymentMethod: z.enum(['card', 'pix']),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().positive(),
        size: z.string().optional(),
      }),
    )
    .min(1)
    .max(100),
  couponCode: z.string().trim().optional(),
})

export interface CheckoutResult {
  success: boolean
  message: string
  orderId?: string
  total?: number
  checkoutUrl?: string
}

export async function placeOrderAction(
  input: unknown,
): Promise<CheckoutResult> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return {
      success: false,
      message: 'Você precisa entrar para finalizar a compra.',
    }
  }

  const parsed = checkoutSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      message: 'Revise os dados de endereço e pagamento.',
    }
  }

  const user = await findUserById(session.user.id)
  if (!user) {
    return { success: false, message: 'Não foi possível localizar sua conta.' }
  }

  if (parsed.data.addressId) {
    const savedAddress = user.addresses.find(
      (address) => address.id === parsed.data.addressId,
    )
    if (!savedAddress) {
      return {
        success: false,
        message: 'O endereço selecionado não pertence à sua conta.',
      }
    }
  }

  const products = await getProductsForCheckout([
    ...new Set(parsed.data.items.map((item) => item.productId)),
  ])
  const productsById = new Map(products.map((product) => [product.id, product]))
  let subtotal = 0
  const quantitiesByProduct = new Map<number, number>()
  for (const item of parsed.data.items) {
    const product = productsById.get(item.productId)
    if (!product || product.discontinued || product.stock <= 0) {
      return {
        success: false,
        message: 'Um dos itens não está mais disponível.',
      }
    }
    quantitiesByProduct.set(
      item.productId,
      (quantitiesByProduct.get(item.productId) ?? 0) + item.quantity,
    )
    subtotal += (Math.round(product.price * 100) * item.quantity) / 100
  }

  for (const [productId, quantity] of quantitiesByProduct) {
    const product = productsById.get(productId)
    if (!product || quantity > product.stock) {
      return {
        success: false,
        message: 'Um dos itens excedeu o estoque disponível.',
      }
    }
  }

  const shipping = calculateShipping(subtotal)
  let discount = 0
  let stripePromotionCodeId: string | undefined
  if (parsed.data.couponCode) {
    try {
      const couponResult = await validateCoupon(
        parsed.data.couponCode,
        subtotal,
        session.user.id,
      )
      if (!couponResult.success) {
        return { success: false, message: couponResult.message }
      }
      discount = couponResult.discount ?? 0
      stripePromotionCodeId = couponResult.stripePromotionCodeId
    } catch (error) {
      console.error(
        'Não foi possível sincronizar os cupons com o Stripe.',
        error,
      )
      return {
        success: false,
        message: 'Não foi possível validar o cupom. Tente novamente.',
      }
    }
  }

  const total = Math.max(
    Math.round((subtotal + shipping - discount) * 100) / 100,
    0,
  )
  const orderId = `LM-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`

  const addressText = [
    `${parsed.data.address.street}${parsed.data.address.neighborhood ? `, ${parsed.data.address.neighborhood}` : ''}, ${parsed.data.address.number}${parsed.data.address.complement ? ` - ${parsed.data.address.complement}` : ''}`,
    `${parsed.data.address.city} - ${parsed.data.address.state}`,
    parsed.data.address.zipCode,
  ].join(', ')

  const paymentMethod =
    parsed.data.paymentMethod === 'pix' ? 'PIX' : 'Cartão de crédito'
  const paymentDetails = 'Checkout Stripe'
  const paymentText = `${paymentMethod} — aguardando confirmação`

  if (parsed.data.saveAddress && !parsed.data.addressId) {
    try {
      await prisma.$transaction(async (tx: any) => {
        await tx.address.updateMany({
          where: { userId: session.user.id },
          data: { isDefault: false },
        })
        const savedAddress = await tx.address.create({
          data: {
            userId: session.user.id,
            label: parsed.data.address.label,
            receiptName: parsed.data.address.recipientName,
            street: parsed.data.address.street,
            number: parsed.data.address.number,
            complement: parsed.data.address.complement || null,
            zipCode: parsed.data.address.zipCode,
            city: parsed.data.address.city,
            state: parsed.data.address.state,
            country: 'BR',
            isDefault: true,
          },
        })

        await tx.$executeRaw`
          UPDATE "Address"
          SET "neighborhood" = ${parsed.data.address.neighborhood || null}
          WHERE "id" = ${savedAddress.id} AND "userId" = ${session.user.id}
        `
      })
    } catch (error) {
      console.error(
        'Não foi possível salvar o endereço autorizado pelo usuário.',
        error,
      )
      return {
        success: false,
        message: 'Não foi possível salvar o endereço. Tente novamente.',
      }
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
      paymentStatus: 'PENDING',
      items: parsed.data.items,
      subtotal,
      discount,
      shipping,
      total,
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'PRODUCT_NOT_FOUND') {
      return {
        success: false,
        message: 'Um produto do pedido não está disponível no catálogo.',
      }
    }
    console.error('Não foi possível persistir o pedido.', error)
    throw error
  }

  let checkoutSession: Stripe.Checkout.Session | null = null
  try {
    const stripe = getStripe()
    const appUrl = getAppUrl()
    const stripeProductIds = await syncStripeProductLinks()
    const stripeCustomerId = await getOrCreateStripeCustomerId(
      session.user.id,
      user.email,
      user.name,
    )

    checkoutSession = await stripe.checkout.sessions.create({
      mode: 'payment',
      allowed_payment_method_types: [parsed.data.paymentMethod],
      ...(parsed.data.paymentMethod === 'card'
        ? {
            payment_method_options: {
              card: {
                installments: {
                  enabled: isInstallmentsAvailable(total),
                },
              },
            },
          }
        : {}),
      locale: 'pt-BR',
      customer: stripeCustomerId,
      line_items: [
        ...parsed.data.items.map((item) => {
          const product = productsById.get(item.productId)
          if (!product) throw new Error('PRODUCT_NOT_FOUND')
          const stripeProductId = stripeProductIds.get(product.id)
          if (!stripeProductId) throw new Error('STRIPE_PRODUCT_NOT_FOUND')

          return {
            price_data: {
              currency: 'brl',
              product: stripeProductId,
              unit_amount: Math.round(product.price * 100),
            },
            quantity: item.quantity,
            ...(item.size ? { metadata: { size: item.size } } : {}),
          }
        }),
        ...(shipping > 0
          ? [
              {
                price_data: {
                  currency: 'brl',
                  product_data: {
                    name: 'Frete padrão',
                  },
                  unit_amount: Math.round(shipping * 100),
                },
                quantity: 1,
              },
            ]
          : []),
      ],
      ...(stripePromotionCodeId
        ? { discounts: [{ promotion_code: stripePromotionCodeId }] }
        : {}),
      metadata: {
        publicId: orderId,
        userId: session.user.id,
        delivery_recipient: parsed.data.address.recipientName,
        delivery_street: parsed.data.address.street,
        delivery_neighborhood: parsed.data.address.neighborhood ?? '',
        delivery_number: parsed.data.address.number,
        delivery_complement: parsed.data.address.complement ?? '',
        delivery_zip_code: parsed.data.address.zipCode,
        delivery_city: parsed.data.address.city,
        delivery_state: parsed.data.address.state,
        shipping_amount: shipping.toFixed(2),
      },
      payment_intent_data: {
        metadata: {
          publicId: orderId,
          userId: session.user.id,
        },
      },
      success_url: `${appUrl}/checkout?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/checkout?cancelled=1`,
    })

    const linkedOrders = await setStoredOrderStripeSessionId(
      orderId,
      checkoutSession.id,
    )
    if (linkedOrders === 0) {
      throw new Error('Não foi possível vincular a sessão Stripe ao pedido.')
    }
  } catch (error) {
    if (checkoutSession?.status === 'open') {
      try {
        await getStripe().checkout.sessions.expire(checkoutSession.id)
      } catch (expirationError) {
        console.error(
          'Não foi possível encerrar a sessão Stripe sem pedido vinculado.',
          expirationError,
        )
      }
    }
    const updatedOrders = await updateStoredOrderPaymentStatus(
      orderId,
      'CANCELED',
    )
    if (updatedOrders === 0) {
      console.error(
        'Não foi possível cancelar o pedido após falha ao criar a sessão Stripe.',
        orderId,
      )
    }
    console.error(
      'Não foi possível criar a sessão de pagamento no Stripe.',
      error,
    )
    if (error instanceof StripeCatalogSyncError) {
      return {
        success: false,
        message: error.message,
      }
    }
    return {
      success: false,
      message: 'Não foi possível iniciar o pagamento. Tente novamente.',
    }
  }
  if (!checkoutSession?.url) {
    const updatedOrders = await updateStoredOrderPaymentStatus(
      orderId,
      'CANCELED',
    )
    if (updatedOrders === 0) {
      console.error(
        'Não foi possível cancelar o pedido sem URL de checkout.',
        orderId,
      )
    }
    return {
      success: false,
      message: 'O Stripe não retornou o endereço para concluir o pagamento.',
    }
  }

  return {
    success: true,
    message: 'Redirecionando para o pagamento seguro.',
    orderId,
    total,
    checkoutUrl: checkoutSession.url,
  }
}
