import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { saveServerCart } from '@/lib/cart-store'
import {
  updateStoredOrderPaymentStatus,
  updateStoredOrderStripeTotals,
} from '@/lib/order-store'
import { getStripe } from '@/lib/stripe'
import { syncStripeCoupons } from '@/lib/stripe-coupons'

async function updateOrderFromSession(
  checkoutSession: Stripe.Checkout.Session,
  paymentStatus: 'PAID' | 'CANCELED',
) {
  const publicId = checkoutSession.metadata?.publicId
  const userId = checkoutSession.metadata?.userId
  if (!publicId || !userId) {
    return NextResponse.json(
      { error: 'Metadados de pedido ausentes na sessão Stripe.' },
      { status: 400 },
    )
  }

  const updatedOrders = await updateStoredOrderPaymentStatus(
    publicId,
    paymentStatus,
  )
  if (updatedOrders === 0) {
    console.error('Pedido Stripe não encontrado para atualização.', publicId)
    return NextResponse.json(
      { error: 'Pedido não encontrado.' },
      { status: 500 },
    )
  }

  if (
    checkoutSession.amount_total !== null &&
    checkoutSession.amount_total !== undefined &&
    checkoutSession.total_details?.amount_discount !== undefined
  ) {
    const updatedTotals = await updateStoredOrderStripeTotals(
      publicId,
      checkoutSession.amount_total / 100,
      checkoutSession.total_details.amount_discount / 100,
    )
    if (updatedTotals === 0) {
      console.error(
        'Não foi possível atualizar os valores finais do pedido.',
        publicId,
      )
      return NextResponse.json(
        { error: 'Não foi possível atualizar os valores do pedido.' },
        { status: 500 },
      )
    }
  }

  if (paymentStatus === 'PAID') {
    saveServerCart(userId, { items: [], coupon: null })
  }
  return null
}

export async function POST(request: Request) {
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!signingSecret || !process.env.STRIPE_SECRET_KEY) {
    console.error('As credenciais do webhook Stripe não estão configuradas.')
    return NextResponse.json(
      { error: 'Webhook Stripe não configurado.' },
      { status: 500 },
    )
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) {
    return NextResponse.json(
      { error: 'Assinatura Stripe ausente.' },
      { status: 400 },
    )
  }

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(
      await request.text(),
      signature,
      signingSecret,
    )
  } catch (error) {
    console.error('Assinatura ou payload do webhook Stripe inválido.', error)
    return NextResponse.json(
      { error: 'Webhook Stripe inválido.' },
      { status: 400 },
    )
  }

  try {
    let response: NextResponse | null = null
    switch (event.type) {
      case 'checkout.session.completed': {
        const checkoutSession = event.data.object
        if (checkoutSession.payment_status === 'paid') {
          response = await updateOrderFromSession(checkoutSession, 'PAID')
        }
        break
      }
      case 'checkout.session.async_payment_succeeded':
        response = await updateOrderFromSession(event.data.object, 'PAID')
        break
      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired':
        response = await updateOrderFromSession(event.data.object, 'CANCELED')
        break
      case 'coupon.created':
      case 'coupon.updated':
      case 'coupon.deleted':
      case 'promotion_code.created':
      case 'promotion_code.updated':
        await syncStripeCoupons()
        break
    }

    if (response) return response
  } catch (error) {
    console.error('Falha ao atualizar pedido pelo webhook Stripe.', error)
    return NextResponse.json(
      { error: 'Não foi possível atualizar o pedido.' },
      { status: 500 },
    )
  }

  return NextResponse.json({ received: true })
}
