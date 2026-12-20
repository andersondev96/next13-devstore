import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getProductIdentityBySlug } from "@/lib/products";
import { revalidateTag, unstable_cache } from "next/cache";
import { z } from "zod";

export const dynamic = "force-dynamic";

const reviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(500),
});

const DEFAULT_REVIEWS_PAGE_SIZE = 5;
const MAX_REVIEWS_PAGE_SIZE = 20;

const getPublicReviewsPage = unstable_cache(
  async (productId: string, page: number, limit: number) =>
    prisma.review.findMany({
      where: { productId },
      select: {
        id: true,
        userId: true,
        rating: true,
        comment: true,
        createdAt: true,
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit + 1,
    }),
  ["public-product-reviews"],
  { revalidate: 60, tags: ["public-product-reviews"] },
);

function parsePaginationValue(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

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
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const searchParams = new URL(request.url).searchParams;
  const page = parsePaginationValue(searchParams.get("page"), 1);
  const limit = Math.min(
    parsePaginationValue(searchParams.get("limit"), DEFAULT_REVIEWS_PAGE_SIZE),
    MAX_REVIEWS_PAGE_SIZE,
  );
  const includeViewer = searchParams.get("viewer") === "1";
  const product = await getProductIdentityBySlug(slug);

  if (!product) {
    return Response.json({ message: "Product not found." }, { status: 404 });
  }

  // A lista pública é cacheável e não precisa ler a sessão. Só consultamos
  // auth/pedidos quando o cliente autenticado pede os dados do próprio perfil.
  const [reviewRecords, session] = await Promise.all([
    getPublicReviewsPage(product.id, page, limit),
    includeViewer ? auth() : Promise.resolve(null),
  ]);

  const userId = session?.user?.id;
  const [eligibleOrder, existingReviewRecord] = userId
    ? await Promise.all([
        prisma.order.findFirst({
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
        }),
        prisma.review.findFirst({
          where: {
            productId: product.id,
            userId,
          },
          include: { user: { select: { name: true } } },
        }),
      ])
    : [null, null];

  const reviews = reviewRecords.slice(0, limit);
  const existingReview = existingReviewRecord
    ? mapReview(existingReviewRecord, product.externalId)
    : null;
  const canReview = Boolean(eligibleOrder && !existingReview);

  return Response.json(
    {
      reviews: reviews.map((review) => mapReview(review, product.externalId)),
      hasMore: reviewRecords.length > limit,
      page,
      canReview,
      existingReview,
    },
    {
      headers: {
        "Cache-Control": includeViewer
          ? "private, no-store"
          : "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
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

  // A nova avaliação precisa aparecer também para as próximas leituras
  // públicas, sem aguardar o TTL do cache.
  revalidateTag("public-product-reviews", "max");

  return Response.json(mapReview(review, product.externalId), { status: 201 });
}
