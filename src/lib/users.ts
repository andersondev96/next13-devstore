import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import fs from "node:fs/promises";
import path from "node:path";
import type { Prisma, User, Address } from "../../generated/prisma/client";

export type StoredAddress = {
  id: string;
  userId?: string;
  label: string;
  recipientName: string;
  receiptName?: string;
  street: string;
  neighborhood?: string | null;
  number: string;
  complement: string | null;
  zipCode: string;
  city: string;
  state: string;
  country?: string;
  isDefault: boolean;
  createdAt?: Date | string;
};

export type StoredUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  image: string | null;
  pendingEmail: string | null;
  emailVerificationPending: boolean;
  emailVerificationSentAt: string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
  addresses: StoredAddress[];
};

export type PublicStoredUser = Omit<StoredUser, "password">;

export function toPublicStoredUser(user: StoredUser): PublicStoredUser {
  const { password: _password, ...publicUser } = user;
  return publicUser;
}

export const MAX_ADDRESSES = 3;

export class AddressLimitExceededError extends Error {
  constructor() {
    super("ADDRESS_LIMIT_EXCEEDED");
    this.name = "AddressLimitExceededError";
  }
}

export class LastAddressRemovalError extends Error {
  constructor() {
    super("LAST_ADDRESS_REMOVAL_NOT_ALLOWED");
    this.name = "LastAddressRemovalError";
  }
}

export class AddressOwnershipError extends Error {
  constructor() {
    super("ADDRESS_DOES_NOT_BELONG_TO_USER");
    this.name = "AddressOwnershipError";
  }
}

export class EmailAlreadyRegisteredError extends Error {
  constructor() {
    super("EMAIL_ALREADY_EXISTS");
    this.name = "EmailAlreadyRegisteredError";
  }
}

function mapPrismaUserToStoredUser(
  userWithAddress: (User & { address: Address[] }) | null,
): StoredUser | null {
  if (!userWithAddress) {
    return null;
  }
  const { address, stripeCustomerId: _stripeCustomerId, ...user } = userWithAddress;
  return {
    ...user,
    // map `receiptName` from DB to `recipientName` used in UI/tests
    addresses: [...address]
      .sort((a, b) => {
        if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
        return a.createdAt.getTime() - b.createdAt.getTime();
      })
      .map((a) => ({
        ...a,
        recipientName: (a as any).receiptName ?? "",
      })),
  } as unknown as StoredUser;
}

const IS_TEST = process.env.NODE_ENV === "test";
const usersFilePath = path.join(process.cwd(), "src", "data", "users.json");

async function readUsersFromFile(): Promise<StoredUser[]> {
  const content = await fs.readFile(usersFilePath, "utf-8");
  return JSON.parse(content) as StoredUser[];
}

async function writeUsersToFile(users: StoredUser[]) {
  await fs.writeFile(usersFilePath, JSON.stringify(users, null, 2), "utf-8");
}

// Garante que só existe um endereço padrão e que todo endereço tem id.
function normalizeAddressesInput(addresses: StoredAddress[]): StoredAddress[] {
  const usedIds = new Set<string>();
  const withIds = addresses.map((address) => {
    const requestedId = address.id?.trim();
    const id = requestedId && !usedIds.has(requestedId) ? requestedId : randomUUID();

    usedIds.add(id);
    return { ...address, id };
  });

  const currentDefaultIndex = withIds.findIndex((a) => a.isDefault);
  const defaultIndex =
    currentDefaultIndex >= 0
      ? currentDefaultIndex
      : withIds.length > 0
        ? 0
        : -1;

  return withIds.map((address, index) => ({
    ...address,
    isDefault: index === defaultIndex,
  }));
}

