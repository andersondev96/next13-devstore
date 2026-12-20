'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { AddToCartButton } from '@/components/add-to-cart-button'
import { WishlistButton } from '@/components/wishlist-button'
import { useCart } from '@/context/cart-context'
import { useWishlist } from '@/context/wishlist-context'
import type { Product } from '@/data/types/product'

export function WishlistProductCard({ product }: { product: Product }) {
  const { getQuantityInCart } = useCart()
  const { toggleProduct } = useWishlist()
  const [selectedSize, setSelectedSize] = useState<string | null>(null)
  const remainingStock = Math.max(
    product.stock - getQuantityInCart(product.id),
    0,
  )
  const isUnavailable = Boolean(product.discontinued) || remainingStock === 0
  const hasSizes = Boolean(product.sizes?.length)

  return (
    <article className="overflow-hidden rounded-[28px] border border-white/10 bg-slate-900/70 text-white shadow-card">
      <div className="relative h-64 bg-slate-950/50">
        <Link
          href={`/product/${product.slug}`}
          className="absolute inset-0"
          aria-label={`Ver ${product.title}`}
        >
          <Image
            src={product.image}
            alt={product.title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className={`object-cover ${isUnavailable ? 'grayscale' : ''}`}
          />
        </Link>
        <WishlistButton
          productId={product.id}
          className="absolute right-4 top-4 z-10 h-10 w-10 p-0"
        />
        {isUnavailable && (
          <span className="absolute bottom-4 left-4 rounded-full bg-red-500/90 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
            Produto indisponível
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              <span className="capitalize">{product.category}</span>
              {!isUnavailable && (
                <span className="ml-2 text-emerald-300">
                  {remainingStock} disponível{remainingStock === 1 ? '' : 'is'}
                </span>
              )}
            </p>
            <Link
              href={`/product/${product.slug}`}
              className="mt-2 block text-lg font-semibold leading-snug text-white transition hover:text-brand-300"
            >
              {product.title}
            </Link>
          </div>
          <span className="shrink-0 rounded-full bg-brand-500/15 px-3 py-2 text-sm font-bold text-brand-200">
            {product.price.toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            })}
          </span>
        </div>

        {hasSizes && !isUnavailable && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              Selecione o tamanho
            </p>
            <div className="flex flex-wrap gap-2">
              {product.sizes?.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() =>
                    setSelectedSize((current) =>
                      current === size ? null : size,
                    )
                  }
                  aria-pressed={selectedSize === size}
                  className={`flex h-9 min-w-10 items-center justify-center rounded-full border px-3 text-sm font-semibold transition ${
                    selectedSize === size
                      ? 'border-brand-400 bg-brand-500 text-white'
                      : 'border-white/10 bg-slate-950/70 text-slate-200 hover:border-brand-400/50'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        {!isUnavailable &&
          (hasSizes && !selectedSize ? (
            <button
              type="button"
              disabled
              className="flex h-11 w-full items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-slate-400"
            >
              Selecione um tamanho
            </button>
          ) : (
            <AddToCartButton
              productId={product.id}
              productTitle={product.title}
              productPrice={product.price}
              productImage={product.image}
              productSize={selectedSize ?? undefined}
              stock={product.stock}
              idleLabel="Mover para o carrinho"
              onSuccess={() => void toggleProduct(product.id)}
              className="h-11 w-full bg-brand-500 text-sm text-white hover:bg-brand-400"
            />
          ))}
      </div>
    </article>
  )
}
