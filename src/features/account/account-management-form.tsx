'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronUp, MailCheck, Plus, Trash2 } from 'lucide-react'

import { updateAccountAction, resendVerificationAction } from '@/app/api/account/actions'
import { type StoredAddress, type StoredUser } from '@/lib/users'
import { CepAddressField, type CepAddress } from '@/components/cep-address-field'
import { LoadingOverlay } from '@/components/loading-overlay'
import { LoadingSpinner } from '@/components/loading-spinner'

interface AccountManagementFormProps {
    initialUser: StoredUser
}

interface FormState {
    name: string
    email: string
    addresses: StoredAddress[]
}

interface FormErrors {
    name?: string
    email?: string
    addresses?: string
}

const MAX_ADDRESSES = 3

const emptyAddress = (): StoredAddress => ({
    id: crypto.randomUUID(),
    label: '',
    recipientName: '',
    neighborhood: '',
    street: '',
    number: '',
    complement: '',
    zipCode: '',
    city: '',
    state: '',
    isDefault: false,
})

function normalizeAddressDefaults(addresses: StoredAddress[]) {
    const defaultIndex = addresses.findIndex((address) => address.isDefault)
    const resolvedDefaultIndex = defaultIndex >= 0 ? defaultIndex : addresses.length > 0 ? 0 : -1

    return addresses.map((address, index) => ({
        ...address,
        isDefault: index === resolvedDefaultIndex,
    }))
}

function isAddressEmpty(address: StoredAddress) {
    return [
        address.label,
        address.recipientName,
        address.street,
        address.neighborhood,
        address.number,
        address.complement,
        address.zipCode,
        address.city,
        address.state,
    ].every((value) => !(value ?? '').trim())
}

function validateAddress(address: StoredAddress): string | null {
    if (!address.label.trim()) return 'Dê um nome para o endereço.'
    if (!address.recipientName.trim()) return 'Informe o nome do destinatário.'
    if (!address.street.trim()) return 'Informe a rua.'
    if (!address.number.trim()) return 'Informe o número.'
    if (!/^\d{5}-?\d{3}$/.test(address.zipCode.replace(/\s/g, ''))) {
        return 'Informe um CEP válido no formato 00000-000.'
    }
    if (!address.city.trim()) return 'Informe a cidade.'
    if (!address.state.trim()) return 'Informe o estado.'
    return null
}

