import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Store de usuários "cadastro por e-mail/senha".
 *
 * Este projeto usa `src/data/data.json` (importado estaticamente) como mock
 * de produtos/pedidos, o que funciona para dados de leitura. Cadastro de
 * usuário precisa de ESCRITA, então usamos um arquivo separado
 * (`src/data/users.json`) lido/gravado via `fs` em tempo de execução.
 *
 * IMPORTANTE: isso é um mock adequado para desenvolvimento local. Em um
 * ambiente serverless (ex: Vercel) o filesystem é read-only/efêmero, então
 * para produção isso deve ser substituído por um banco de verdade
 * (ex: Prisma + Postgres), mantendo a mesma interface exportada aqui.
 */

export interface StoredAddress {
  id: string;
  label: string;
  recipientName: string;
  street: string;
  number: string;
  complement: string;
  zipCode: string;
  city: string;
  state: string;
  isDefault: boolean;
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

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  image: string | null;
  createdAt: string;
  addresses: StoredAddress[];
  pendingEmail: string | null;
  emailVerificationPending: boolean;
  emailVerificationSentAt: string | null;
}

const usersFilePath = path.join(process.cwd(), "src", "data", "users.json");

function normalizeAddresses(addresses: StoredAddress[] | undefined): StoredAddress[] {
  const currentAddresses = addresses ?? [];
  const currentDefaultIndex = currentAddresses.findIndex((address) => address.isDefault);
  const defaultIndex = currentDefaultIndex >= 0 ? currentDefaultIndex : currentAddresses.length > 0 ? 0 : -1;

  return currentAddresses.map((address, index) => ({
    ...address,
    isDefault: index === defaultIndex,
  }));
}

async function readUsers(): Promise<StoredUser[]> {
  try {
    const raw = await fs.readFile(usersFilePath, "utf-8");
    const users = JSON.parse(raw) as StoredUser[];
    return users.map((user) => ({
      ...user,
      addresses: normalizeAddresses(user.addresses),
    }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeUsers(users: StoredUser[]): Promise<void> {
  await fs.writeFile(usersFilePath, JSON.stringify(users, null, 2), "utf-8");
}

export async function findUserByEmail(
  email: string,
): Promise<StoredUser | null> {
  const users = await readUsers();
  const normalized = email.trim().toLowerCase();
  return users.find((user) => user.email === normalized) ?? null;
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  const users = await readUsers();
  return users.find((user) => user.id === id) ?? null;
}

export class EmailAlreadyRegisteredError extends Error {
  constructor() {
    super("EMAIL_ALREADY_EXISTS");
    this.name = "EmailAlreadyRegisteredError";
  }
}

interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
}

export async function createUser(input: CreateUserInput): Promise<StoredUser> {
  const users = await readUsers();
  const email = input.email.trim().toLowerCase();

  if (users.some((user) => user.email === email)) {
    throw new EmailAlreadyRegisteredError();
  }

  const newUser: StoredUser = {
    id: randomUUID(),
    name: input.name.trim(),
    email,
    passwordHash: input.passwordHash,
    image: null,
    createdAt: new Date().toISOString(),
    addresses: [],
    pendingEmail: null,
    emailVerificationPending: false,
    emailVerificationSentAt: null,
  };

  await writeUsers([...users, newUser]);

  return newUser;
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

  const users = await readUsers();
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedAddresses = normalizeAddresses(input.addresses);

  const userIndex = users.findIndex((user) => user.id === userId);

  if (userIndex >= 0 && users[userIndex].addresses.length === 1 && input.addresses.length === 0) {
    throw new LastAddressRemovalError();
  }

  if (userIndex === -1) {
    const existingUserByEmail = users.find(
      (user) => user.email === normalizedEmail,
    );

    if (existingUserByEmail) {
      if (existingUserByEmail.addresses.length === 1 && input.addresses.length === 0) {
        throw new LastAddressRemovalError();
      }

      const updatedExistingUser: StoredUser = {
        ...existingUserByEmail,
        id: userId,
        name: input.name.trim(),
        email: normalizedEmail,
        addresses: normalizedAddresses,
      };

      const existingUserPosition = users.findIndex(
        (user) => user.id === existingUserByEmail.id,
      );
      users[existingUserPosition] = updatedExistingUser;
      await writeUsers(users);
      return updatedExistingUser;
    }

    const createdUser: StoredUser = {
      id: userId,
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash: "",
      image: null,
      createdAt: new Date().toISOString(),
      addresses: normalizedAddresses,
      pendingEmail: null,
      emailVerificationPending: false,
      emailVerificationSentAt: null,
    };

    users.push(createdUser);
    await writeUsers(users);
    return createdUser;
  }

  const currentUser = users[userIndex];
  const isEmailChanged = normalizedEmail !== currentUser.email;

  const updatedUser: StoredUser = {
    ...currentUser,
    name: input.name.trim(),
    email: currentUser.email,
    pendingEmail: isEmailChanged ? normalizedEmail : currentUser.pendingEmail,
    emailVerificationPending: isEmailChanged,
    emailVerificationSentAt: isEmailChanged
      ? new Date().toISOString()
      : currentUser.emailVerificationSentAt,
    addresses: normalizedAddresses,
  };

  users[userIndex] = updatedUser;
  await writeUsers(users);

  return updatedUser;
}

export async function resendAccountVerification(
  userId: string,
): Promise<StoredUser> {
  const users = await readUsers();
  const userIndex = users.findIndex((user) => user.id === userId);

  if (userIndex === -1) {
    throw new Error("USER_NOT_FOUND");
  }

  const currentUser = users[userIndex];
  const updatedUser: StoredUser = {
    ...currentUser,
    emailVerificationPending: Boolean(currentUser.pendingEmail),
    emailVerificationSentAt: new Date().toISOString(),
  };

  users[userIndex] = updatedUser;
  await writeUsers(users);

  return updatedUser;
}
