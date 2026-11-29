"use server";

import { z } from "zod";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import {
  type StoredUser,
  type PublicStoredUser,
  type StoredAddress,
  MAX_ADDRESSES,
  AddressOwnershipError,
  EmailAlreadyRegisteredError,
  LastAddressRemovalError,
  findUserByEmail,
  toPublicStoredUser,
  updateUserAccount,
  resendAccountVerification,
} from "@/lib/users";

const addressSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Dê um nome para o endereço."),
  recipientName: z.string().trim().min(1, "Informe o nome do destinatário."),
  street: z.string().trim().min(1, "Informe a rua."),
  neighborhood: z.string().trim().optional(),
  number: z.string().trim().min(1, "Informe o número."),
  complement: z.string().trim().optional(),
  zipCode: z
    .string()
    .trim()
    .regex(/^\d{5}-?\d{3}$/, "Informe um CEP válido no formato 00000-000."),
  city: z.string().trim().min(1, "Informe a cidade."),
  state: z.string().trim().min(1, "Informe o estado."),
  isDefault: z.boolean().optional().default(false),
});

const accountUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Informe seu nome completo."),
  email: z.string().trim().email("Informe um e-mail válido."),
  addresses: z
    .array(addressSchema)
    .max(MAX_ADDRESSES, `Você pode cadastrar no máximo ${MAX_ADDRESSES} endereços.`)
    .default([]),
});

export type AccountUpdateInput = z.infer<typeof accountUpdateSchema>;

export interface AccountActionResult {
  success: boolean;
  message: string;
  errors?: Record<string, string>;
  pendingEmail?: string | null;
  emailVerificationPending?: boolean;
  emailVerificationSentAt?: string | null;
  user?: PublicStoredUser;
}

function toErrorMap(error: z.ZodError) {
  return error.issues.reduce<Record<string, string>>((acc, issue) => {
    const path = issue.path[0];

    if (typeof path === "string") {
      acc[path] = issue.message;
    }

    return acc;
  }, {});
}

export async function updateAccountAction(
  input: AccountUpdateInput,
): Promise<AccountActionResult> {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return {
      success: false,
      message: "Você precisa entrar para atualizar sua conta.",
    };
  }

  const parsed = accountUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: "Revise os campos obrigatórios antes de continuar.",
      errors: toErrorMap(parsed.error),
    };
  }

  let user: StoredUser;

  try {
    const userWithEmail = await findUserByEmail(parsed.data.email);

    if (userWithEmail && userWithEmail.id !== session.user.id) {
      throw new EmailAlreadyRegisteredError();
    }

    user = await updateUserAccount(session.user.id, {
      name: parsed.data.name,
      email: parsed.data.email,
      addresses: parsed.data.addresses.map((address) => ({
        id: address.id ?? crypto.randomUUID(),
        label: address.label,
        recipientName: address.recipientName,
        street: address.street,
        neighborhood: address.neighborhood ?? "",
        number: address.number,
        complement: address.complement ?? "",
        zipCode: address.zipCode,
        city: address.city,
        state: address.state,
        isDefault: address.isDefault,
      })) satisfies StoredAddress[],
    });
  } catch (error) {
    if (error instanceof LastAddressRemovalError) {
      return {
        success: false,
        message: "Mantenha pelo menos um endereço cadastrado.",
        errors: { addresses: "Mantenha pelo menos um endereço cadastrado." },
      };
    }

    if (error instanceof EmailAlreadyRegisteredError) {
      return {
        success: false,
        message: "Este e-mail já está vinculado a outra conta.",
        errors: { email: "Este e-mail já está vinculado a outra conta." },
      };
    }

    if (error instanceof AddressOwnershipError) {
      return {
        success: false,
        message: "Um dos endereços selecionados não pertence a esta conta.",
        errors: { addresses: "Atualize a página e tente novamente." },
      };
    }

    throw error;
  }

  return {
    success: true,
    message: user.emailVerificationPending
      ? "Dados salvos. Enviamos um e-mail de confirmação para o novo endereço."
      : "Dados da conta atualizados com sucesso.",
    pendingEmail: user.pendingEmail,
    emailVerificationPending: user.emailVerificationPending,
    emailVerificationSentAt: user.emailVerificationSentAt,
    user: toPublicStoredUser(user),
  };
}

export async function resendVerificationAction(
  userId?: string,
): Promise<AccountActionResult> {
  const session = await getServerSession(authOptions);

  if (userId && userId !== session?.user?.id) {
    return {
      success: false,
      message: "Você não pode reenviar a verificação de outra conta.",
    };
  }

  const resolvedUserId = session?.user?.id;

  if (!resolvedUserId) {
    return {
      success: false,
      message: "Você precisa entrar para reenviar o e-mail de confirmação.",
    };
  }

  let user: StoredUser;

  try {
    user = await resendAccountVerification(resolvedUserId);
  } catch (error) {
    if (error instanceof Error && error.message === "USER_NOT_FOUND") {
      return {
        success: false,
        message: "Conta não encontrada. Entre novamente.",
      };
    }

    throw error;
  }

  return {
    success: true,
    message: `Verificação reenviada para ${user.pendingEmail ?? user.email}.`,
    pendingEmail: user.pendingEmail,
    emailVerificationPending: user.emailVerificationPending,
    emailVerificationSentAt: user.emailVerificationSentAt,
    user: toPublicStoredUser(user),
  };
}
