import 'server-only'
import data from '@/app/api/products/data.json'
import { getCatalogProductImageUrl } from '@/lib/product-image'
import { prisma } from '@/lib/prisma'
import { toStoredOrderStatus, type StoredOrderStatus } from '@/lib/order-status'

export interface StoredOrderItem {
  name: string
  image: string
  slug: string
  quantity: number
  price: number
  hasReview: boolean
  size?: string
}

export interface StoredOrder {
  id: string
  date: string
  status: StoredOrderStatus
  reviewEligible: boolean
  items: StoredOrderItem[]
  total: number
  address: string
  payment: string
  subtotal: number
  discount: number
  shipping: number
}

export interface OrdersPage {
  orders: StoredOrder[]
  total: number
  activeTotal: number
  page: number
  pageSize: number
  totalPages: number
}

export interface OrdersPageOptions {
  page?: number
  pageSize?: number
}

interface CreateOrderInput {
  userId: string
  publicId: string
  address: string
  paymentMethod: 'PIX' | 'Cartão de crédito'
  paymentDetails: string
  payment: string
  paymentStatus?: 'PENDING' | 'PAID' | 'CANCELED'
  items: {
    productId: number
    quantity: number
    size?: string
  }[]
  subtotal: number
  discount: number
  shipping?: number
  total: number
}

const memoryOrders = new Map<string, StoredOrder[]>()
const IS_TEST = process.env.NODE_ENV === 'test'

export async function createStoredOrder(
  input: CreateOrderInput,
): Promise<StoredOrder> {
  if (IS_TEST) {
    const items = input.items.map((item) => {
      const product = data.products.find(
        (candidate) => candidate.id === item.productId,
      )
      return {
        name: product?.title ?? 'Produto',
        image: product?.image ?? '/lumen-mark.svg',
        slug: product?.slug ?? '',
        quantity: item.quantity,
        price: product?.price ?? 0,
        hasReview: false,
        size: item.size,
      }
    })
    const order: StoredOrder = {
      id: input.publicId,
      date: new Date().toISOString(),
      status: toStoredOrderStatus(
        input.paymentStatus ?? 'PAID',
        input.paymentMethod,
      ),
      reviewEligible:
        input.paymentStatus === 'PAID' || input.paymentStatus === undefined,
      items,
      total: input.total,
      address: input.address,
      payment: input.payment,
      subtotal: input.subtotal,
      discount: input.discount,
      shipping: input.shipping ?? 0,
    }
    memoryOrders.set(input.userId, [
      order,
      ...(memoryOrders.get(input.userId) ?? []),
    ])
    return order
  }

  const storedItems: StoredOrderItem[] = []
  await prisma.$transaction(async (tx: any) => {
    const order = await tx.order.create({
      data: {
        publicId: input.publicId,
        userId: input.userId,
        total: input.total,
        subtotal: input.subtotal,
        discount: input.discount,
        shipping: input.shipping ?? 0,
        address: input.address,
        paymentMethod: input.paymentMethod,
        paymentDetails: input.paymentDetails,
        status: input.paymentStatus ?? 'PAID',
      },
    })

    for (const item of input.items) {
      const product = await tx.product.findUnique({
        where: { externalId: item.productId },
        include: {
          variants: true,
          images: { orderBy: { position: 'asc' } },
        },
      })
      if (!product) throw new Error('PRODUCT_NOT_FOUND')

      let variant =
        product.variants.find((candidate: any) =>
          item.size ? candidate.size === item.size : candidate.size === null,
        ) ?? product.variants[0]

      if (!variant) {
        variant = await tx.productVariant.create({
          data: {
            productId: product.id,
            size: item.size ? item.size : null,
            stock: 0,
          },
        })
      }

      await tx.orderItem.create({
        data: {
          orderId: order.id,
          productVariantId: variant.id,
          quantity: item.quantity,
          priceAtPurchase: product.price,
        },
      })
      storedItems.push({
        name: product.title,
        image: getCatalogProductImageUrl(
          product.images[0]?.url ?? '/lumen-mark.svg',
        ),
        slug: product.slug,
        quantity: item.quantity,
        price: Number(product.price),
        hasReview: false,
        size: item.size,
      })
    }
  })

  return {
    id: input.publicId,
    date: new Date().toISOString(),
    status: toStoredOrderStatus(
      input.paymentStatus ?? 'PAID',
      input.paymentMethod,
    ),
    reviewEligible:
      input.paymentStatus === 'PAID' || input.paymentStatus === undefined,
    items: storedItems,
    total: input.total,
    address: input.address,
    payment: input.payment,
    subtotal: input.subtotal,
    discount: input.discount,
    shipping: input.shipping ?? 0,
  }
}

export async function updateStoredOrderPaymentStatus(
  publicId: string,
  paymentStatus: 'PAID' | 'CANCELED',
): Promise<number> {
  if (IS_TEST) {
    let updated = 0
    for (const [userId, orders] of memoryOrders) {
      memoryOrders.set(
        userId,
        orders.map((order) => {
          if (order.id !== publicId) return order
          updated += 1
          return {
            ...order,
            status: toStoredOrderStatus(
              paymentStatus,
              order.payment.split(' — ')[0],
            ),
            reviewEligible: paymentStatus === 'PAID',
            payment: `${order.payment.split(' — ')[0]} — ${
              paymentStatus === 'PAID'
                ? 'pagamento confirmado pelo Stripe'
                : 'pagamento cancelado pelo Stripe'
            }`,
          }
        }),
      )
    }
    return updated
  }

  const result = await prisma.order.updateMany({
    where: { publicId },
    data: {
      status: paymentStatus,
      paymentDetails:
        paymentStatus === 'PAID'
          ? 'Pagamento confirmado pelo Stripe'
          : 'Pagamento cancelado pelo Stripe',
    },
  })
  return result.count
}

