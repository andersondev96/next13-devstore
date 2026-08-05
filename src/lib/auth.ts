import type { AuthOptions } from "next-auth";

import CredentialsProvider from "next-auth/providers/credentials";
import GithubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { findUserByEmail } from "./users";
import { verifyPassword } from "./password";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const githubClientId = process.env.GITHUB_CLIENT_ID;
const githubClientSecret = process.env.GITHUB_CLIENT_SECRET;

const googleProviderEnabled = Boolean(googleClientId && googleClientSecret);
const githubProviderEnabled = Boolean(githubClientId && githubClientSecret);

export const socialProviders = {
  google: googleProviderEnabled,
  github: githubProviderEnabled,
};

const providers: AuthOptions["providers"] = [
  CredentialsProvider({
    name: "Credentials",
    credentials: {
      email: { label: "E-mail", type: "email" },
      password: { label: "Senha", type: "password" },
    },
    async authorize(credentials) {
      if (!credentials?.email || !credentials?.password) {
        return null;
      }

      const user = await findUserByEmail(credentials.email);
      if (!user) {
        // Não revelamos se foi o e-mail ou a senha que falhou (evita
        // enumeração de contas). A UI mostra sempre "credenciais inválidas".
        return null;
      }

      const isValidPassword = await verifyPassword(
        credentials.password,
        user.passwordHash,
      );
      if (!isValidPassword) {
        return null;
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image ?? null,
      };
    },
  }),
];

if (googleClientId && googleClientSecret) {
  providers.push(
    GoogleProvider({
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    }),
  );
}

if (githubClientId && githubClientSecret) {
  providers.push(
    GithubProvider({
      clientId: githubClientId,
      clientSecret: githubClientSecret,
    }),
  );
}

export const authOptions: AuthOptions = {
  providers,
  callbacks: {
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
      }

      return session;
    },
    // Garante que só redirecionamos para URLs da própria aplicação após o
    // login (ex: voltar para /checkout, que é de onde o usuário veio).
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) {
        return `${baseUrl}${url}`;
      }

      try {
        if (new URL(url).origin === baseUrl) {
          return url;
        }
      } catch {
        // URL inválida: cai no fallback abaixo.
      }

      return baseUrl;
    },
  },
  pages: {
    signIn: "/account",
  },
  secret: process.env.NEXTAUTH_SECRET,
  // trustHost: true,
  session: {
    strategy: "jwt",
  },
  debug: process.env.NODE_ENV === "development",
};
