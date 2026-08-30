import { z } from "zod";
import { getProductBySlug } from "@/lib/products";

export const dynamic = "force-dynamic";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  z.string().parse(slug);
  const product = await getProductBySlug(slug);

  if (!product) {
    return Response.json({ message: "Product not found." }, { status: 404 });
  }

  return Response.json(product);
}
