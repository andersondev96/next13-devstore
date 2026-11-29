import { Metadata } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { findUserById, type StoredAddress } from '@/lib/users'
import { CheckoutPageContent } from './checkout-page-content-client'

export const metadata: Metadata = {
  title: 'Checkout',
}

export default async function CheckoutPage() {
  const session = await getServerSession(authOptions)
  const user = session?.user?.id ? await findUserById(session.user.id) : null
  const addresses: StoredAddress[] = user?.addresses ?? []

  return <CheckoutPageContent addresses={addresses} />
}
