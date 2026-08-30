import type { AuthOptions } from "next-auth";

import CredentialsProvider from "next-auth/providers/credentials";
import GithubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { findUserByEmail, upsertOAuthUser } from "./users";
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
      if (
        typeof credentials?.email !== "string" ||
        typeof credentials?.password !== "string"
      ) {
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
        user.password,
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
    async signIn({ user, account }) {
      // O JWT do NextAuth não cria automaticamente uma linha no nosso
      // modelo User. Sincronizamos provedores sociais por e-mail para que a
      // sessão, a conta e os pedidos usem sempre o mesmo id do banco.
      if (account && account.provider !== "credentials") {
        if (!user.email) return false;

        await upsertOAuthUser({
          email: user.email,
          name: user.name ?? "Cliente Lumen",
          image: user.image ?? null,
        });
      }

      return true;
    },
    async jwt({ token, user }) {
      const email = user?.email ?? token.email;

      if (email) {
        const databaseUser = await findUserByEmail(email);

        if (databaseUser) {
          token.sub = databaseUser.id;
          token.name = databaseUser.name;
          token.picture = databaseUser.image;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.name = token.name ?? session.user.name;
        session.user.image = token.picture ?? session.user.image;
      }

      return session;
    },
    // Garante que só redirecionamos para URLs da própria aplicação após o
    // login (ex: voltar para /checkout, que é de onde o usuário veio).
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/") && !url.startsWith("//")) {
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
