import legacyData from "@/app/api/products/data.json";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../generated/prisma/client";
import type { Size as PrismaSize } from "../../generated/prisma/enums";
import type { Product } from "@/data/types/product";

type LegacyProduct = (typeof legacyData.products)[number];

export interface ProductListOptions {
  q?: string;
  categoria?: string;
  preco_min?: number;
  preco_max?: number;
  rating_min?: number;
  sort?: string;
  page: number;
  limit: number;
}

export interface ProductListResult {
  products: Product[];
  page: number;
  totalPages: number;
  total: number;
}

export interface ProductQuantityResult {
  product?: Pick<Product, "id" | "title" | "price" | "image" | "stock" | "discontinued">;
  quantity: number;
}

export interface CheckoutProduct {
  id: number;
  title: string;
  description: string;
  price: number;
  image: string;
  stock: number;
  discontinued: boolean;
  stripeProductId: string | null;
}

const IS_TEST = process.env.NODE_ENV === "test";
let catalogSeedPromise: Promise<void> | null = null;

const productInclude = {
  category: true,
  images: { orderBy: { position: "asc" as const } },
  variants: true,
} satisfies Prisma.ProductInclude;

type ProductRecord = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

function normalizeString(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

function sizeLabel(size: string) {
  return size.startsWith("S") ? size.slice(1) : size;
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
  };
}

function productRecordToApi(product: ProductRecord): Product {
  const sizes = product.variants
    .filter((variant) => variant.size !== null)
    .map((variant) => sizeLabel(variant.size!));

  return {
    id: product.externalId,
    title: product.title,
    slug: product.slug,
    price: Number(product.price),
    image: product.images[0]?.url ?? "/icon.png",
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
  };
}

function productRecordToCheckout(product: ProductRecord): CheckoutProduct {
  return {
    id: product.externalId,
    title: product.title,
    description: product.description,
    price: Number(product.price),
    image: product.images[0]?.url ?? "/icon.png",
    stock: product.variants.reduce((total, variant) => total + variant.stock, 0),
    discontinued: product.discontinued,
    stripeProductId: product.stripeProductId,
  };
}

const sizeMap: Record<string, PrismaSize> = {
  "34": "S34",
  "35": "S35",
  "36": "S36",
  "37": "S37",
  "38": "S38",
  "39": "S39",
  "40": "S40",
  "41": "S41",
  "42": "S42",
  "43": "S43",
  "44": "S44",
  "45": "S45",
  "46": "S46",
  "47": "S47",
  "48": "S48",
  PP: "PP",
  P: "P",
  M: "M",
  G: "G",
  GG: "GG",
  XG: "XG",
};

async function seedCatalog() {
  if (IS_TEST) return;

  const existingProducts = await prisma.product.count();
  if (existingProducts > 0) return;

  await prisma.$transaction(async (tx) => {
    if ((await tx.product.count()) > 0) return;

    for (const legacyProduct of legacyData.products) {
      const category = await tx.category.upsert({
        where: { slug: legacyProduct.category },
        update: { name: legacyProduct.category },
        create: {
          name: legacyProduct.category,
          slug: legacyProduct.category,
        },
      });

      const product = await tx.product.upsert({
        where: { externalId: legacyProduct.id },
        update: {
          title: legacyProduct.title,
          slug: legacyProduct.slug,
          price: legacyProduct.price,
          description: legacyProduct.description,
          featured: legacyProduct.featured,
          discontinued: false,
          rating: legacyProduct.rating.rate,
          ratingCount: legacyProduct.rating.count,
          categoryId: category.id,
        },
        create: {
          externalId: legacyProduct.id,
          title: legacyProduct.title,
          slug: legacyProduct.slug,
          price: legacyProduct.price,
          description: legacyProduct.description,
          featured: legacyProduct.featured,
          rating: legacyProduct.rating.rate,
          ratingCount: legacyProduct.rating.count,
          categoryId: category.id,
        },
      });

      await tx.productImage.deleteMany({ where: { productId: product.id } });
      await tx.productImage.create({
        data: { productId: product.id, url: legacyProduct.image, position: 0 },
      });

      await tx.productVariant.deleteMany({ where: { productId: product.id } });

      const sizes = legacyProduct.sizes ?? [null];
      const baseStock = Math.floor(legacyProduct.stock / sizes.length);
      const remainderStock = legacyProduct.stock % sizes.length;

      for (const [index, size] of sizes.entries()) {
        const databaseSize = size ? sizeMap[size] : null;

        await tx.productVariant.create({
          data: {
            productId: product.id,
            size: databaseSize,
            stock: baseStock + (index < remainderStock ? 1 : 0),
            sku: `legacy-${legacyProduct.id}-${size ?? "unique"}`,
          },
        });
      }
    }
  });
}