export async function updateStoredOrderStripeTotals(
  publicId: string,
  total: number,
  discount: number,
): Promise<number> {
  if (IS_TEST) {
    let updated = 0
    for (const [userId, orders] of memoryOrders) {
      memoryOrders.set(
        userId,
        orders.map((order) => {
          if (order.id !== publicId) return order
          updated += 1
          return { ...order, total, discount }
        }),
      )
    }
    return updated
  }

  const result = await prisma.order.updateMany({
    where: { publicId },
    data: { total, discount },
  })
  return result.count
}

export async function setStoredOrderStripeSessionId(
  publicId: string,
  stripeSessionId: string,
): Promise<number> {
  if (IS_TEST) {
    return 1
  }

  const result = await prisma.order.updateMany({
    where: { publicId },
    data: { stripeSessionId },
  })
  return result.count
}

export async function getStoredOrders(
  userId: string,
  options: { skip?: number; take?: number } = {},
): Promise<StoredOrder[]> {
  if (IS_TEST) {
    const orders = memoryOrders.get(userId) ?? []
    const start = options.skip ?? 0
    const end = options.take === undefined ? undefined : start + options.take
    return orders.slice(start, end).map((order) => ({
      ...order,
      items: order.items.map((item) => ({ ...item })),
    }))
  }

  const orders = await prisma.order.findMany({
    where: { userId },
    select: {
      publicId: true,
      createdAt: true,
      total: true,
      subtotal: true,
      discount: true,
      shipping: true,
      address: true,
      paymentMethod: true,
      paymentDetails: true,
      status: true,
      orderItems: {
        select: {
          quantity: true,
          priceAtPurchase: true,
          productVariant: {
            select: {
              size: true,
              product: {
                select: {
                  title: true,
                  slug: true,
                  images: {
                    orderBy: { position: 'asc' },
                    select: { url: true },
                    take: 1,
                  },
                  reviews: {
                    where: { userId },
                    select: { id: true },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    ...(options.skip !== undefined ? { skip: options.skip } : {}),
    ...(options.take !== undefined ? { take: options.take } : {}),
  })

  return (orders as any[]).map((order) => {
    return {
      id: order.publicId,
      date: order.createdAt.toISOString(),
      status: toStoredOrderStatus(order.status, order.paymentMethod),
      reviewEligible: ['PAID', 'SHIPPED', 'DELIVERED'].includes(order.status),
      items: order.orderItems.map((item: any) => {
        const product = item.productVariant.product
        return {
          name: product.title,
          image: getCatalogProductImageUrl(
            product.images[0]?.url ?? '/lumen-mark.svg',
          ),
          slug: product.slug,
          quantity: item.quantity,
          price: Number(item.priceAtPurchase),
          hasReview: product.reviews.length > 0,
          size: item.productVariant.size ?? undefined,
        }
      }),
      total: Number(order.total),
      address: order.address,
      payment: `${order.paymentMethod}${order.paymentDetails ? ` — ${order.paymentDetails}` : ''}`,
      subtotal: Number(order.subtotal),
      discount: Number(order.discount),
      shipping: Number(order.shipping),
    }
  })
}

export async function getOrdersPageByUserId(
  userId: string,
  options: OrdersPageOptions = {},
): Promise<OrdersPage> {
  const pageSize = Math.min(Math.max(options.pageSize ?? 10, 1), 50)
  const page = Math.max(options.page ?? 1, 1)

  if (!userId) {
    return {
      orders: [],
      total: 0,
      activeTotal: 0,
      page,
      pageSize,
      totalPages: 0,
    }
  }

  if (IS_TEST) {
    const allOrders = memoryOrders.get(userId) ?? []
    const total = allOrders.length
    const activeTotal = allOrders.filter(
      (order) => order.status !== 'Cancelada',
    ).length
    const totalPages = Math.ceil(total / pageSize)
    const orders = await getStoredOrders(userId, {
      skip: (page - 1) * pageSize,
      take: pageSize,
    })
    return { orders, total, activeTotal, page, pageSize, totalPages }
  }

  const [orders, total, activeTotal] = await Promise.all([
    getStoredOrders(userId, {
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.order.count({ where: { userId } }),
    prisma.order.count({ where: { userId, status: { not: 'CANCELED' } } }),
  ])

  return {
    orders,
    total,
    activeTotal,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

export async function getAccountOrderSummaryByUserId(userId: string): Promise<{
  orders: StoredOrder[]
  activeTotal: number
}> {
  if (!userId) return { orders: [], activeTotal: 0 }

  if (IS_TEST) {
    const allOrders = memoryOrders.get(userId) ?? []
    return {
      orders: await getStoredOrders(userId, { take: 3 }),
      activeTotal: allOrders.filter((order) => order.status !== 'Cancelada')
        .length,
    }
  }

  const [orders, activeTotal] = await Promise.all([
    getStoredOrders(userId, { take: 3 }),
    prisma.order.count({ where: { userId, status: { not: 'CANCELED' } } }),
  ])

  return { orders, activeTotal }
}