// Substitui todos os endereços do usuário pelo conjunto informado:
// remove os que saíram da lista e atualiza/cria os que ficaram/entraram.
async function replaceAddresses(
  tx: Prisma.TransactionClient,
  userId: string,
  addresses: StoredAddress[],
) {
  const incomingIds = addresses.map((a) => a.id);

  await tx.address.deleteMany({
    where: {
      userId,
      id: { notIn: incomingIds.length > 0 ? incomingIds : ["__none__"] },
    },
  });

  // Limpa o padrão antes de aplicar o novo conjunto para que a troca de
  // endereço padrão também funcione quando há uma constraint única no banco.
  await tx.address.updateMany({
    where: { userId },
    data: { isDefault: false },
  });

  for (const address of addresses) {
    const { id, recipientName, receiptName, ...data } = address as any;
    const { neighborhood, ...prismaData } = {
      ...data,
      receiptName: receiptName ?? recipientName ?? "",
      complement: data.complement ?? null,
      country: (data.country as string) ?? "BR",
    };

    // O id de um endereço vem do cliente. Só atualizamos por id depois de
    // confirmar que ele pertence ao usuário autenticado; caso contrário,
    // um usuário poderia sobrescrever o endereço de outra conta.
    const existingAddress = await tx.address.findUnique({ where: { id } });

    if (existingAddress && existingAddress.userId !== userId) {
      throw new AddressOwnershipError();
    }

    if (existingAddress) {
      await tx.address.update({ where: { id }, data: prismaData });
    } else {
      await tx.address.create({ data: { id, ...prismaData, userId } });
    }

    await tx.$executeRaw`
      UPDATE "Address"
      SET "neighborhood" = ${neighborhood || null}
      WHERE "id" = ${id} AND "userId" = ${userId}
    `;
  }
}

export async function findUserByEmail(
  email: string,
): Promise<StoredUser | null> {
  const normalized = email.trim().toLowerCase();
  if (IS_TEST) {
    const users = await readUsersFromFile();
    const u =
      users.find((x) => x.email?.trim().toLowerCase() === normalized) ?? null;
    return u;
  }

  const user = await prisma.user.findUnique({
    where: { email: normalized },
    include: { address: true },
  });

  return mapPrismaUserToStoredUser(user);
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  if (IS_TEST) {
    const users = await readUsersFromFile();
    return users.find((x) => x.id === id) ?? null;
  }

  const user = await prisma.user.findUnique({
    where: { id },
    include: { address: true },
  });

  return mapPrismaUserToStoredUser(user);
}

interface CreateUserInput {
  name: string;
  email: string;
  password: string;
}

export async function createUser(input: CreateUserInput): Promise<StoredUser> {
  const email = input.email.trim().toLowerCase();

  try {
    if (IS_TEST) {
      const users = await readUsersFromFile();
      if (users.find((u) => u.email?.trim().toLowerCase() === email)) {
        const err: any = new Error();
        err.code = "P2002";
        throw err;
      }

      const now = new Date();
      const newUser: StoredUser = {
        id: randomUUID(),
        name: input.name.trim(),
        email,
        password: input.password,
        image: null as any,
        createdAt: now,
        updatedAt: now,
        addresses: [],
        pendingEmail: null,
        emailVerificationPending: false,
        emailVerificationSentAt: null,
      } as StoredUser;

      users.push(newUser);
      await writeUsersToFile(users);
      return newUser;
    }

    const user = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email,
        password: input.password,
      },
      include: { address: true },
    });

    return mapPrismaUserToStoredUser(user)!;
  } catch (error) {
    // P2002 = violação de unique constraint (email já existe).
    // Mais seguro que checar antes: evita race condition entre
    // duas requisições de cadastro simultâneas com o mesmo email.
    if (
      error instanceof Error &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      throw new EmailAlreadyRegisteredError();
    }
    throw error;
  }
}

interface OAuthUserInput {
  email: string;
  name: string;
  image?: string | null;
}

/** Cria ou atualiza o perfil local usado por um login social. */
export async function upsertOAuthUser(
  input: OAuthUserInput,
): Promise<StoredUser> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim() || "Cliente Lumen";

  if (IS_TEST) {
    const users = await readUsersFromFile();
    const existing = users.find(
      (user) => user.email?.trim().toLowerCase() === email,
    );

    if (existing) {
      existing.name = name;
      existing.image = input.image ?? existing.image ?? null;
      existing.updatedAt = new Date();
      await writeUsersToFile(users);
      return existing;
    }

    const now = new Date();
    const newUser: StoredUser = {
      id: randomUUID(),
      name,
      email,
      // Usuários sociais não possuem senha local. O login por credenciais
      // continua recusando esse valor porque bcrypt não valida string vazia.
      password: "",
      image: input.image ?? null,
      createdAt: now,
      updatedAt: now,
      addresses: [],
      pendingEmail: null,
      emailVerificationPending: false,
      emailVerificationSentAt: null,
    };

    users.push(newUser);
    await writeUsersToFile(users);
    return newUser;
  }

  const user = await prisma.user.upsert({
    where: { email },
    create: {
      name,
      email,
      password: "",
      image: input.image ?? null,
    },
    update: {
      name,
      image: input.image ?? null,
    },
    include: { address: true },
  });

  return mapPrismaUserToStoredUser(user)!;
}

interface UpdateUserAccountInput {
  name: string;
  email: string;
  addresses: StoredAddress[];
}

