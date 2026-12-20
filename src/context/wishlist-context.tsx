'use client'

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'

interface WishlistContextValue {
  productIds: Set<number>
  isLoading: boolean
  isInitialized: boolean
  hasProduct: (productId: number) => boolean
  toggleProduct: (productId: number) => Promise<void>
}

const WishlistContext = createContext<WishlistContextValue | null>(null)
const WISHLIST_CACHE_TTL = 5 * 60 * 1000
const wishlistCache = new Map<
  string,
  { productIds: Set<number>; cachedAt: number }
>()

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession()
  const userId = session?.user?.id
  const [productIds, setProductIds] = useState<Set<number>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)

  useEffect(() => {
    if (status === 'loading') return

    if (status !== 'authenticated' || !userId) {
      setProductIds(new Set())
      setIsInitialized(true)
      return
    }

    const cached = wishlistCache.get(userId)
    if (cached && Date.now() - cached.cachedAt < WISHLIST_CACHE_TTL) {
      setProductIds(new Set(cached.productIds))
      setIsInitialized(true)
      return
    }

    let cancelled = false
    setIsInitialized(false)
    fetch('/api/wishlist')
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.message)
        if (!cancelled) {
          const nextProductIds = new Set<number>(data.productIds)
          wishlistCache.set(userId, {
            productIds: nextProductIds,
            cachedAt: Date.now(),
          })
          setProductIds(nextProductIds)
          setIsInitialized(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error('Não foi possível carregar sua lista de desejos.')
          setIsInitialized(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [status, userId])

  const toggleProduct = useCallback(async (productId: number) => {
    const previousIds = productIds
    const wasWishlisted = previousIds.has(productId)

    setProductIds((current) => {
      const next = new Set(current)
      if (wasWishlisted) next.delete(productId)
      else next.add(productId)
      return next
    })
    setIsLoading(true)
    try {
      const response = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)

      // A resposta do servidor é a fonte final caso o estado otimista tenha
      // sido divergente.
      const nextProductIds = new Set(previousIds)
      if (data.wishlist) nextProductIds.add(productId)
      else nextProductIds.delete(productId)
      setProductIds(nextProductIds)
      if (userId) {
        wishlistCache.set(userId, {
          productIds: nextProductIds,
          cachedAt: Date.now(),
        })
      }
      toast.success(data.wishlist ? 'Produto salvo na wishlist.' : 'Produto removido da wishlist.')
    } catch (error) {
      setProductIds(previousIds)
      if (userId) {
        wishlistCache.set(userId, {
          productIds: previousIds,
          cachedAt: Date.now(),
        })
      }
      toast.error(error instanceof Error ? error.message : 'Não foi possível atualizar a wishlist.')
    } finally {
      setIsLoading(false)
    }
  }, [productIds, userId])

  const value = useMemo(() => ({
    productIds,
    isLoading,
    isInitialized,
    hasProduct: (productId: number) => productIds.has(productId),
    toggleProduct,
  }), [productIds, isLoading, isInitialized, toggleProduct])

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  )
}

export function useWishlist() {
  const context = useContext(WishlistContext)
  if (!context) throw new Error('useWishlist deve ser usado dentro de WishlistProvider')
  return context
}
