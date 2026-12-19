import { Product } from '@/data/types/products'
import { Metadata } from 'next'
import { unstable_cache as unstableCache } from 'next/cache'
import { notFound } from 'next/navigation'
import { getProductBySlug } from '@/lib/products'
import { ProductReviews } from './product-reviews.client'
import { ProductPageContent } from './product-page-content-client'

interface ProductProps {
  params: Promise<{
    slug: string
  }>
}

export const revalidate = 3600

const getCachedProduct = unstableCache(
  (slug: string) => getProductBySlug(slug),
  ['product-by-slug'],
  { revalidate: 60 * 60 },
)

async function getProduct(slug: string): Promise<Product> {
  const product = await getCachedProduct(slug)
  if (!product) notFound()
  return product
}

export async function generateMetadata({
  params,
}: ProductProps): Promise<Metadata> {
  const { slug } = await params
  const product = await getProduct(slug)

  // NOTA: Para produção, você deve usar uma URL absoluta para a imagem.
  // Isso pode ser alcançado usando uma variável de ambiente ou `metadataBase`.
  const imageUrl = product.image

  return {
    title: product.title,
    description: product.description,
    openGraph: {
      title: product.title,
      description: product.description,
      images: [{ url: imageUrl, width: 800, height: 800, alt: product.title }],
      locale: 'pt_BR',
      type: 'website',
    },
  }
}

export default async function ProductPage({ params }: ProductProps) {
  const { slug } = await params
  const product = await getProduct(slug)

  return (
    <ProductPageContent product={product}>
      <ProductReviews productSlug={product.slug} />
    </ProductPageContent>
  )
}
