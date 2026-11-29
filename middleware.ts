export { default } from "next-auth/middleware";

// O middleware padrão do next-auth já redireciona usuários não autenticados
// para `pages.signIn` (definido em `src/lib/auth.ts` como "/account"),
// anexando `?callbackUrl=<rota original>` automaticamente. É esse parâmetro
// que a página de login usa para voltar o usuário para onde ele estava
// (ex: /checkout) depois do login.
//
// Adicione aqui outras rotas que exigem usuário autenticado.
export const config = {
  matcher: ["/checkout/:path*", "/orders/:path*"],
};
