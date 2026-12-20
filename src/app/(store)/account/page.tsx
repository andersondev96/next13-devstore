import { AuthActions } from '@/features/auth/auth-actions'
import { CredentialsAuthForm } from '@/features/auth/credentials-auth-form'
import { Card } from '@/shared/ui/components/card'
import { SectionTitle } from '@/shared/ui/components/section-title'
import { authOptions, socialProviders } from '@/lib/auth'
import { getAccountOrderSummary } from '@/data/orders'
import { findUserById, toPublicStoredUser } from '@/lib/users'
import { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { getServerSession } from 'next-auth/next'
import Image from 'next/image'
import Link from 'next/link'
import { AccountPageContent } from './account-page-content'

export const metadata: Metadata = {
  title: 'Minha Conta',
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const orderStatusStyles = {
  Processando: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  Confirmada: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
  Cancelada: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
}

interface AccountPageProps {
  // Preenchido automaticamente pelo middleware quando o usuário é
  // redirecionado para cá a partir de uma rota protegida (ex: /checkout).
  searchParams: Promise<{ callbackUrl?: string; error?: string }>
}

function mapAuthError(error?: string) {
  switch (error) {
    case 'OAuthSignin':
    case 'OAuthCallback':
      return 'Falha ao conectar com o provedor de login. Tente novamente.'
    case 'AccessDenied':
      return 'Acesso negado pelo provedor de login.'
    case 'Configuration':
      return 'Configuração de autenticação inválida. Contate o suporte.'
    case 'CredentialsSignin':
      return 'E-mail ou senha inválidos.'
    case 'SessionRequired':
      return 'Você precisa entrar para continuar.'
    default:
      return error ? 'Erro de autenticação. Tente novamente.' : null
  }
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const session = await getServerSession(authOptions)
  const { callbackUrl, error } = await searchParams

  const authErrorMessage = mapAuthError(error)

  // Só aceitamos redirecionar para rotas internas (defesa extra além do
  // `redirect` callback do NextAuth, que já faz essa checagem).
  const safeCallbackUrl =
    callbackUrl && callbackUrl.startsWith('/') && !callbackUrl.startsWith('//')
      ? callbackUrl
      : '/account'

  if (!session?.user) {
    return (
      <div className="mx-auto max-w-lg">
        <Card className="p-6 sm:p-8">
          <SectionTitle
            eyebrow="Acesso"
            title="Entre para acessar sua conta"
            description="Crie uma conta com e-mail e senha ou use Google/GitHub para ver seus dados de perfil e acompanhar o histórico de pedidos da Lumen."
          />

          <CredentialsAuthForm callbackUrl={safeCallbackUrl} className="mt-8" />

          {authErrorMessage && (
            <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
              {authErrorMessage}
            </div>
          )}

          {(socialProviders.google || socialProviders.github) && (
            <div className="mt-8">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                  ou
                </span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              <AuthActions
                className="mt-6"
                callbackUrl={safeCallbackUrl}
                availableProviders={socialProviders}
                hideTitle
                hideEmail
              />
            </div>
          )}
        </Card>
      </div>
    )
  }

  const [{ orders: recentOrders, activeTotal }, accountUser] =
    await Promise.all([
      getAccountOrderSummary(session.user.id),
      findUserById(session.user.id),
    ])

  const publicAccountUser = accountUser
    ? { ...toPublicStoredUser(accountUser), password: '' }
    : null

  return (
    <div className="space-y-8">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            {session.user.image ? (
              <Image
                src={session.user.image}
                className="h-16 w-16 rounded-full object-cover"
                width={64}
                height={64}
                alt={session.user.name ?? 'Avatar da conta'}
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-500/20 text-xl font-semibold text-brand-200">
                {session.user.name?.charAt(0) ?? 'L'}
              </div>
            )}
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-brand-300">
                Minha Conta
              </p>
              <h1 className="mt-2 text-2xl font-semibold text-white">
                {session.user.name ?? 'Cliente Lumen'}
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                {session.user.email}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
              Pedidos
            </p>
            <p className="mt-1 text-2xl font-semibold text-white">
              {activeTotal}
            </p>
          </div>
        </div>
      </Card>

      <section className="space-y-4">
        <AccountPageContent
          initialUser={
            publicAccountUser ?? {
              id: session.user.id,
              name: session.user.name ?? 'Cliente Lumen',
              email: session.user.email ?? '',
              password: '',
              image: session.user.image ?? null,
              createdAt: new Date().toISOString(),
              addresses: [],
              pendingEmail: null,
              emailVerificationPending: false,
              emailVerificationSentAt: null,
            }
          }
        />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionTitle
            eyebrow="Historico"
            title="Pedidos recentes"
            description="Acompanhe status, itens comprados e totais dos pedidos vinculados a sua conta."
          />
          <Link
            href="/orders"
            className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-brand-400/40 hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Ver todos os pedidos
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {recentOrders.length > 0 ? (
          <div className="grid gap-4">
            {recentOrders.map((order) => (
              <Card key={order.id} className="p-6 sm:p-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-semibold text-white">
                      Pedido #{order.id}
                    </h2>
                    <p className="text-sm text-slate-400">
                      Realizado em {dateFormatter.format(new Date(order.date))}
                    </p>
                  </div>
                  <div className="space-y-1.5 text-left sm:text-right">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${orderStatusStyles[order.status]}`}
                    >
                      {order.status}
                    </span>
                    <p className="text-sm text-slate-300">
                      Total: {currencyFormatter.format(order.total)}
                    </p>
                  </div>
                </div>

                <ul className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10 bg-slate-950/40">
                  {order.items.map((item) => (
                    <li
                      key={`${order.id}-${item.name}-${item.size ?? ''}`}
                      className="px-5 py-4"
                    >
                      <Link
                        href={item.slug ? `/product/${item.slug}` : '/'}
                        className="group flex items-start justify-between gap-4 rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-400"
                      >
                        <div className="flex items-start gap-4">
                          {item.image ? (
                            <Image
                              src={item.image}
                              width={64}
                              height={64}
                              className="h-16 w-16 rounded-lg object-cover"
                              alt={item.name}
                            />
                          ) : (
                            <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-slate-800">
                              <svg
                                className="h-5 w-5 text-slate-600"
                                fill="none"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                              >
                                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                              </svg>
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-slate-100 transition-colors group-hover:text-brand-200">
                              {item.name}
                            </p>
                            <p className="mt-1 text-sm text-slate-400">
                              Quantidade: {item.quantity}
                              {item.size ? ` · Tamanho: ${item.size}` : ''}
                            </p>
                          </div>
                        </div>
                        <p className="text-right font-semibold text-white">
                          {currencyFormatter.format(item.price * item.quantity)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-6">
            <p className="text-sm text-slate-300">
              Você ainda não possui pedidos vinculados a esta conta.
            </p>
          </Card>
        )}
      </section>
    </div>
  )
}
