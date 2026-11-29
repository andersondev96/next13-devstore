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
  PackageOpen,
} from 'lucide-react'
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

type OrderStatus = 'Processando' | 'Enviado' | 'Entregue' | 'Cancelado'

interface OrderItem {
  name: string
  image: string
  slug: string
  quantity: number
  price: number
}

interface Order {
  id: string
  date: string
  status: OrderStatus
  items: OrderItem[]
  total: number
  address: string
  payment: string
}

const orders: Order[] = [
  {
    id: 'LM-2048',
    date: '2026-06-18',
    status: 'Entregue',
    items: [
      {
        name: 'Camiseta Lumen — Build the Future',
        image: '/camiseta_lumen_build_the_future.png',
        slug: 'camiseta-build-the-future',
        quantity: 2,
        price: 89.9,
      },
      {
        name: 'Caneca Lumen',
        image: '/caneca_lumen.png',
        slug: 'caneca-lumen-illuminate',
        quantity: 1,
        price: 59.9,
      },
    ],
    total: 239.7,
    address:
      'Rua das Flores, 120 — Apto 42, Pinheiros, São Paulo — SP, 05410-000',
    payment: 'Cartão de crédito •••• 4242',
  },
  {
    id: 'LM-1987',
    date: '2026-05-02',
    status: 'Enviado',
    items: [
      {
        name: 'Moletom Lumen While Alive',
        image: '/moletom_lumen_while_alive.png',
        slug: 'while-alive',
        quantity: 1,
        price: 219.9,
      },
      {
        name: 'Caderno Dev Notes',
        image: '/caderno_dev_notes.png',
        slug: 'caderno-dev-notes',
        quantity: 1,
        price: 49.9,
      },
    ],
    total: 269.8,
    address: 'Av. Paulista, 900 — Bela Vista, São Paulo — SP, 01310-100',
    payment: 'PIX',
  },
  {
    id: 'LM-1903',
    date: '2026-03-27',
    status: 'Processando',
    items: [
      {
        name: 'Tênis Code Runner',
        image: '/tenis-coderunner.png',
        slug: 'tenis-coderunner',
        quantity: 1,
        price: 329.9,
      },
    ],
    total: 329.9,
    address: 'Rua Harmonia, 500 — Vila Madalena, São Paulo — SP, 05435-000',
    payment: 'Cartão de crédito •••• 1088',
  },
  {
    id: 'LM-1821',
    date: '2026-02-11',
    status: 'Cancelado',
    items: [
      {
        name: 'Camiseta Lumen — Night Mode',
        image: '/camiseta_lumen_night_mode.png',
        slug: 'camiseta-night-mode',
        quantity: 1,
        price: 89.9,
      },
    ],
    total: 89.9,
    address: 'Alameda Santos, 310 — Cerqueira César, São Paulo — SP, 01419-000',
    payment: 'PIX',
  },
]

const statusStyles: Record<OrderStatus, string> = {
  Processando: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  Enviado: 'border-sky-400/20 bg-sky-400/10 text-sky-200',
  Entregue: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
  Cancelado: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
}

function formatItemCount(items: OrderItem[]) {
  const count = items.reduce((total, item) => total + item.quantity, 0)
  return `${count} ${count === 1 ? 'item' : 'itens'}`
}

export default function OrdersPage() {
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
          {orders.length} pedidos
        </div>
      </div>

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
                  <ChevronDown
                    className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </summary>

            <div className="border-t border-white/10 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
              <h3 className="mb-3 text-sm font-semibold text-white">
                Itens do pedido
              </h3>
              <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-slate-950/40">
                {order.items.map((item) => (
                  <li key={`${order.id}-${item.name}`} className="p-4">
                    <Link
                      href={`/product/${item.slug}`}
                      className="group flex items-center justify-between gap-4 rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-400"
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
                          <p className="font-medium text-slate-100 transition-colors hover:text-brand-200">
                            {item.name}
                          </p>
                          <p className="mt-1 text-sm text-slate-400">
                            Quantidade: {item.quantity}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 text-right font-semibold text-white">
                        {currencyFormatter.format(item.price * item.quantity)}
                      </p>
                    </Link>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <span className="text-slate-400">Total do pedido</span>
                  <span className="font-semibold text-white">
                    {currencyFormatter.format(order.total)}
                  </span>
                </li>
              </ul>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Card className="p-4 shadow-none">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <MapPin
                      className="h-4 w-4 text-brand-300"
                      aria-hidden="true"
                    />
                    Endereço de entrega
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {order.address}
                  </p>
                </Card>
                <Card className="p-4 shadow-none">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <CreditCard
                      className="h-4 w-4 text-brand-300"
                      aria-hidden="true"
                    />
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
      </div>

      <Card className="flex items-center gap-3 p-4 text-sm text-slate-400">
        <PackageOpen
          className="h-5 w-5 shrink-0 text-slate-500"
          aria-hidden="true"
        />
        Esta tela utiliza pedidos demonstrativos. Seus pedidos reais serão
        exibidos quando a integração for implementada.
      </Card>
    </div>
  )
}