export function AccountManagementForm({ initialUser }: AccountManagementFormProps) {
    const router = useRouter()
    const initialAddresses = normalizeAddressDefaults(initialUser.addresses ?? [])
    const [formState, setFormState] = useState<FormState>({
        name: initialUser.name,
        email: initialUser.email,
        addresses: initialAddresses,
    })
    const [errors, setErrors] = useState<FormErrors>({})
    const [submitMessage, setSubmitMessage] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isResending, setIsResending] = useState(false)
    const [addressToRemove, setAddressToRemove] = useState<number | null>(null)
    const [expandedAddressIds, setExpandedAddressIds] = useState<Set<string>>(
        () => new Set(initialAddresses.slice(0, 1).map((address) => address.id)),
    )

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setErrors({})
        setSubmitMessage(null)

        const nextErrors: FormErrors = {}
        if (!formState.name.trim()) nextErrors.name = 'Informe seu nome completo.'
        if (!formState.email.trim()) nextErrors.email = 'Informe um e-mail válido.'
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.email)) {
            nextErrors.email = 'Informe um e-mail válido.'
        }

        if (formState.addresses.length > MAX_ADDRESSES) {
            nextErrors.addresses = `Você pode cadastrar no máximo ${MAX_ADDRESSES} endereços.`
        }

        const invalidAddress = formState.addresses.find((address) => validateAddress(address))
        if (invalidAddress) {
            nextErrors.addresses = 'Revise os endereços antes de salvar.'
        }

        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors)
            return
        }

        setIsSubmitting(true)

        const result = await updateAccountAction({
            id: initialUser.id,
            name: formState.name,
            email: formState.email,
            addresses: formState.addresses.map((address) => ({
                ...address,
                neighborhood: address.neighborhood ?? undefined,
                complement: address.complement ?? undefined,
            })),
        })

        setIsSubmitting(false)

        if (!result.success) {
            setErrors(result.errors ?? {})
            setSubmitMessage(result.message)
            return
        }

        setSubmitMessage(result.message)
        router.refresh()
    }

    const handleAddressChange = (index: number, field: keyof StoredAddress, value: string) => {
        setFormState((current) => {
            const nextAddresses = [...current.addresses]
            nextAddresses[index] = { ...nextAddresses[index], [field]: value }
            return { ...current, addresses: nextAddresses }
        })
    }

    const addAddress = () => {
        if (formState.addresses.length >= MAX_ADDRESSES) {
            setSubmitMessage(`Você pode cadastrar no máximo ${MAX_ADDRESSES} endereços.`)
            return
        }

        const newAddress = { ...emptyAddress(), isDefault: formState.addresses.length === 0 }

        setFormState((current) => ({
            ...current,
            addresses: [...current.addresses, newAddress],
        }))
        setExpandedAddressIds((current) => new Set(current).add(newAddress.id))
    }

    const requestRemoveAddress = (index: number) => {
        if (formState.addresses.length <= 1) {
            setSubmitMessage('Mantenha pelo menos um endereço cadastrado.')
            return
        }

        const address = formState.addresses[index]
        if (!address) return

        if (isAddressEmpty(address)) {
            removeAddress(index)
            return
        }

        setAddressToRemove(index)
    }

    const removeAddress = (index: number | null = addressToRemove) => {
        if (index === null || !formState.addresses[index]) return

        setFormState((current) => ({
            ...current,
            addresses: normalizeAddressDefaults(
                current.addresses.filter((_, addressIndex) => addressIndex !== index),
            ),
        }))
        setExpandedAddressIds((current) => {
            const next = new Set(current)
            next.delete(formState.addresses[index].id)
            return next
        })
        setAddressToRemove(null)
        setSubmitMessage('Endereço removido. Clique em “Salvar alterações” para confirmar a exclusão.')
    }

    const setDefaultAddress = (index: number) => {
        setFormState((current) => ({
            ...current,
            addresses: current.addresses.map((address, addressIndex) => ({
                ...address,
                isDefault: addressIndex === index,
            })),
        }))
        setSubmitMessage('Endereço padrão atualizado. Clique em “Salvar alterações” para confirmar.')
    }

    const toggleAddress = (addressId: string) => {
        setExpandedAddressIds((current) => {
            const next = new Set(current)
            if (next.has(addressId)) next.delete(addressId)
            else next.add(addressId)
            return next
        })
    }

    const handleResendVerification = async () => {
        setIsResending(true)
        const result = await resendVerificationAction(initialUser.id)
        setIsResending(false)
        setSubmitMessage(result.message)
    }

    return (
        <div className="relative">
            {(isSubmitting || isResending) && (
                <LoadingOverlay message={isResending ? 'Enviando verificação...' : 'Salvando alterações...'} />
            )}
            <form onSubmit={handleSubmit} aria-busy={isSubmitting || isResending} inert={isSubmitting || isResending} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-200" htmlFor="name">
                        Nome completo
                    </label>
                    <input
                        id="name"
                        name="name"
                        value={formState.name}
                        onChange={(event) => setFormState((current) => ({ ...current, name: event.target.value }))}
                        className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none ring-0"
                        placeholder="Seu nome"
                    />
                    {errors.name ? <p className="mt-2 text-sm text-red-400">{errors.name}</p> : null}
                </div>

                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-200" htmlFor="email">
                        E-mail
                    </label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        value={formState.email}
                        onChange={(event) => setFormState((current) => ({ ...current, email: event.target.value }))}
                        className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none ring-0"
                        placeholder="seu@email.com"
                    />
                    {errors.email ? <p className="mt-2 text-sm text-red-400">{errors.email}</p> : null}
                </div>
            </div>

            <div className="mt-8 rounded-2xl border border-white/10 bg-slate-950/40 p-6 sm:p-10">
                <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-white">Endereços de entrega</h2>
                        <p className="mt-1 text-sm text-slate-400">
                            Adicione ou remova endereços para agilizar suas compras. ({formState.addresses.length}/{MAX_ADDRESSES})
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={addAddress}
                        disabled={formState.addresses.length >= MAX_ADDRESSES}
                        className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-sm font-medium text-brand-200 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" />
                        Adicionar
                    </button>
                </div>

                <div className="mt-6 flex flex-col gap-6 pt-12">
                    {formState.addresses.length === 0 ? (
                        <p className="text-sm text-slate-400">Nenhum endereço cadastrado ainda.</p>
                    ) : (
                        formState.addresses.map((address, index) => (
                            <div
                                key={address.id}
                                className={`first:mt-6 rounded-2xl border p-6 ${
                                    address.isDefault
                                        ? 'border-brand-400/60 bg-brand-500/10 ring-1 ring-brand-400/30'
                                        : 'border-white/10 bg-slate-900/70'
                                }`}
                            >
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                    <div>
                                        <div className="flex items-center gap-3">
                                            <p className="text-sm font-semibold text-white">Endereço {index + 1}</p>
                                            {address.isDefault ? (
                                                <span className="rounded-full bg-brand-400/20 px-2 py-1 text-xs font-semibold text-brand-200">
                                                    Padrão
                                                </span>
                                            ) : null}
                                        </div>
                                        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                                    <input
                                        type="radio"
                                        name="default-address"
                                        checked={Boolean(address.isDefault)}
                                        onChange={() => setDefaultAddress(index)}
                                        aria-label={`Definir endereço ${index + 1} como padrão`}
                                        className="peer sr-only"
                                    />
                                    <span
                                        aria-hidden="true"
                                        className={`flex h-4 w-4 items-center justify-center rounded-full border transition ${
                                            address.isDefault ? 'border-brand-300 bg-brand-500' : 'border-slate-500 bg-transparent'
                                        }`}
                                    >
                                        <span
                                            className={`h-1.5 w-1.5 rounded-full transition ${
                                                address.isDefault ? 'bg-white opacity-100' : 'bg-transparent opacity-0'
                                            }`}
                                        />
                                    </span>
                                    Usar como endereço padrão
                                        </label>
                                    </div>

                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => toggleAddress(address.id)}
                                            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                                            aria-expanded={expandedAddressIds.has(address.id)}
                                            aria-controls={`address-fields-${address.id}`}
                                        >
                                            {expandedAddressIds.has(address.id) ? (
                                                <>
                                                    <ChevronUp className="h-4 w-4" />
                                                    Recolher
                                                </>
                                            ) : (
                                                <>
                                                    <ChevronDown className="h-4 w-4" />
                                                    Expandir
                                                </>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => requestRemoveAddress(index)}
                                            disabled={formState.addresses.length <= 1}
                                            title={formState.addresses.length <= 1 ? 'Mantenha pelo menos um endereço cadastrado' : 'Remover endereço'}
                                            className="rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                                            aria-label={`Remover endereço ${index + 1}`}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>

                                {expandedAddressIds.has(address.id) ? (
                                <div id={`address-fields-${address.id}`} className="mt-4 grid gap-3 md:grid-cols-2">
                                    <CepAddressField
                                        value={address.zipCode}
                                        onChange={(value) => handleAddressChange(index, 'zipCode', value)}
                                        onAddressFound={(found: CepAddress) => {
                                            setFormState((current) => ({
                                                ...current,
                                                addresses: current.addresses.map((item, addressIndex) =>
                                                    addressIndex === index
                                                        ? {
                                                            ...item,
                                                            ...(found.street ? { street: found.street } : {}),
                                                            ...(found.neighborhood ? { neighborhood: found.neighborhood } : {}),
                                                            ...(found.city ? { city: found.city } : {}),
                                                            ...(found.state ? { state: found.state } : {}),
                                                        }
                                                        : item,
                                                ),
                                            }))
                                        }}
                                        className="order-first"
                                        labelClassName="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500"
                                        inputClassName="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
                                    />
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Apelido</label>
                                        <input
                                            value={address.label}
                                            onChange={(event) => handleAddressChange(index, 'label', event.target.value)}
                                            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
                                            placeholder="Casa, trabalho..."
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Nome do destinatário</label>
                                        <input
                                            value={address.recipientName}
                                            onChange={(event) => handleAddressChange(index, 'recipientName', event.target.value)}
                                            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
                                            placeholder="Fulano da Silva"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Rua</label>
                                        <input
                                            value={address.street}
                                            onChange={(event) => handleAddressChange(index, 'street', event.target.value)}
                                            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
                                            placeholder="Rua das Flores"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Bairro</label>
                                        <input
                                            value={address.neighborhood ?? ''}
                                            onChange={(event) => handleAddressChange(index, 'neighborhood', event.target.value)}
                                            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
                                            placeholder="Centro"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Número</label>
                                        <input
                                            value={address.number}
                                            onChange={(event) => handleAddressChange(index, 'number', event.target.value)}
                                            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
                                            placeholder="123"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Complemento</label>
                                        <input
                                            value={address.complement ?? ''}
                                            onChange={(event) => handleAddressChange(index, 'complement', event.target.value)}
                                            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
                                            placeholder="Apto 12"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Cidade</label>
                                        <input
                                            value={address.city}
                                            readOnly
                                            aria-readonly="true"
                                            className="w-full cursor-not-allowed rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-300"
                                            placeholder="São Paulo"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Estado</label>
                                        <input
                                            value={address.state}
                                            readOnly
                                            aria-readonly="true"
                                            className="w-full cursor-not-allowed rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-300"
                                            placeholder="SP"
                                        />
                                    </div>
                                </div>
                                ) : (
                                    <p className="mt-4 text-sm text-slate-400">
                                        {address.label || 'Endereço sem apelido'}
                                        {address.city ? ` · ${address.city}` : ''}
                                    </p>
                                )}
                            </div>
                        ))
                    )}
                </div>

                {errors.addresses ? <p className="mt-3 text-sm text-red-400">{errors.addresses}</p> : null}
            </div>

            {initialUser.emailVerificationPending || initialUser.pendingEmail ? (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                    <div className="flex items-center justify-between gap-3">
                        <p>
                            Confirmação pendente para {initialUser.pendingEmail ?? initialUser.email}.
                        </p>
                        <button
                            type="button"
                            onClick={handleResendVerification}
                            disabled={isResending}
                            className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 px-3 py-2 font-medium text-amber-100"
                        >
                            <MailCheck className="h-4 w-4" />
                            {isResending ? <><LoadingSpinner className="h-4 w-4" /> Enviando...</> : 'Reenviar verificação'}
                        </button>
                    </div>
                </div>
            ) : null}

            {submitMessage ? (
                <div className="rounded-2xl border border-brand-500/20 bg-brand-500/10 p-4 text-sm text-brand-100">
                    {submitMessage}
                </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-brand-400 disabled:cursor-not-allowed disabled:opacity-70"
                >
                    {isSubmitting ? <><LoadingSpinner className="h-4 w-4" /> Salvando...</> : 'Salvar alterações'}
                </button>
            </div>

            {addressToRemove !== null
                ? createPortal(
                      <div
                          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
                          role="presentation"
                      >
                          <div
                              className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl"
                              role="dialog"
                              aria-modal="true"
                              aria-labelledby="remove-address-title"
                          >
                              <h2 id="remove-address-title" className="text-lg font-semibold text-white">
                                  Confirmar exclusão
                              </h2>
                              <p className="mt-2 text-sm leading-6 text-slate-300">
                                  Deseja realmente excluir o Endereço {addressToRemove + 1}? Essa alteração será aplicada ao salvar os dados.
                              </p>
                              <div className="mt-6 flex justify-end gap-3">
                                  <button
                                      type="button"
                                      onClick={() => setAddressToRemove(null)}
                                      className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10"
                                  >
                                      Cancelar
                                  </button>
                                  <button
                                      type="button"
                                      onClick={() => removeAddress()}
                                      className="rounded-full bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
                                  >
                                      Excluir endereço
                                  </button>
                              </div>
                          </div>
                      </div>,
                      document.body,
                  )
                : null}
        </form>
        </div>
    )
}
