import "server-only";
import data from "@/app/api/products/data.json";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { toStoredOrderStatus, type StoredOrderStatus } from "@/lib/order-status";

export interface StoredOrderItem {
  name: string;
  image: string;
  slug: string;
  quantity: number;
  price: number;
  hasReview: boolean;
  size?: string;
}

export interface StoredOrder {
  id: string;
  date: string;
  status: StoredOrderStatus;
  reviewEligible: boolean;
  items: StoredOrderItem[];
  total: number;
  address: string;
  payment: string;
  subtotal: number;
  discount: number;
  shipping: number;
}

interface CreateOrderInput {
  userId: string;
  publicId: string;
  address: string;
  paymentMethod: "PIX" | "Cartão de crédito";
  paymentDetails: string;
  payment: string;
  paymentStatus?: "PENDING" | "PAID" | "CANCELED";
  items: {
    productId: number;
    quantity: number;
    size?: string;
  }[];
  subtotal: number;
  discount: number;
  shipping?: number;
  total: number;
}

const memoryOrders = new Map<string, StoredOrder[]>();
const IS_TEST = process.env.NODE_ENV === "test";

export async function createStoredOrder(input: CreateOrderInput): Promise<StoredOrder> {
  if (IS_TEST) {
    const items = input.items.map((item) => {
      const product = data.products.find((candidate) => candidate.id === item.productId);
      return {
        name: product?.title ?? "Produto",
        image: product?.image ?? "/lumen-mark.svg",
        slug: product?.slug ?? "",
        quantity: item.quantity,
        price: product?.price ?? 0,
        hasReview: false,
        size: item.size,
      };
    });
    const order: StoredOrder = {
      id: input.publicId,
      date: new Date().toISOString(),
      status: toStoredOrderStatus(
        input.paymentStatus ?? "PAID",
        input.paymentMethod,
      ),
      reviewEligible: input.paymentStatus === "PAID" || input.paymentStatus === undefined,
      items,
      total: input.total,
      address: input.address,
      payment: input.payment,
      subtotal: input.subtotal,
      discount: input.discount,
      shipping: input.shipping ?? 0,
    };
    memoryOrders.set(input.userId, [order, ...(memoryOrders.get(input.userId) ?? [])]);
    return order;
  }

  const storedItems: StoredOrderItem[] = [];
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
        status: input.paymentStatus ?? "PAID",
      },
    });

    for (const item of input.items) {
      const product = await tx.product.findUnique({
        where: { externalId: item.productId },
        include: {
          variants: true,
          images: { orderBy: { position: "asc" } },
        },
      });
      if (!product) throw new Error("PRODUCT_NOT_FOUND");

      let variant =
        product.variants.find((candidate: any) =>
          item.size ? candidate.size === item.size : candidate.size === null,
        ) ?? product.variants[0];

      if (!variant) {
        variant = await tx.productVariant.create({
          data: {
            productId: product.id,
            size: item.size ? item.size : null,
            stock: 0,
          },
        });
      }

      await tx.orderItem.create({
        data: {
          orderId: order.id,
          productVariantId: variant.id,
          quantity: item.quantity,
          priceAtPurchase: product.price,
        },
      });
      storedItems.push({
        name: product.title,
        image: product.images[0]?.url ?? "/lumen-mark.svg",
        slug: product.slug,
        quantity: item.quantity,
        price: Number(product.price),
        hasReview: false,
        size: item.size,
      });
    }
  });

  return {
    id: input.publicId,
    date: new Date().toISOString(),
    status: toStoredOrderStatus(
      input.paymentStatus ?? "PAID",
      input.paymentMethod,
    ),
    reviewEligible: input.paymentStatus === "PAID" || input.paymentStatus === undefined,
    items: storedItems,
    total: input.total,
    address: input.address,
    payment: input.payment,
    subtotal: input.subtotal,
    discount: input.discount,
    shipping: input.shipping ?? 0,
  };
}

