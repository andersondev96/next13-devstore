'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import {
  Check,
  CreditCard,
  MapPin,
  PackageCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'

import { placeOrderAction } from '@/app/api/checkout/actions'
import { useCart } from '@/context/cart-context'
import type { StoredAddress } from '@/lib/users'
import {
  CepAddressField,
  type CepAddress,
} from '@/components/cep-address-field'
import { LoadingOverlay } from '@/components/loading-overlay'
import { LoadingSpinner } from '@/components/loading-spinner'
import { calculateShipping } from '@/lib/shipping'
import { isInstallmentsAvailable, MAX_INSTALLMENTS } from '@/lib/installments'

const steps = ['Revisão', 'Endereço', 'Pagamento', 'Confirmação']

function formatBRL(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function validateAddress(address: AddressForm) {
  if (!address.label.trim()) return 'Dê um nome para o endereço.'
  if (!address.recipientName.trim()) return 'Informe o nome do destinatário.'
  if (!address.street.trim()) return 'Informe a rua.'
  if (!address.number.trim()) return 'Informe o número.'
  if (!/^\d{5}-?\d{3}$/.test(address.zipCode)) return 'Informe um CEP válido.'
  if (!address.city.trim()) return 'Informe a cidade.'
  if (!address.state.trim()) return 'Informe o estado.'
  return null
}

interface AddressForm {
  label: string
  recipientName: string
  street: string
  neighborhood: string
  number: string
  complement: string
  zipCode: string
  city: string
  state: string
}

const emptyAddress: AddressForm = {
  label: '',
  recipientName: '',
  street: '',
  neighborhood: '',
  number: '',
  complement: '',
  zipCode: '',
  city: '',
  state: '',
}

export function CheckoutPageContent({
  addresses,
  initialOrderId = null,
  paymentPending = false,
  initialError = null,
}: {
  addresses: StoredAddress[]
  initialOrderId?: string | null
  paymentPending?: boolean
  initialError?: string | null
}) {
  const router = useRouter()
  const {
    items,
    totalPrice,
    coupon,
    discount,
    totalWithDiscount,
    clearCart,
    isLoading,
  } = useCart()
  const [step, setStep] = useState(0)
  const [addressMode, setAddressMode] = useState<'saved' | 'new'>(
    addresses.length > 0 ? 'saved' : 'new',
  )
  const [addressId, setAddressId] = useState(
    addresses.find((address) => address.isDefault)?.id ??
      addresses[0]?.id ??
      '',
  )
  const [address, setAddress] = useState<AddressForm>({
    ...emptyAddress,
    recipientName: '',
  })
  const [saveAddress, setSaveAddress] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'pix'>('pix')
  const [error, setError] = useState<string | null>(initialError)
  const [isPending, startTransition] = useTransition()
  const [orderId, setOrderId] = useState<string | null>(initialOrderId)

  const shipping = calculateShipping(totalPrice)
  const grandTotal = totalWithDiscount

  useEffect(() => {
    if (initialOrderId && !paymentPending) clearCart()
  }, [clearCart, initialOrderId, paymentPending])

  function selectedAddress(): AddressForm | null {
    if (addressMode === 'saved') {
      const saved = addresses.find((candidate) => candidate.id === addressId)
      if (!saved) return null
      return {
        label: saved.label,
        recipientName: saved.recipientName,
        street: saved.street,
        neighborhood: saved.neighborhood ?? '',
        number: saved.number,
        complement: saved.complement ?? '',
        zipCode: saved.zipCode,
        city: saved.city,
        state: saved.state,
      }
    }
    return address
  }

  function advanceFromReview() {
    if (items.length === 0) {
      setError('Seu carrinho está vazio.')
      return
    }
    setError(null)
    setStep(1)
  }

  function advanceFromAddress() {
    const resolvedAddress = selectedAddress()
    if (!resolvedAddress) {
      setError('Selecione um endereço de entrega.')
      return
    }
    const validationError = validateAddress(resolvedAddress)
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setStep(2)
  }

  function advanceFromPayment() {
    setError(null)
    setStep(3)
  }

  function handlePlaceOrder() {
    const resolvedAddress = selectedAddress()
    if (!resolvedAddress) {
      setError('Selecione um endereço de entrega.')
      setStep(1)
      return
    }

    startTransition(async () => {
      const result = await placeOrderAction({
        addressId: addressMode === 'saved' ? addressId : undefined,
        saveAddress: addressMode === 'new' ? saveAddress : false,
        address: resolvedAddress,
        paymentMethod,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          size: item.size,
        })),
        couponCode: coupon?.code,
      })

      if (!result.success) {
        setError(result.message)
        toast.error(result.message)
        return
      }

      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
        return
      }

      setOrderId(result.orderId ?? null)
      clearCart()
      toast.success('Pedido confirmado!')
      router.refresh()
    })
  }

  if (isLoading) {
    return (
      <div
        className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-400"
        role="status"
        aria-live="polite"
      >
        <LoadingSpinner className="h-5 w-5 text-cyan-300" />
        <span>Carregando checkout...</span>
      </div>
    )
  }

  if (items.length === 0 && !orderId) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
        <ShoppingBag className="h-10 w-10 text-slate-500" />
        <h1 className="mt-4 text-2xl font-bold text-white">
          Seu carrinho está vazio
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Adicione produtos antes de iniciar o checkout.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-full bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950"
        >
          Ver produtos
        </Link>
      </div>
    )
  }

  if (paymentPending) {
    return (
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
          <CreditCard className="h-10 w-10" />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.25em] text-amber-300">
          Pagamento em processamento
        </p>
        <h1 className="mt-2 text-3xl font-bold text-white">
          Estamos aguardando a confirmação
        </h1>
        <p className="mt-3 text-slate-400">
          O Stripe está processando seu pagamento. O pedido aparecerá na sua
          conta assim que for confirmado.
        </p>
        <Link
          href="/orders"
          className="mt-8 inline-flex rounded-full border border-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/5"
        >
          Ver meus pedidos
        </Link>
      </div>
    )
  }

  if (orderId) {
    return (
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
          <PackageCheck className="h-10 w-10" />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-300">
          Pedido confirmado
        </p>
        <h1 className="mt-2 text-3xl font-bold text-white">
          Obrigado pela sua compra!
        </h1>
        <p className="mt-3 text-slate-400">
          Seu pedido{' '}
          <span className="font-semibold text-white">#{orderId}</span> foi
          recebido.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/orders"
            className="rounded-full border border-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/5"
          >
            Ver meus pedidos
          </Link>
          <Link
            href="/"
            className="rounded-full bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Continuar comprando
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="relative">
      {isPending && <LoadingOverlay message="Preparando pagamento seguro..." />}
      <div className="space-y-6" aria-busy={isPending} inert={isPending}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-300">
            Checkout seguro
          </p>
          <h1 className="mt-2 text-2xl font-bold text-white">
            Finalizar compra
          </h1>
        </div>

        <ol className="grid grid-cols-4 gap-2">
          {steps.map((label, index) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  index < step
                    ? 'bg-emerald-500 text-slate-950'
                    : index === step
                      ? 'bg-brand-500 text-white'
                      : 'bg-slate-800 text-slate-500'
                }`}
              >
                {index < step ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span
                className={`hidden text-sm sm:block ${index === step ? 'text-white' : 'text-slate-500'}`}
              >
                {label}
              </span>
            </li>
          ))}
        </ol>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 rounded-2xl border border-white/10 bg-slate-950/30 p-5 sm:p-6">
            {step === 0 && (
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Revise seu carrinho
                </h2>
                <div className="mt-5 divide-y divide-white/10">
                  {items.map((item) => (
                    <div
                      key={`${item.productId}-${item.size ?? ''}`}
                      className="flex items-center gap-4 py-4 first:pt-0"
                    >
                      <Image
                        src={item.image}
                        width={72}
                        height={72}
                        alt={item.title}
                        className="h-[72px] w-[72px] rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-white">{item.title}</p>
                        {item.size && (
                          <p className="mt-1 text-xs text-slate-500">
                            Tamanho: {item.size}
                          </p>
                        )}
                        <p className="mt-1 text-sm text-slate-400">
                          Quantidade: {item.quantity}
                        </p>
                      </div>
                      <p className="font-semibold text-white">
                        {formatBRL(item.price * item.quantity)}
                      </p>
                    </div>
                  ))}
                </div>
                {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={advanceFromReview}
                    className="rounded-full bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    Continuar para endereço
                  </button>
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                  <MapPin className="h-5 w-5 text-brand-300" />
                  Endereço de entrega
                </h2>
                {addresses.length > 0 && (
                  <div className="mt-5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAddressMode('saved')}
                      className={`rounded-full px-4 py-2 text-sm ${addressMode === 'saved' ? 'bg-brand-500/20 text-brand-200' : 'bg-slate-800 text-slate-400'}`}
                    >
                      Endereços salvos
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddressMode('new')}
                      className={`rounded-full px-4 py-2 text-sm ${addressMode === 'new' ? 'bg-brand-500/20 text-brand-200' : 'bg-slate-800 text-slate-400'}`}
                    >
                      Novo endereço
                    </button>
                  </div>
                )}

                {addressMode === 'saved' ? (
                  <div className="mt-5 grid gap-3">
                    {addresses.map((saved) => (
                      <label
                        key={saved.id}
                        className={`cursor-pointer rounded-2xl border p-4 ${addressId === saved.id ? 'border-brand-400 bg-brand-500/10' : 'border-white/10 bg-slate-900/40'}`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="address"
                            checked={addressId === saved.id}
                            onChange={() => setAddressId(saved.id)}
                            className="mt-1 accent-cyan-400"
                          />
                          <div>
                            <p className="font-medium text-white">
                              {saved.label}
                              {saved.isDefault && (
                                <span className="ml-2 text-xs text-brand-300">
                                  Padrão
                                </span>
                              )}
                            </p>
                            <p className="mt-1 text-sm text-slate-300">
                              {saved.recipientName}
                            </p>
                            <p className="text-sm text-slate-400">
                              {saved.street}
                              {saved.neighborhood
                                ? `, ${saved.neighborhood}`
                                : ''}
                              , {saved.number}
                              {saved.complement ? ` - ${saved.complement}` : ''}
                            </p>
                            <p className="text-sm text-slate-400">
                              {saved.city} - {saved.state}, {saved.zipCode}
                            </p>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <CepAddressField
                      value={address.zipCode}
                      onChange={(value) =>
                        setAddress((current) => ({
                          ...current,
                          zipCode: value,
                        }))
                      }
                      onAddressFound={(found: CepAddress) =>
                        setAddress((current) => ({
                          ...current,
                          ...(found.street ? { street: found.street } : {}),
                          ...(found.neighborhood
                            ? { neighborhood: found.neighborhood }
                            : {}),
                          ...(found.city ? { city: found.city } : {}),
                          ...(found.state ? { state: found.state } : {}),
                        }))
                      }
                      className="order-first sm:col-span-2"
                      labelClassName="mb-1 block text-xs font-medium text-slate-400"
                      inputClassName="w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2.5 text-sm text-white outline-none focus:border-brand-400"
                    />
                    {(
                      [
                        ['label', 'Nome do endereço', 'Casa'],
                        ['recipientName', 'Destinatário', 'Nome completo'],
                        ['street', 'Rua', 'Rua das Flores'],
                        ['neighborhood', 'Bairro', 'Centro'],
                        ['number', 'Número', '120'],
                        ['complement', 'Complemento (opcional)', 'Apto 42'],
                        ['city', 'Cidade', 'São Paulo'],
                        ['state', 'Estado', 'SP'],
                      ] as const
                    ).map(([field, label, placeholder]) => (
                      <div
                        key={field}
                        className={
                          field === 'complement' ? 'sm:col-span-2' : ''
                        }
                      >
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          {label}
                        </label>
                        <input
                          value={address[field] ?? ''}
                          readOnly={field === 'city' || field === 'state'}
                          aria-readonly={field === 'city' || field === 'state'}
                          onChange={(event) =>
                            setAddress((current) => ({
                              ...current,
                              [field]: event.target.value,
                            }))
                          }
                          placeholder={placeholder}
                          maxLength={100}
                          className={`w-full rounded-xl border border-white/10 px-3 py-2.5 text-sm outline-none focus:border-brand-400 ${
                            field === 'city' || field === 'state'
                              ? 'cursor-not-allowed bg-slate-900/70 text-slate-300'
                              : 'bg-slate-950/50 text-white'
                          }`}
                        />
                      </div>
                    ))}
                    <label className="sm:col-span-2 inline-flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 text-sm text-slate-300 transition-colors hover:text-white">
                      <input
                        type="checkbox"
                        checked={saveAddress}
                        onChange={(event) =>
                          setSaveAddress(event.target.checked)
                        }
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-500 bg-transparent transition-colors peer-checked:border-brand-400 peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-slate-950"
                      >
                        {saveAddress && (
                          <Check className="h-3.5 w-3.5 text-white" />
                        )}
                      </span>
                      <span>
                        Salvar este endereço na minha conta para próximas
                        compras.
                      </span>
                    </label>
                  </div>
                )}
                {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
                <div className="mt-6 flex justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null)
                      setStep(0)
                    }}
                    className="rounded-full px-5 py-3 text-sm font-medium text-slate-300 hover:bg-white/5"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={advanceFromAddress}
                    className="rounded-full bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    Continuar para pagamento
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                  <CreditCard className="h-5 w-5 text-brand-300" />
                  Forma de pagamento
                </h2>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('pix')
                      setError(null)
                    }}
                    className={`rounded-2xl border p-4 text-left ${paymentMethod === 'pix' ? 'border-brand-400 bg-brand-500/10' : 'border-white/10'}`}
                  >
                    <p className="font-semibold text-white">PIX</p>
                    <p className="mt-1 text-sm text-slate-400">
                      Pagamento instantâneo
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('card')
                      setError(null)
                    }}
                    className={`rounded-2xl border p-4 text-left ${paymentMethod === 'card' ? 'border-brand-400 bg-brand-500/10' : 'border-white/10'}`}
                  >
                    <p className="font-semibold text-white">
                      Cartão de crédito
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Até {MAX_INSTALLMENTS}x sem juros em compras acima de R$
                      49,90
                    </p>
                  </button>
                </div>

                {paymentMethod === 'card' && (
                  <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/50 p-4 text-sm leading-6 text-slate-300">
                    Os dados do cartão serão informados com segurança na página
                    de pagamento hospedada pelo Stripe. Eles não passam pela
                    nossa aplicação.
                  </div>
                )}
                {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
                <div className="mt-6 flex justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null)
                      setStep(1)
                    }}
                    className="rounded-full px-5 py-3 text-sm font-medium text-slate-300 hover:bg-white/5"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={advanceFromPayment}
                    className="rounded-full bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    Revisar pedido
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Confirme seu pedido
                </h2>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 p-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Truck className="h-4 w-4 text-brand-300" />
                      Entrega
                    </p>
                    {selectedAddress() && (
                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        {selectedAddress()?.recipientName}
                        <br />
                        {selectedAddress()?.street}
                        {selectedAddress()?.neighborhood
                          ? `, ${selectedAddress()?.neighborhood}`
                          : ''}
                        , {selectedAddress()?.number}
                        <br />
                        {selectedAddress()?.city} - {selectedAddress()?.state},{' '}
                        {selectedAddress()?.zipCode}
                      </p>
                    )}
                  </div>
                  <div className="rounded-2xl border border-white/10 p-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-white">
                      <CreditCard className="h-4 w-4 text-brand-300" />
                      Pagamento
                    </p>
                    <p className="mt-2 text-sm text-slate-400">
                      {paymentMethod === 'pix'
                        ? 'PIX — pagamento via Stripe'
                        : `Cartão — pagamento via Stripe${isInstallmentsAvailable(grandTotal) ? `, até ${MAX_INSTALLMENTS}x sem juros` : ''}`}
                    </p>
                  </div>
                </div>
                {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
                <div className="mt-6 flex justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null)
                      setStep(2)
                    }}
                    className="rounded-full px-5 py-3 text-sm font-medium text-slate-300 hover:bg-white/5"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handlePlaceOrder}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isPending ? (
                      <>
                        <LoadingSpinner className="h-4 w-4" /> Conectando ao
                        Stripe...
                      </>
                    ) : (
                      'Ir para pagamento seguro'
                    )}
                  </button>
                </div>
              </div>
            )}
          </section>

          <aside className="lg:col-span-1">
            <div className="sticky top-24 rounded-2xl border border-white/10 bg-slate-800/50 p-5">
              <h2 className="text-lg font-semibold text-white">
                Resumo do pedido
              </h2>
              <div className="mt-5 space-y-3 text-sm text-slate-300">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatBRL(totalPrice)}</span>
                </div>
                {coupon && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Desconto ({coupon.code})</span>
                    <span>-{formatBRL(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Frete</span>
                  <span>{shipping === 0 ? 'Grátis' : formatBRL(shipping)}</span>
                </div>
                <div className="h-px bg-white/10" />
                <div className="flex justify-between text-base font-semibold text-white">
                  <span>Total</span>
                  <span>{formatBRL(grandTotal)}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
