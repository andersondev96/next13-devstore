import { prisma } from '@/lib/prisma'
import { getStripe } from '@/lib/stripe'

const DATABASE_PRODUCT_ID_METADATA_KEY = 'databaseProductId'
const PRODUCT_SLUG_METADATA_KEY = 'slug'

export class StripeCatalogSyncError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StripeCatalogSyncError'
  }
}

export async function syncStripeProductLinks(): Promise<Map<number, string>> {
  const stripe = getStripe()
  const [databaseProducts, stripeProducts] = await Promise.all([
    prisma.product.findMany({
      select: {
        externalId: true,
        slug: true,
        title: true,
        description: true,
        stripeProductId: true,
      },
    }),
    (async () => {
      const products: Awaited<ReturnType<typeof stripe.products.list>>['data'] =
        []
      await stripe.products
        .list({ active: true, limit: 100 })
        .autoPagingEach((product) => {
          products.push(product)
        })
      return products
    })(),
  ])

  const linkedProducts = new Map<number, string>()
  const assignedStripeIds = new Set<string>()

  for (const product of databaseProducts) {
    const slugMatches = stripeProducts.filter(
      (candidate) =>
        candidate.metadata[PRODUCT_SLUG_METADATA_KEY] === product.slug,
    )
    if (slugMatches.length > 1) {
      throw new StripeCatalogSyncError(
        `Mais de um produto Stripe corresponde ao slug "${product.slug}".`,
      )
    }

    const legacyMatches = stripeProducts.filter(
      (candidate) =>
        candidate.metadata[DATABASE_PRODUCT_ID_METADATA_KEY] ===
        String(product.externalId),
    )
    if (!slugMatches.length && legacyMatches.length > 1) {
      throw new StripeCatalogSyncError(
        `Mais de um produto Stripe corresponde ao produto "${product.slug}".`,
      )
    }

    let stripeProduct: (typeof stripeProducts)[number] | undefined =
      slugMatches[0] ?? legacyMatches[0]
    if (!stripeProduct && product.stripeProductId) {
      const savedProduct = stripeProducts.find(
        (candidate) => candidate.id === product.stripeProductId,
      )

      const linkedSlug = savedProduct?.metadata[PRODUCT_SLUG_METADATA_KEY]
      const linkedDatabaseProductId =
        savedProduct?.metadata[DATABASE_PRODUCT_ID_METADATA_KEY]
      if (
        (linkedSlug && linkedSlug !== product.slug) ||
        (linkedDatabaseProductId &&
          linkedDatabaseProductId !== String(product.externalId))
      ) {
        throw new StripeCatalogSyncError(
          `O produto Stripe vinculado a "${product.slug}" pertence a outro produto.`,
        )
      }
      stripeProduct = savedProduct
    }

    if (!stripeProduct) {
      const titleMatches = stripeProducts.filter(
        (candidate) =>
          candidate.name === product.title &&
          !candidate.metadata[PRODUCT_SLUG_METADATA_KEY] &&
          (!candidate.metadata[DATABASE_PRODUCT_ID_METADATA_KEY] ||
            candidate.metadata[DATABASE_PRODUCT_ID_METADATA_KEY] ===
              String(product.externalId)),
      )
      if (titleMatches.length > 1) {
        throw new StripeCatalogSyncError(
          `Mais de um produto Stripe corresponde ao nome "${product.title}".`,
        )
      }
      stripeProduct = titleMatches[0]
    }

    if (!stripeProduct) {
      throw new StripeCatalogSyncError(
        `O produto "${product.slug}" não foi encontrado no catálogo do Stripe. Cadastre-o no Stripe antes de iniciar o checkout.`,
      )
    }
    if (assignedStripeIds.has(stripeProduct.id)) {
      throw new StripeCatalogSyncError(
        `O produto Stripe "${stripeProduct.id}" corresponde a mais de um produto do banco.`,
      )
    }
    assignedStripeIds.add(stripeProduct.id)

    const metadata = {
      [DATABASE_PRODUCT_ID_METADATA_KEY]: String(product.externalId),
      [PRODUCT_SLUG_METADATA_KEY]: product.slug,
    }
    const metadataNeedsUpdate =
      stripeProduct.metadata[DATABASE_PRODUCT_ID_METADATA_KEY] !==
        metadata[DATABASE_PRODUCT_ID_METADATA_KEY] ||
      stripeProduct.metadata[PRODUCT_SLUG_METADATA_KEY] !== metadata.slug
    if (
      stripeProduct.name !== product.title ||
      stripeProduct.description !== product.description ||
      metadataNeedsUpdate
    ) {
      await stripe.products.update(stripeProduct.id, {
        name: product.title,
        description: product.description,
        metadata,
      })
    }

    if (product.stripeProductId !== stripeProduct.id) {
      await prisma.product.update({
        where: { externalId: product.externalId },
        data: { stripeProductId: stripeProduct.id },
      })
    }

    linkedProducts.set(product.externalId, stripeProduct.id)
  }

  return linkedProducts
}