export async function ensureCatalogSeeded() {
  if (IS_TEST) return;

  if (!catalogSeedPromise) {
    catalogSeedPromise = seedCatalog().catch((error) => {
      catalogSeedPromise = null;
      throw error;
    });
  }

  await catalogSeedPromise;
}

export async function getProductRecordBySlug(
  slug: string,
): Promise<ProductRecord | null> {
  if (IS_TEST) return null;

  await ensureCatalogSeeded();
  return prisma.product.findUnique({
    where: { slug },
    include: productInclude,
  });
}

export async function getProductIdentityBySlug(
  slug: string,
): Promise<{ id: string; externalId: number } | null> {
  if (IS_TEST) return null;

  await ensureCatalogSeeded();
  return prisma.product.findUnique({
    where: { slug },
    select: { id: true, externalId: true },
  });
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (IS_TEST) {
    const product = legacyData.products.find((item) => item.slug === slug);
    return product ? legacyProductToApi(product) : null;
  }

  const product = await getProductRecordBySlug(slug);
  return product ? productRecordToApi(product) : null;
}

export async function listFeaturedProducts(): Promise<Product[]> {
  if (IS_TEST) {
    return legacyData.products.filter((product) => product.featured).map(legacyProductToApi);
  }

  await ensureCatalogSeeded();
  const products = await prisma.product.findMany({
    where: { featured: true },
    include: productInclude,
  });

  return products.map(productRecordToApi);
}

export async function listProducts(
  options: ProductListOptions,
): Promise<ProductListResult> {
  let products: Product[];

  if (IS_TEST) {
    products = legacyData.products.map(legacyProductToApi);
  } else {
    await ensureCatalogSeeded();
    const records = await prisma.product.findMany({ include: productInclude });
    products = records.map(productRecordToApi);
  }

  const query = options.q ? normalizeString(options.q) : null;
  const category = options.categoria ? normalizeString(options.categoria) : null;

  products = products.filter((product) => {
    if (
      query &&
      !normalizeString(`${product.title} ${product.description}`).includes(query)
    ) {
      return false;
    }

    if (category && normalizeString(product.category) !== category) return false;
    if (options.preco_min !== undefined && product.price < options.preco_min) return false;
    if (options.preco_max !== undefined && product.price > options.preco_max) return false;
    if (options.rating_min !== undefined && (product.rating?.rate ?? 0) < options.rating_min) {
      return false;
    }

    return true;
  });

  switch (options.sort) {
    case "price_asc":
      products.sort((a, b) => a.price - b.price);
      break;
    case "price_desc":
      products.sort((a, b) => b.price - a.price);
      break;
    case "rating_desc":
      products.sort((a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0));
      break;
  }

  const total = products.length;
  const totalPages = Math.max(1, Math.ceil(total / options.limit));
  const page = Math.min(Math.max(options.page, 1), totalPages);

  return {
    products: products.slice((page - 1) * options.limit, page * options.limit),
    page,
    totalPages,
    total,
  };
}

export async function getProductsForCheckout(
  externalIds: number[],
): Promise<CheckoutProduct[]> {
  if (externalIds.length === 0) return [];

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
      }));
  }

  await ensureCatalogSeeded();
  const products = await prisma.product.findMany({
    where: { externalId: { in: externalIds } },
    include: productInclude,
  });

  return products.map(productRecordToCheckout);
}

async function getProductByExternalId(externalId: number) {
  if (IS_TEST) {
    const product = legacyData.products.find((item) => item.id === externalId);
    return product ? legacyProductToApi(product) : null;
  }

  await ensureCatalogSeeded();
  const product = await prisma.product.findUnique({
    where: { externalId },
    include: productInclude,
  });

  return product ? productRecordToApi(product) : null;
}

export async function validateProductQuantity(
  externalId: number,
  quantity: number,
): Promise<ProductQuantityResult> {
  const product = await getProductByExternalId(externalId);

  if (!product) return { quantity: 0 };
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
  };
}
