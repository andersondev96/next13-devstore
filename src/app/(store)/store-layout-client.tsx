'use client'

import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { CartProvider } from '@/context/cart-context'
import { WishlistProvider } from '@/context/wishlist-context'

export function StoreLayoutClient({
  header,
  children,
}: {
  header: React.ReactNode
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const { status } = useSession()

  if (pathname.startsWith('/account') && status !== 'authenticated') {
    return (
      <div className="mx-auto w-full max-w-[1600px] p-8">
        <main>{children}</main>
      </div>
    )
  }

  const isCatalogPage =
    pathname === '/' ||
    pathname === '/search' ||
    pathname.startsWith('/product/')
  const needsCart =
    isCatalogPage ||
    pathname === '/cart' ||
    pathname === '/checkout' ||
    pathname === '/wishlist'
  const needsWishlist = isCatalogPage || pathname === '/wishlist'

  const content = (
    <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-8">
      {header}
      <main className="flex-1 rounded-[32px] border border-white/10 bg-slate-900/60 p-4 shadow-card backdrop-blur-xl sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  )

  const withWishlist = needsWishlist ? (
    <WishlistProvider>{content}</WishlistProvider>
  ) : (
    content
  )

  return needsCart ? <CartProvider>{withWishlist}</CartProvider> : withWishlist
}
