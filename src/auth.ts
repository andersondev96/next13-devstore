import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";

/** Retorna a sessão real do NextAuth, usando o JWT emitido pelo login. */
export function auth() {
  return getServerSession(authOptions);
}
