import legacyData from '@/app/api/products/data.json'
import { prisma } from '@/lib/prisma'
import { unstable_cache } from 'next/cache'
import { getCatalogProductImageUrl } from '@/lib/product-image'
import type { Prisma } from '../../generated/prisma/client'
import type { Product } from '@/data/types/product'

type LegacyProduct = (typeof legacyData.products)[number]

export interface ProductListOptions {
  q?: string
  categoria?: string
  preco_min?: number
  preco_max?: number
  rating_min?: number
  sort?: string
  page: number
  limit: number
}

export interface ProductListResult {
  products: Product[]
  page: number
  totalPages: number
  total: number
}

export interface ProductQuantityResult {
  product?: Pick<
    Product,
    'id' | 'title' | 'price' | 'image' | 'stock' | 'discontinued'
  >
  quantity: number
}

export interface CheckoutProduct {
  id: number
  title: string
  description: string
  price: number
  image: string
  stock: number
  discontinued: boolean
  stripeProductId: string | null
}

const IS_TEST = process.env.NODE_ENV === 'test'

const productInclude = {
  category: true,
  images: { orderBy: { position: 'asc' as const } },
  variants: true,
} satisfies Prisma.ProductInclude

const productListInclude = {
  category: { select: { slug: true } },
  images: {
    select: { url: true },
    orderBy: { position: 'asc' as const },
    take: 1,
  },
  variants: { select: { size: true, stock: true } },
} satisfies Prisma.ProductInclude

type ProductRecord = Prisma.ProductGetPayload<{
  include: typeof productInclude
}>

type ProductListRecord = Prisma.ProductGetPayload<{
  include: typeof productListInclude
}>

function normalizeString(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
}

function sizeLabel(size: string) {
  return size.startsWith('S') ? size.slice(1) : size
}

function legacyProductToApi(product: LegacyProduct): Product {
  return {
    id: product.id,
    title: product.title,
    slug: product.slug,
    price: product.price,
    image: product.image,
    description: product.description,
    featured: product.featured,
    discontinued: false,
    rating: product.rating,
    stock: product.stock,
    sizes: product.sizes,
    category: product.category,
  }
}

function productRecordToApi(product: ProductRecord): Product {
  const sizes = product.variants
    .filter((variant) => variant.size !== null)
    .map((variant) => sizeLabel(variant.size!))

  return {
    id: product.externalId,
    title: product.title,
    slug: product.slug,
    price: Number(product.price),
    image: getCatalogProductImageUrl(product.images[0]?.url ?? '/icon.png'),
    description: product.description,
    featured: product.featured,
    discontinued: product.discontinued,
    rating: {
      rate: product.rating,
      count: product.ratingCount,
    },
    stock: product.variants.reduce(
      (total, variant) => total + variant.stock,
      0,
    ),
    sizes: sizes.length > 0 ? sizes : undefined,
    category: product.category.slug,
  }
}

function productListRecordToApi(product: ProductListRecord): Product {
  const sizes = product.variants
    .filter((variant) => variant.size !== null)
    .map((variant) => sizeLabel(variant.size!))

  return {
    id: product.externalId,
    title: product.title,
    slug: product.slug,
    price: Number(product.price),
    image: getCatalogProductImageUrl(product.images[0]?.url ?? '/icon.png'),
    description: product.description,
    featured: product.featured,
    discontinued: product.discontinued,
    rating: {
      rate: product.rating,
      count: product.ratingCount,
    },
    stock: product.variants.reduce(
      (total, variant) => total + variant.stock,
      0,
    ),
    sizes: sizes.length > 0 ? sizes : undefined,
    category: product.category.slug,
  }
}

function productRecordToCheckout(product: ProductRecord): CheckoutProduct {
  return {
    id: product.externalId,
    title: product.title,
    description: product.description,
    price: Number(product.price),
    image: getCatalogProductImageUrl(product.images[0]?.url ?? '/icon.png'),
    stock: product.variants.reduce(
      (total, variant) => total + variant.stock,
      0,
    ),
    discontinued: product.discontinued,
    stripeProductId: product.stripeProductId,
  }
}

export async function getProductRecordBySlug(
  slug: string,
): Promise<ProductRecord | null> {
  if (IS_TEST) return null

  return prisma.product.findUnique({
    where: { slug },
    include: productInclude,
  })
}

export async function getProductIdentityBySlug(
  slug: string,
): Promise<{ id: string; externalId: number } | null> {
  if (IS_TEST) return null

  return prisma.product.findUnique({
    where: { slug },
    select: { id: true, externalId: true },
  })
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (IS_TEST) {
    const product = legacyData.products.find((item) => item.slug === slug)
    return product ? legacyProductToApi(product) : null
  }

  const product = await getProductRecordBySlug(slug)
  return product ? productRecordToApi(product) : null
}

export async function listFeaturedProducts(): Promise<Product[]> {
  if (IS_TEST) {
    return legacyData.products
      .filter((product) => product.featured)
      .map(legacyProductToApi)
  }

  const products = await prisma.product.findMany({
    where: { featured: true },
    include: productInclude,
  })

  return products.map(productRecordToApi)
}

