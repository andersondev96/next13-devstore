import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth/next'
import Stripe from 'stripe'
import { authOptions } from '@/lib/auth'
import { findUserById, type StoredAddress } from '@/lib/users'
import { saveServerCart } from '@/lib/cart-store'
import { updateStoredOrderPaymentStatus } from '@/lib/order-store'
import { getStripe } from '@/lib/stripe'
import { CheckoutPageContent } from './checkout-page-content-client'

interface CheckoutSearchParams {
  session_id?: string
  cancelled?: string
}

export const metadata: Metadata = {
  title: 'Checkout',
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<CheckoutSearchParams>
}) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    redirect('/account?callbackUrl=%2Fcart')
  }

  const user = await findUserById(session.user.id)
  const addresses: StoredAddress[] = user?.addresses ?? []
  const params = await searchParams
  let initialOrderId: string | null = null
  let paymentPending = false
  let paymentVerificationError: string | null = null

  if (
    session?.user?.id &&
    params.session_id &&
    /^cs_(test|live)_[A-Za-z0-9]+$/.test(params.session_id)
  ) {
    let checkoutSession: Stripe.Checkout.Session | null = null
    try {
      checkoutSession = await getStripe().checkout.sessions.retrieve(
        params.session_id,
      )
    } catch (error) {
      if (!(error instanceof Stripe.errors.StripeError)) throw error
      console.error('Não foi possível verificar o checkout Stripe.', error)
      paymentVerificationError =
        'Não foi possível confirmar o pagamento agora. Atualize a página ou consulte seus pedidos.'
    }

    if (
      checkoutSession?.metadata?.userId === session.user.id &&
      checkoutSession.metadata.publicId
    ) {
      initialOrderId = checkoutSession.metadata.publicId
      if (checkoutSession.payment_status === 'paid') {
        const updatedOrders = await updateStoredOrderPaymentStatus(
          initialOrderId,
          'PAID',
        )
        if (updatedOrders === 0) {
          throw new Error(
            'O pedido associado ao pagamento Stripe não foi encontrado.',
          )
        }
        saveServerCart(session.user.id, { items: [], coupon: null })
      } else if (checkoutSession.status === 'expired') {
        const updatedOrders = await updateStoredOrderPaymentStatus(
          initialOrderId,
          'CANCELED',
        )
        if (updatedOrders === 0) {
          throw new Error(
            'O pedido associado à sessão Stripe expirada não foi encontrado.',
          )
        }
      } else {
        paymentPending = checkoutSession.status === 'complete'
      }
    }
  }

  return (
    <CheckoutPageContent
      addresses={addresses}
      initialOrderId={initialOrderId}
      paymentPending={paymentPending}
      initialError={
        params.cancelled
          ? 'O pagamento não foi concluído. Você pode tentar novamente.'
          : paymentVerificationError
      }
    />
  )
}
