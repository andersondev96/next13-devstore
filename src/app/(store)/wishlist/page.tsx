import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ensureCatalogSeeded } from '@/lib/products'
import { WishlistContent } from './wishlist-content.client'
import type { Product } from '@/data/types/product'

export default async function WishlistPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    redirect('/account?callbackUrl=/wishlist')
  }

  await ensureCatalogSeeded()
  const items = await prisma.wishlistItem.findMany({
    where: { userId: session.user.id },
    include: {
      product: {
        include: {
          category: true,
          images: { orderBy: { position: 'asc' } },
          variants: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  const products: Product[] = items.map(({ product }) => {
    const sizes = product.variants
      .filter((variant) => variant.size !== null)
      .map((variant) => {
        const size = variant.size!
        return size.startsWith('S') ? size.slice(1) : size
      })

    return {
      id: product.externalId,
      title: product.title,
      slug: product.slug,
      price: Number(product.price),
      image: product.images[0]?.url ?? '/icon.png',
      description: product.description,
      featured: product.featured,
      discontinued: product.discontinued,
      rating: {
        rate: product.rating,
        count: product.ratingCount,
      },
      stock: product.variants.reduce((total, variant) => total + variant.stock, 0),
      sizes: sizes.length > 0 ? sizes : undefined,
      category: product.category.slug,
    }
  })

  return (
    <div className="flex flex-col gap-8">
      <WishlistContent products={products} />
    </div>
  )
}