export async function listProducts(
  options: ProductListOptions,
): Promise<ProductListResult> {
  if (IS_TEST) {
    let products = legacyData.products.map(legacyProductToApi)
    const query = options.q ? normalizeString(options.q) : null
    const category = options.categoria
      ? normalizeString(options.categoria)
      : null

    products = products.filter((product) => {
      if (
        query &&
        !normalizeString(`${product.title} ${product.description}`).includes(
          query,
        )
      ) {
        return false
      }

      if (category && normalizeString(product.category) !== category)
        return false
      if (options.preco_min !== undefined && product.price < options.preco_min)
        return false
      if (options.preco_max !== undefined && product.price > options.preco_max)
        return false
      if (
        options.rating_min !== undefined &&
        (product.rating?.rate ?? 0) < options.rating_min
      ) {
        return false
      }

      return true
    })

    sortProducts(products, options.sort)

    const limit = normalizeLimit(options.limit)
    const total = products.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const page = clampPage(options.page, totalPages)

    return {
      products: products.slice((page - 1) * limit, page * limit),
      page,
      totalPages,
      total,
    }
  }

  const limit = normalizeLimit(options.limit)
  const where = buildProductWhere(options)
  const total = await prisma.product.count({ where })
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const page = clampPage(options.page, totalPages)

  const records = await prisma.product.findMany({
    where,
    include: productListInclude,
    orderBy: buildProductOrderBy(options.sort),
    skip: (page - 1) * limit,
    take: limit,
  })

  return {
    products: records.map(productListRecordToApi),
    page,
    totalPages,
    total,
  }
}

const PRODUCT_LIST_REVALIDATE_SECONDS = 60

/**
 * Cache usado somente pelas páginas públicas. As rotas API continuam usando
 * `listProducts` diretamente para preservar respostas atuais para clientes
 * externos e para o carregamento progressivo no navegador.
 */
export async function listCachedProducts(
  options: ProductListOptions,
): Promise<ProductListResult> {
  if (IS_TEST) return listProducts(options)

  return unstable_cache(
    () => listProducts(options),
    ['product-list', JSON.stringify(options)],
    {
      revalidate: PRODUCT_LIST_REVALIDATE_SECONDS,
      tags: ['products'],
    },
  )()
}

function normalizeLimit(limit: number) {
  if (!Number.isFinite(limit)) return 9
  return Math.min(Math.max(Math.floor(limit), 1), 50)
}

function clampPage(page: number, totalPages: number) {
  const normalizedPage = Number.isFinite(page) ? Math.floor(page) : 1
  return Math.min(Math.max(normalizedPage, 1), totalPages)
}

function sortProducts(products: Product[], sort?: string) {
  switch (sort) {
    case 'price_asc':
      products.sort((a, b) => a.price - b.price)
      break
    case 'price_desc':
      products.sort((a, b) => b.price - a.price)
      break
    case 'rating_desc':
      products.sort((a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0))
      break
  }
}

function buildProductWhere(
  options: ProductListOptions,
): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {}
  const query = options.q?.trim()
  const category = options.categoria
    ? normalizeString(options.categoria)
    : undefined

  if (query) {
    where.OR = [
      { title: { contains: query, mode: 'insensitive' } },
      { description: { contains: query, mode: 'insensitive' } },
    ]
  }

  if (category) {
    where.category = {
      slug: { equals: category, mode: 'insensitive' },
    }
  }

  if (options.preco_min !== undefined) {
    where.price = {
      ...(where.price as Prisma.DecimalFilter),
      gte: options.preco_min,
    }
  }

  if (options.preco_max !== undefined) {
    where.price = {
      ...(where.price as Prisma.DecimalFilter),
      lte: options.preco_max,
    }
  }

  if (options.rating_min !== undefined) {
    where.rating = { gte: options.rating_min }
  }

  return where
}

function buildProductOrderBy(
  sort?: string,
): Prisma.ProductOrderByWithRelationInput[] {
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === 'price_asc'
      ? { price: 'asc' }
      : sort === 'price_desc'
        ? { price: 'desc' }
        : sort === 'rating_desc'
          ? { rating: 'desc' }
          : { externalId: 'asc' }

  return [orderBy, { externalId: 'asc' }]
}

export async function getProductsForCheckout(
  externalIds: number[],
): Promise<CheckoutProduct[]> {
  if (externalIds.length === 0) return []

  if (IS_TEST) {
    return legacyData.products
      .filter((product) => externalIds.includes(product.id))
      .map((product) => ({
        id: product.id,
        title: product.title,
        description: product.description,
        price: product.price,
        image: product.image,
        stock: product.stock,
        discontinued: false,
        stripeProductId: null,
      }))
  }

  const products = await prisma.product.findMany({
    where: { externalId: { in: externalIds } },
    include: productInclude,
  })

  return products.map(productRecordToCheckout)
}

async function getProductByExternalId(externalId: number) {
  if (IS_TEST) {
    const product = legacyData.products.find((item) => item.id === externalId)
    return product ? legacyProductToApi(product) : null
  }

  const product = await prisma.product.findUnique({
    where: { externalId },
    include: productInclude,
  })

  return product ? productRecordToApi(product) : null
}

export async function validateProductQuantity(
  externalId: number,
  quantity: number,
): Promise<ProductQuantityResult> {
  const product = await getProductByExternalId(externalId)

  if (!product) return { quantity: 0 }
  return {
    product: {
      id: product.id,
      title: product.title,
      price: product.price,
      image: product.image,
      stock: product.stock,
      discontinued: product.discontinued,
    },
    quantity,
  }
}
