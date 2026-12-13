import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

const searchParamsSchema = z.object({
  q: z.string().optional(),
  categoria: z.string().optional(),
  preco_min: z.coerce.number().optional(),
  preco_max: z.coerce.number().optional(),
  rating_min: z.coerce.number().optional(),
  sort: z.string().optional(),
  page: z.coerce.number().min(1).optional().default(1),
  limit: z.coerce.number().min(1).max(50).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const {
      q,
      categoria,
      preco_min,
      preco_max,
      rating_min,
      sort,
      page,
      limit,
    } = searchParamsSchema.parse(Object.fromEntries(searchParams));

    return NextResponse.json(
      await listProducts({
        q,
        categoria,
        preco_min,
        preco_max,
        rating_min,
        sort,
        page,
        limit: limit ?? 9,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(error.flatten(), { status: 400 });
    }

    console.error("GET /api/products failed", error);

    const details =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? error.message
        : undefined;

    return NextResponse.json(
      {
        message: "Não foi possível carregar os produtos.",
        ...(details ? { details } : {}),
      },
      { status: 500 },
    );
  }
}