export async function updateUserAccount(
  userId: string,
  input: UpdateUserAccountInput,
): Promise<StoredUser> {
  if (input.addresses.length > MAX_ADDRESSES) {
    throw new AddressLimitExceededError();
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedAddresses = normalizeAddressesInput(input.addresses);
  if (IS_TEST) {
    const users = await readUsersFromFile();

    let user = users.find((u) => u.id === userId) ?? null;

    if (user) {
      if (user.addresses.length === 1 && input.addresses.length === 0) {
        throw new LastAddressRemovalError();
      }

      const isEmailChanged = normalizedEmail !== user.email;

      user = {
        ...user,
        name: input.name.trim(),
        pendingEmail: isEmailChanged ? normalizedEmail : user.pendingEmail,
        emailVerificationPending: isEmailChanged
          ? true
          : user.emailVerificationPending,
        emailVerificationSentAt: isEmailChanged
          ? new Date().toISOString()
          : user.emailVerificationSentAt,
      } as StoredUser;
    } else {
      const existingByEmail = users.find(
        (u) => u.email?.trim().toLowerCase() === normalizedEmail,
      );

      if (existingByEmail) {
        if (
          existingByEmail.addresses.length === 1 &&
          input.addresses.length === 0
        ) {
          throw new LastAddressRemovalError();
        }

        user = {
          ...existingByEmail,
          name: input.name.trim(),
        } as StoredUser;
      } else {
        const now = new Date();
        user = {
          id: userId,
          name: input.name.trim(),
          email: normalizedEmail,
          password: "",
          image: null as any,
          createdAt: now,
          updatedAt: now,
          addresses: [],
          pendingEmail: null,
          emailVerificationPending: false,
          emailVerificationSentAt: null,
        } as StoredUser;
        users.push(user);
      }
    }

    // replace addresses
    const updatedAddresses = normalizedAddresses;
    user.addresses = updatedAddresses;

    // persist
    const idx = users.findIndex((u) => u.id === user!.id);
    if (idx >= 0) users[idx] = user!;
    await writeUsersToFile(users);

    return user!;
  }

  return prisma.$transaction(async (tx) => {
    let user = await tx.user.findUnique({
      where: { id: userId },
      include: { address: true },
    });

    if (user) {
      if (user.address.length === 1 && input.addresses.length === 0) {
        throw new LastAddressRemovalError();
      }

      const isEmailChanged = normalizedEmail !== user.email;

      user = await tx.user.update({
        where: { id: user.id },
        data: {
          name: input.name.trim(),
          pendingEmail: isEmailChanged ? normalizedEmail : user.pendingEmail,
          emailVerificationPending: isEmailChanged
            ? true
            : user.emailVerificationPending,
          emailVerificationSentAt: isEmailChanged
            ? new Date().toISOString()
            : user.emailVerificationSentAt,
        },
        include: { address: true },
      });
    } else {
      // Sessão com id que ainda não existe como linha no banco
      // (ex: fluxo OAuth cujo perfil é preenchido no primeiro acesso).
      const existingByEmail = await tx.user.findUnique({
        where: { email: normalizedEmail },
        include: { address: true },
      });

      if (existingByEmail) {
        if (
          existingByEmail.address.length === 1 &&
          input.addresses.length === 0
        ) {
          throw new LastAddressRemovalError();
        }

        user = await tx.user.update({
          where: { id: existingByEmail.id },
          data: { name: input.name.trim() },
          include: { address: true },
        });
      } else {
        user = await tx.user.create({
          data: {
            id: userId,
            name: input.name.trim(),
            email: normalizedEmail,
            password: "",
          },
          include: { address: true },
        });
      }
    }

    await replaceAddresses(tx, user.id, normalizedAddresses);

    const updatedUser = await tx.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { address: true },
    });

    return mapPrismaUserToStoredUser(updatedUser)!;
  });
}

export async function resendAccountVerification(
  userId: string,
): Promise<StoredUser> {
  if (IS_TEST) {
    const users = await readUsersFromFile();
    const user = users.find((u) => u.id === userId);
    if (!user) throw new Error("USER_NOT_FOUND");

    user.emailVerificationPending = Boolean(user.pendingEmail);
    user.emailVerificationSentAt = new Date().toISOString();
    await writeUsersToFile(users);
    return user;
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      emailVerificationPending: Boolean(user.pendingEmail),
      emailVerificationSentAt: new Date().toISOString(),
    },
    include: { address: true },
  });

  return mapPrismaUserToStoredUser(updatedUser)!;
}
