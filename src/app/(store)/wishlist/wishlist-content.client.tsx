'use client'

import Link from 'next/link'
import { Heart, ShoppingBag } from 'lucide-react'
import { WishlistProductCard } from './wishlist-product-card.client'
import { useWishlist } from '@/context/wishlist-context'
import type { Product } from '@/data/types/product'

export function WishlistContent({ products }: { products: Product[] }) {
  const { productIds, isInitialized } = useWishlist()
  const visibleProducts = isInitialized
    ? products.filter((product) => productIds.has(product.id))
    : products

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-pink-300">
            Seus favoritos
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">
            Meus Favoritos
          </h1>
        </div>
        <span className="rounded-full bg-pink-500/15 px-4 py-2 text-sm font-semibold text-pink-300 ring-1 ring-inset ring-pink-400/20">
          {visibleProducts.length} produto
          {visibleProducts.length === 1 ? '' : 's'}
        </span>
      </div>

      {visibleProducts.length === 0 ? (
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[28px] border border-dashed border-white/10 bg-slate-950/30 px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-pink-500/10 text-pink-300 ring-1 ring-pink-400/20">
            <Heart className="h-8 w-8" />
          </div>
          <h2 className="mt-5 text-xl font-semibold text-white">
            Sua wishlist está vazia
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
            Explore a coleção e toque no coração dos produtos que você quer
            comprar depois.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-400"
          >
            <ShoppingBag className="h-5 w-5" />
            Explorar produtos
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product) => (
            <WishlistProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </>
  )
}
