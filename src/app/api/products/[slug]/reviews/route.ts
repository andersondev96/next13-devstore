import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getProductIdentityBySlug } from "@/lib/products";
import { z } from "zod";

export const dynamic = "force-dynamic";

const reviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(500),
});

function mapReview(
  review: {
    id: string;
    userId: string;
    rating: number;
    comment: string;
    createdAt: Date;
    user: { name: string };
  },
  productId: number,
) {
  return {
    id: review.id,
    productId,
    userId: review.userId,
    author: review.user.name,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt.toISOString(),
  };
}

export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const [product, session] = await Promise.all([
    getProductIdentityBySlug(slug),
    auth(),
  ]);

  if (!product) {
    return Response.json({ message: "Product not found." }, { status: 404 });
  }

  const userId = session?.user?.id;
  const [reviews, eligibleOrder, existingReviewRecord] = await Promise.all([
    prisma.review.findMany({
      where: { productId: product.id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    userId
      ? prisma.order.findFirst({
          where: {
            userId,
            status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
            orderItems: {
              some: {
                productVariant: {
                  productId: product.id,
                },
              },
            },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    userId
      ? prisma.review.findFirst({
          where: {
            productId: product.id,
            userId,
          },
          include: { user: { select: { name: true } } },
        })
      : Promise.resolve(null),
  ]);
  const existingReview = existingReviewRecord
    ? mapReview(existingReviewRecord, product.externalId)
    : null;
  const canReview = Boolean(eligibleOrder && !existingReview);

  return Response.json({
    reviews: reviews.map((review) => mapReview(review, product.externalId)),
    canReview,
    existingReview,
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const [session, product] = await Promise.all([
    auth(),
    getProductIdentityBySlug(slug),
  ]);

  if (!product) {
    return Response.json({ message: "Product not found." }, { status: 404 });
  }

  if (!session?.user?.id) {
    return Response.json({ message: "Não autenticado." }, { status: 401 });
  }

  const eligibleOrder = await prisma.order.findFirst({
    where: {
      userId: session.user.id,
      status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
      orderItems: {
        some: {
          productVariant: {
            productId: product.id,
          },
        },
      },
    },
    select: { id: true },
  });

  if (!eligibleOrder) {
    return Response.json(
      {
        message:
          "Você só pode avaliar um produto que consta em um pedido pago ou concluído.",
      },
      { status: 403 },
    );
  }

  const existingReview = await prisma.review.findFirst({
    where: {
      productId: product.id,
      userId: session.user.id,
    },
    select: { id: true },
  });

  if (existingReview) {
    return Response.json(
      { message: "Você já avaliou este produto." },
      { status: 409 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Avaliação inválida." }, { status: 400 });
  }

  const parsed = reviewInputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ message: "Avaliação inválida." }, { status: 400 });
  }

  const review = await prisma.$transaction(async (tx) => {
    const createdReview = await tx.review.create({
      data: {
        productId: product.id,
        userId: session.user.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      },
      include: { user: { select: { name: true } } },
    });

    const aggregate = await tx.review.aggregate({
      where: { productId: product.id },
      _avg: { rating: true },
      _count: { _all: true },
    });

    await tx.product.update({
      where: { id: product.id },
      data: {
        rating: aggregate._avg.rating ?? 0,
        ratingCount: aggregate._count._all,
      },
    });

    return createdReview;
  });

  return Response.json(mapReview(review, product.externalId), { status: 201 });
}
