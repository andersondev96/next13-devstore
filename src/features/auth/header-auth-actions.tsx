'use client'

import { useSession } from 'next-auth/react'
import { AuthActions } from './auth-actions'

export function HeaderAuthActions({
  availableProviders,
}: {
  availableProviders: {
    google?: boolean
    github?: boolean
  }
}) {
  const { data: session } = useSession()

  return (
    <AuthActions
      user={session?.user}
      availableProviders={availableProviders}
    />
  )
}
