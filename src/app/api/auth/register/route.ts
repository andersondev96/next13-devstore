import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registerSchema } from "@/lib/validations/auth";
import {
  createUser,
  EmailAlreadyRegisteredError,
  findUserByEmail,
} from "@/lib/users";
import { hashPassword } from "@/lib/password";

export async function POST(request: Request | NextRequest) {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Envie um JSON válido para criar a conta." },
        { status: 400 },
      );
    }

    const { name, email, password: rawPassword } = registerSchema.parse(body);

    // Checagem antecipada evita hashear a senha à toa quando o e-mail já existe.
    // createUser também revalida isso (proteção contra corrida entre duas requisições).
    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return NextResponse.json(
        {
          message:
            "Este e-mail já está cadastrado. Faça login ou use outro e-mail.",
        },
        { status: 409 },
      );
    }

    const hashedPassword = await hashPassword(rawPassword);
    const user = await createUser({ name, email, password: hashedPassword });

    return NextResponse.json(
      { id: user.id, name: user.name, email: user.email },
      { status: 201 },
    );
  } catch (error) {
    console.error("register route error:", error);
    if (error instanceof z.ZodError) {
      const firstIssue = error.issues[0];

      return NextResponse.json(
        {
          message: firstIssue?.message ?? "Dados inválidos.",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    if (error instanceof EmailAlreadyRegisteredError) {
      return NextResponse.json(
        {
          message:
            "Este e-mail já está cadastrado. Faça login ou use outro e-mail.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { message: "Erro interno ao criar a conta. Tente novamente." },
      { status: 500 },
    );
  }
}
