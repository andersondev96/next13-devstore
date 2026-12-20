'use client'

import { Heart } from 'lucide-react'
import { signIn, useSession } from 'next-auth/react'
import { useWishlist } from '@/context/wishlist-context'
import { twMerge } from 'tailwind-merge'
import { LoadingSpinner } from './loading-spinner'

interface WishlistButtonProps {
  productId: number
  className?: string
  labelClassName?: string
  showLabel?: boolean
}

export function WishlistButton({
  productId,
  className,
  labelClassName,
  showLabel = false,
}: WishlistButtonProps) {
  const { status } = useSession()
  const { hasProduct, toggleProduct, isLoading, isInitialized } = useWishlist()
  const isWishlisted = hasProduct(productId)

  function handleClick() {
    if (status !== 'authenticated') {
      signIn(undefined, {
        callbackUrl: window.location.pathname + window.location.search,
      })
      return
    }
    void toggleProduct(productId)
  }

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        handleClick()
      }}
      disabled={isLoading || (status === 'authenticated' && !isInitialized)}
      className={twMerge(
        'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/10 bg-slate-950/75 px-3 text-slate-300 shadow-lg backdrop-blur-xl transition hover:border-pink-400/50 hover:text-pink-300 disabled:cursor-not-allowed disabled:opacity-60',
        isWishlisted && 'border-pink-400/50 bg-pink-500/15 text-pink-400',
        className,
      )}
      aria-label={isWishlisted ? 'Remover da wishlist' : 'Adicionar à wishlist'}
      aria-pressed={isWishlisted}
      title={isWishlisted ? 'Remover da wishlist' : 'Adicionar à wishlist'}
    >
      {isLoading || (status === 'authenticated' && !isInitialized) ? (
        <LoadingSpinner className="h-5 w-5" />
      ) : (
        <Heart
          className="h-5 w-5"
          fill={isWishlisted ? 'currentColor' : 'none'}
        />
      )}
      {showLabel && (
        <span className={twMerge('text-sm font-semibold', labelClassName)}>
          {isWishlisted ? 'Na wishlist' : 'Salvar'}
        </span>
      )}
    </button>
  )
}
