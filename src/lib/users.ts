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

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  image: string | null;
  createdAt: string;
}

const usersFilePath = path.join(process.cwd(), "src", "data", "users.json");

async function readUsers(): Promise<StoredUser[]> {
  try {
    const raw = await fs.readFile(usersFilePath, "utf-8");
    return JSON.parse(raw) as StoredUser[];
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
  };

  await writeUsers([...users, newUser]);

  return newUser;
}
