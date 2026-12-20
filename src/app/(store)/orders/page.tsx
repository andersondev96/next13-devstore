import { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  CreditCard,
  MapPin,
  PackageCheck,
  ShoppingBag,
} from 'lucide-react'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { getOrdersPage, type OrderItem } from '@/data/orders'
import { Card } from '@/shared/ui/components/card'
import { SectionTitle } from '@/shared/ui/components/section-title'

export const metadata: Metadata = {
  title: 'Meus Pedidos',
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

const statusStyles = {
  Processando: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  Confirmada: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
  Cancelada: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
}

function formatItemCount(items: OrderItem[]) {
  const count = items.reduce((total, item) => total + item.quantity, 0)
  return `${count} ${count === 1 ? 'item' : 'itens'}`
}

interface OrdersPageProps {
  searchParams: Promise<{ page?: string }>
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const session = await getServerSession(authOptions)
  const { page: requestedPage } = await searchParams
  const parsedPage = Number.parseInt(requestedPage ?? '1', 10)
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1
  const orderPage = session?.user?.id
    ? await getOrdersPage(session.user.id, { page, pageSize: 10 })
    : {
        orders: [],
        total: 0,
        activeTotal: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      }
  const { orders, activeTotal, totalPages } = orderPage

  return (
    <div className="space-y-8">
      <Link
        href="/account"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Minha conta
      </Link>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <SectionTitle
          eyebrow="Histórico de compras"
          title="Meus Pedidos"
          description="Acompanhe seus pedidos e consulte os detalhes de cada compra."
          as="h1"
        />
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-slate-950/40 px-4 py-2 text-sm text-slate-300">
          <PackageCheck className="h-4 w-4 text-brand-300" aria-hidden="true" />
          {activeTotal} pedidos
        </div>
      </div>

      {orders.length === 0 ? (
        <Card className="flex min-h-52 flex-col items-center justify-center p-8 text-center">
          <ShoppingBag
            className="h-10 w-10 text-slate-600"
            aria-hidden="true"
          />
          <h2 className="mt-4 text-lg font-semibold text-white">
            Você ainda não fez nenhum pedido
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Os pedidos vinculados à sua conta aparecerão aqui para
            acompanhamento.
          </p>
          <Link
            href="/"
            className="mt-5 rounded-full bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Explorar produtos
          </Link>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <details
              key={order.id}
              className="group rounded-[28px] border border-white/10 bg-slate-900/70 shadow-[0_20px_60px_rgba(2,6,23,0.35)] backdrop-blur"
            >
              <summary className="cursor-pointer list-none rounded-[28px] p-5 outline-none transition hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-brand-400 sm:p-6 [&::-webkit-details-marker]:hidden">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <h2 className="text-lg font-semibold text-white">
                        Pedido #{order.id}
                      </h2>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[order.status]}`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-400">
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays className="h-4 w-4" aria-hidden="true" />
                        {dateFormatter.format(new Date(order.date))}
                      </span>
                      <span>{formatItemCount(order.items)}</span>
                    </div>
                    <p className="text-sm text-slate-300">
                      {order.items.map((item) => item.name).join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-5 sm:justify-end">
                    <div className="sm:text-right">
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Total
                      </p>
                      <p className="mt-1 text-lg font-semibold text-white">
                        {currencyFormatter.format(order.total)}
                      </p>
                    </div>
                    <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                  </div>
                </div>
              </summary>

              <div className="border-t border-white/10 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
                <h3 className="mb-3 text-sm font-semibold text-white">
                  Itens do pedido
                </h3>
                <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-slate-950/40">
                  {order.items.map((item) => (
                    <li
                      key={`${order.id}-${item.name}-${item.size ?? ''}`}
                      className="p-4"
                    >
                      {item.slug ? (
                        <div className="space-y-3">
                          <Link
                            href={`/product/${item.slug}`}
                            className="group flex items-center justify-between gap-4 rounded-xl"
                          >
                            <div className="flex min-w-0 items-center gap-4">
                              <Image
                                src={item.image}
                                width={64}
                                height={64}
                                className="h-16 w-16 shrink-0 rounded-xl bg-slate-900 object-cover"
                                alt={item.name}
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-slate-100 group-hover:text-brand-200">
                                  {item.name}
                                </p>
                                <p className="mt-1 text-sm text-slate-400">
                                  Quantidade: {item.quantity}
                                  {item.size ? ` · Tamanho: ${item.size}` : ''}
                                </p>
                              </div>
                            </div>
                            <p className="shrink-0 text-right font-semibold text-white">
                              {currencyFormatter.format(
                                item.price * item.quantity,
                              )}
                            </p>
                          </Link>
                          {order.reviewEligible && !item.hasReview && (
                            <div className="flex flex-wrap items-center justify-between gap-3 sm:ml-20">
                              <p className="text-sm text-slate-400">
                                Gostou do produto? Conte sua experiência para
                                outros clientes.
                              </p>
                              <Link
                                href={`/product/${item.slug}#reviews`}
                                className="text-sm font-semibold text-brand-300 transition hover:text-brand-200"
                              >
                                Avaliar produto
                              </Link>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-4">
                          <p className="font-medium text-slate-100">
                            {item.name}
                          </p>
                          <p className="font-semibold text-white">
                            {currencyFormatter.format(
                              item.price * item.quantity,
                            )}
                          </p>
                        </div>
                      )}
                    </li>
                  ))}
                  {order.discount > 0 && (
                    <li className="flex justify-between px-4 py-3 text-sm text-emerald-400">
                      <span>Desconto</span>
                      <span>-{currencyFormatter.format(order.discount)}</span>
                    </li>
                  )}
                  <li className="flex justify-between px-4 py-3 text-sm">
                    <span className="text-slate-400">Frete</span>
                    <span className="text-slate-300">
                      {order.shipping === 0
                        ? 'Grátis'
                        : currencyFormatter.format(order.shipping)}
                    </span>
                  </li>
                  <li className="flex justify-between px-4 py-3 text-sm">
                    <span className="text-slate-400">Total do pedido</span>
                    <span className="font-semibold text-white">
                      {currencyFormatter.format(order.total)}
                    </span>
                  </li>
                </ul>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Card className="p-4 shadow-none">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <MapPin className="h-4 w-4 text-brand-300" />
                      Endereço de entrega
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      {order.address}
                    </p>
                  </Card>
                  <Card className="p-4 shadow-none">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <CreditCard className="h-4 w-4 text-brand-300" />
                      Forma de pagamento
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      {order.payment}
                    </p>
                  </Card>
                </div>
              </div>
            </details>
          ))}

          {totalPages > 1 && (
            <nav
              className="flex items-center justify-between gap-4 pt-2"
              aria-label="Paginação de pedidos"
            >
              {page > 1 ? (
                <Link
                  href={`/orders?page=${page - 1}`}
                  className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-brand-400/40 hover:bg-white/5 hover:text-white"
                >
                  Pedidos anteriores
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-slate-500">
                Página {page} de {totalPages}
              </span>
              {page < totalPages ? (
                <Link
                  href={`/orders?page=${page + 1}`}
                  className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-brand-400/40 hover:bg-white/5 hover:text-white"
                >
                  Pedidos seguintes
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </div>
      )}
    </div>
  )
}
