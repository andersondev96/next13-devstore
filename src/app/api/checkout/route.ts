import { NextResponse } from "next/server";
import { placeOrderAction } from "@/app/api/checkout/actions";

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "O conteúdo do checkout é inválido." },
      { status: 400 },
    );
  }

  const result = await placeOrderAction(input);
  return NextResponse.json(result, { status: result.success ? 200 : 400 });
}
