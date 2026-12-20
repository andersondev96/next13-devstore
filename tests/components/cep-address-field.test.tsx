import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CepAddressField,
  type CepAddress,
} from '@/components/cep-address-field'

function CepFieldHarness({
  onAddressFound,
}: {
  onAddressFound: (address: CepAddress) => void
}) {
  const [cep, setCep] = useState('')

  return (
    <CepAddressField
      value={cep}
      onChange={setCep}
      onAddressFound={onAddressFound}
      className=""
      labelClassName=""
      inputClassName=""
    />
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CepAddressField', () => {
  it('consulta a BrasilAPI e repassa os campos retornados para preencher o endereço', async () => {
    const onAddressFound = vi.fn()
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        street: 'Rua das Flores',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<CepFieldHarness onAddressFound={onAddressFound} />)

    fireEvent.change(screen.getByLabelText('CEP'), {
      target: { value: '01001000' },
    })

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        'https://brasilapi.com.br/api/cep/v1/01001000',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
      expect(onAddressFound).toHaveBeenCalledWith({
        street: 'Rua das Flores',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
      })
    })
  })
})
