import bcrypt from "bcryptjs";

// Custo do hash. 12 é um bom equilíbrio segurança/latência para bcrypt em 2026.
const SALT_ROUNDS = 12;

/**
 * Gera o hash seguro de uma senha em texto puro.
 * NUNCA armazene `password` diretamente — apenas o retorno desta função.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compara uma senha em texto puro com um hash previamente armazenado.
 */
export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}