export async function updateStoredOrderPaymentStatus(
  publicId: string,
  paymentStatus: "PAID" | "CANCELED",
): Promise<number> {
  if (IS_TEST) {
    let updated = 0;
    for (const [userId, orders] of memoryOrders) {
      memoryOrders.set(
        userId,
        orders.map((order) => {
          if (order.id !== publicId) return order;
          updated += 1;
          return {
            ...order,
            status: toStoredOrderStatus(
              paymentStatus,
              order.payment.split(" — ")[0],
            ),
            reviewEligible: paymentStatus === "PAID",
            payment: `${order.payment.split(" — ")[0]} — ${
              paymentStatus === "PAID"
                ? "pagamento confirmado pelo Stripe"
                : "pagamento cancelado pelo Stripe"
            }`,
          };
        }),
      );
    }
    return updated;
  }

  const result = await prisma.order.updateMany({
    where: { publicId },
    data: {
      status: paymentStatus,
      paymentDetails:
        paymentStatus === "PAID"
          ? "Pagamento confirmado pelo Stripe"
          : "Pagamento cancelado pelo Stripe",
    },
  });
  return result.count;
}

export async function updateStoredOrderStripeTotals(
  publicId: string,
  total: number,
  discount: number,
): Promise<number> {
  if (IS_TEST) {
    let updated = 0;
    for (const [userId, orders] of memoryOrders) {
      memoryOrders.set(
        userId,
        orders.map((order) => {
          if (order.id !== publicId) return order;
          updated += 1;
          return { ...order, total, discount };
        }),
      );
    }
    return updated;
  }

  const result = await prisma.order.updateMany({
    where: { publicId },
    data: { total, discount },
  });
  return result.count;
}

export async function setStoredOrderStripeSessionId(
  publicId: string,
  stripeSessionId: string,
): Promise<number> {
  if (IS_TEST) {
    return 1;
  }

  const result = await prisma.order.updateMany({
    where: { publicId },
    data: { stripeSessionId },
  });
  return result.count;
}

export async function getStoredOrders(userId: string): Promise<StoredOrder[]> {
  if (IS_TEST) {
    return (memoryOrders.get(userId) ?? []).map((order) => ({
      ...order,
      items: order.items.map((item) => ({ ...item })),
    }));
  }

  const orders = await prisma.order.findMany({
    where: { userId },
    include: {
      orderItems: {
        include: {
          productVariant: {
            include: {
              product: {
                include: {
                  images: { orderBy: { position: "asc" } },
                  reviews: { where: { userId }, select: { id: true } },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (orders as any[]).map((order) => {
    return {
      id: order.publicId,
      date: order.createdAt.toISOString(),
      status: toStoredOrderStatus(order.status, order.paymentMethod),
      reviewEligible: ["PAID", "SHIPPED", "DELIVERED"].includes(order.status),
      items: order.orderItems.map((item: any) => {
        const product = item.productVariant.product;
        return {
          name: product.title,
          image: product.images[0]?.url ?? "/lumen-mark.svg",
          slug: product.slug,
          quantity: item.quantity,
          price: Number(item.priceAtPurchase),
          hasReview: product.reviews.length > 0,
          size: item.productVariant.size ?? undefined,
        };
      }),
      total: Number(order.total),
      address: order.address,
      payment: `${order.paymentMethod}${order.paymentDetails ? ` — ${order.paymentDetails}` : ""}`,
      subtotal: Number(order.subtotal),
      discount: Number(order.discount),
      shipping: Number(order.shipping),
    };
  });
}

export async function getOrdersByUserId(userId: string): Promise<StoredOrder[]> {
  if (!userId) return [];

  if (!IS_TEST) {
    const orders = await prisma.order.findMany({
      where: { userId },
      select: {
        publicId: true,
        stripeSessionId: true,
      },
    });
    const ordersWithStripeSession = orders.flatMap((order) =>
      order.stripeSessionId
        ? [{ ...order, stripeSessionId: order.stripeSessionId }]
        : [],
    );

    if (ordersWithStripeSession.length > 0) {
      const stripe = getStripe();
      await Promise.all(
        ordersWithStripeSession.map(async (order) => {
          const checkoutSession = await stripe.checkout.sessions.retrieve(
            order.stripeSessionId,
          );
          if (
            checkoutSession.metadata?.publicId !== order.publicId ||
            checkoutSession.metadata?.userId !== userId
          ) {
            throw new Error("A sessão Stripe não corresponde ao pedido.");
          }

          const paymentStatus =
            checkoutSession.payment_status === "paid"
              ? "PAID"
              : checkoutSession.status === "expired"
                ? "CANCELED"
                : null;
          if (paymentStatus) {
            await updateStoredOrderPaymentStatus(order.publicId, paymentStatus);
          }
        }),
      );
    }
  }

  return getStoredOrders(userId);
}
