'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { LoadingSpinner } from './loading-spinner'

export interface CepAddress {
  street?: string
  neighborhood?: string
  city?: string
  state?: string
}

interface BrasilApiCepResponse {
  street?: string
  neighborhood?: string
  city?: string
  state?: string
}

interface CepAddressFieldProps {
  value: string
  onChange: (value: string) => void
  onAddressFound: (address: CepAddress) => void
  className: string
  labelClassName: string
  inputClassName: string
}

function formatZipCode(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  return digits.length <= 5
    ? digits
    : `${digits.slice(0, 5)}-${digits.slice(5)}`
}

export function CepAddressField({
  value,
  onChange,
  onAddressFound,
  className,
  labelClassName,
  inputClassName,
}: CepAddressFieldProps) {
  const inputId = useId()
  const [isLoading, setIsLoading] = useState(false)
  const [lookupMessage, setLookupMessage] = useState<string | null>(null)
  const onAddressFoundRef = useRef(onAddressFound)

  useEffect(() => {
    onAddressFoundRef.current = onAddressFound
  }, [onAddressFound])

  useEffect(() => {
    const digits = value.replace(/\D/g, '')
    if (digits.length !== 8) return

    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      setIsLoading(true)
      setLookupMessage(null)

      try {
        const response = await fetch(
          `https://brasilapi.com.br/api/cep/v1/${digits}`,
          {
            signal: controller.signal,
          },
        )

        if (!response.ok) {
          setLookupMessage(
            response.status === 404
              ? 'CEP não encontrado. Confira o número ou preencha o endereço manualmente.'
              : 'Não foi possível consultar o CEP. Tente novamente ou preencha manualmente.',
          )
          return
        }

        const result = (await response.json()) as BrasilApiCepResponse
        onAddressFoundRef.current({
          street: result.street,
          neighborhood: result.neighborhood,
          city: result.city,
          state: result.state,
        })
        setLookupMessage(
          'Endereço localizado. Confira os dados e informe o número.',
        )
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
        setLookupMessage(
          'Não foi possível consultar o CEP. Tente novamente ou preencha manualmente.',
        )
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }, 350)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [value])

  function handleChange(nextValue: string) {
    const formattedValue = formatZipCode(nextValue)
    onChange(formattedValue)

    if (formattedValue.replace(/\D/g, '').length !== 8) {
      setIsLoading(false)
      setLookupMessage(null)
    }
  }

  return (
    <div className={className}>
      <label htmlFor={inputId} className={labelClassName}>
        CEP
      </label>
      <input
        id={inputId}
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={9}
        disabled={isLoading}
        placeholder="00000-000"
        className={inputClassName}
      />
      <p aria-live="polite" className="mt-1 min-h-4 text-xs text-slate-400">
        {isLoading ? (
          <span className="inline-flex items-center gap-2">
            <LoadingSpinner className="h-3 w-3" /> Buscando endereço...
          </span>
        ) : (
          lookupMessage
        )}
      </p>
    </div>
  )
}
