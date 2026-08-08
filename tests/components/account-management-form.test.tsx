import fs from 'node:fs/promises'
import path from 'node:path'

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccountManagementForm } from '@/features/account/account-management-form'
import { AddressLimitExceededError, LastAddressRemovalError, updateUserAccount } from '@/lib/users'

vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock('@/app/api/account/actions', () => ({
    updateAccountAction: vi.fn(),
    resendVerificationAction: vi.fn(),
}))

afterEach(() => {
    vi.unstubAllGlobals()
})

function createAddress(id: string, isDefault = false) {
    return {
        id,
        label: `Casa ${id}`,
        recipientName: 'Fulano da Silva',
        street: 'Rua das Flores',
        number: '123',
        complement: '',
        zipCode: '00000-000',
        city: 'São Paulo',
        state: 'SP',
        isDefault,
    }
}

describe('AccountManagementForm', () => {
    it('cria um perfil persistido ao atualizar dados de um usuário ainda não cadastrado', async () => {
        const usersFilePath = path.join(process.cwd(), 'src', 'data', 'users.json')
        const originalUsers = await fs.readFile(usersFilePath, 'utf-8')

        try {
            await fs.writeFile(usersFilePath, '[]', 'utf-8')

            const updatedUser = await updateUserAccount('social-user-id', {
                name: 'Usuário Social',
                email: 'social@example.com',
                addresses: [],
            })

            expect(updatedUser.id).toBe('social-user-id')
            expect(updatedUser.name).toBe('Usuário Social')
            expect(updatedUser.email).toBe('social@example.com')
            expect(updatedUser.addresses).toEqual([])
        } finally {
            await fs.writeFile(usersFilePath, originalUsers, 'utf-8')
        }
    })

    it('exibe mensagens de erro claras quando os campos obrigatórios estão incompletos', async () => {
        const user = userEvent.setup()

        render(
            <AccountManagementForm
                initialUser={{
                    id: 'user-1',
                    name: '',
                    email: '',
                    passwordHash: '',
                    image: null,
                    createdAt: '2026-08-07T00:00:00.000Z',
                    addresses: [],
                    pendingEmail: null,
                    emailVerificationPending: false,
                    emailVerificationSentAt: null,
                }}
            />,
        )

        await user.click(screen.getByRole('button', { name: /salvar alterações/i }))

        expect(screen.getByText('Informe seu nome completo.')).toBeInTheDocument()
        expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument()
    })

    it('permite trocar o endereço padrão e destaca o endereço selecionado', async () => {
        const user = userEvent.setup()

        render(
            <AccountManagementForm
                initialUser={{
                    id: 'user-1',
                    name: 'Usuário',
                    email: 'user@example.com',
                    passwordHash: '',
                    image: null,
                    createdAt: '2026-08-07T00:00:00.000Z',
                    addresses: [createAddress('1', true), createAddress('2')],
                    pendingEmail: null,
                    emailVerificationPending: false,
                    emailVerificationSentAt: null,
                }}
            />,
        )

        const secondDefaultRadio = screen.getByRole('radio', { name: 'Definir endereço 2 como padrão' })
        expect(screen.getByRole('radio', { name: 'Definir endereço 1 como padrão' })).toBeChecked()

        await user.click(secondDefaultRadio)

        expect(secondDefaultRadio).toBeChecked()
        expect(screen.getByText('Padrão')).toBeInTheDocument()
    })

    it('impede cadastrar mais de três endereços', () => {
        render(
            <AccountManagementForm
                initialUser={{
                    id: 'user-1',
                    name: 'Usuário',
                    email: 'user@example.com',
                    passwordHash: '',
                    image: null,
                    createdAt: '2026-08-07T00:00:00.000Z',
                    addresses: [createAddress('1', true), createAddress('2'), createAddress('3')],
                    pendingEmail: null,
                    emailVerificationPending: false,
                    emailVerificationSentAt: null,
                }}
            />,
        )

        expect(screen.getByRole('button', { name: 'Adicionar' })).toBeDisabled()
        expect(screen.getByText(/3\/3/)).toBeInTheDocument()
    })

    it('permite recolher e expandir os campos de um endereço', async () => {
        const user = userEvent.setup()

        render(
            <AccountManagementForm
                initialUser={{
                    id: 'user-1',
                    name: 'Usuário',
                    email: 'user@example.com',
                    passwordHash: '',
                    image: null,
                    createdAt: '2026-08-07T00:00:00.000Z',
                    addresses: [createAddress('1', true)],
                    pendingEmail: null,
                    emailVerificationPending: false,
                    emailVerificationSentAt: null,
                }}
            />,
        )

        expect(screen.getByPlaceholderText('Casa, trabalho...')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Recolher' }))
        expect(screen.queryByPlaceholderText('Casa, trabalho...')).not.toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Expandir' }))
        expect(screen.getByPlaceholderText('Casa, trabalho...')).toBeInTheDocument()
    })

    it('confirma a exclusão e exibe uma mensagem após remover um endereço', async () => {
        const user = userEvent.setup()

        render(
            <AccountManagementForm
                initialUser={{
                    id: 'user-1',
                    name: 'Usuário',
                    email: 'user@example.com',
                    passwordHash: '',
                    image: null,
                    createdAt: '2026-08-07T00:00:00.000Z',
                    addresses: [createAddress('1', true), createAddress('2')],
                    pendingEmail: null,
                    emailVerificationPending: false,
                    emailVerificationSentAt: null,
                }}
            />,
        )

        await user.click(screen.getByRole('button', { name: 'Remover endereço 1' }))
        expect(screen.getByRole('dialog')).toBeInTheDocument()
        expect(screen.getByText('Confirmar exclusão')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Excluir endereço' }))

        expect(screen.getByText('Endereço removido. Clique em “Salvar alterações” para confirmar a exclusão.')).toBeInTheDocument()
        expect(screen.getByText('Endereço 1')).toBeInTheDocument()
    })

    it('remove diretamente um endereço ainda vazio, sem abrir o modal', async () => {
        const user = userEvent.setup()
        const emptyAddress = {
            ...createAddress('2'),
            label: '',
            recipientName: '',
            street: '',
            number: '',
            complement: '',
            zipCode: '',
            city: '',
            state: '',
        }

        render(
            <AccountManagementForm
                initialUser={{
                    id: 'user-1',
                    name: 'Usuário',
                    email: 'user@example.com',
                    passwordHash: '',
                    image: null,
                    createdAt: '2026-08-07T00:00:00.000Z',
                    addresses: [createAddress('1', true), emptyAddress],
                    pendingEmail: null,
                    emailVerificationPending: false,
                    emailVerificationSentAt: null,
                }}
            />,
        )

        await user.click(screen.getByRole('button', { name: 'Remover endereço 2' }))

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        expect(screen.getByText('Endereço removido. Clique em “Salvar alterações” para confirmar a exclusão.')).toBeInTheDocument()
    })

    it('não permite remover o único endereço cadastrado', () => {
        render(
            <AccountManagementForm
                initialUser={{
                    id: 'user-1',
                    name: 'Usuário',
                    email: 'user@example.com',
                    passwordHash: '',
                    image: null,
                    createdAt: '2026-08-07T00:00:00.000Z',
                    addresses: [createAddress('1', true)],
                    pendingEmail: null,
                    emailVerificationPending: false,
                    emailVerificationSentAt: null,
                }}
            />,
        )

        expect(screen.getByRole('button', { name: 'Remover endereço 1' })).toBeDisabled()
    })

    it('rejeita mais de três endereços no store', async () => {
        await expect(
            updateUserAccount('user-1', {
                name: 'Usuário',
                email: 'user@example.com',
                addresses: [createAddress('1', true), createAddress('2'), createAddress('3'), createAddress('4')],
            }),
        ).rejects.toBeInstanceOf(AddressLimitExceededError)
    })

    it('rejeita a remoção do último endereço no store', async () => {
        const usersFilePath = path.join(process.cwd(), 'src', 'data', 'users.json')
        const originalUsers = await fs.readFile(usersFilePath, 'utf-8')

        try {
            await fs.writeFile(
                usersFilePath,
                JSON.stringify([
                    {
                        id: 'guard-user',
                        name: 'Usuário',
                        email: 'guard@example.com',
                        passwordHash: '',
                        image: null,
                        createdAt: '2026-08-07T00:00:00.000Z',
                        addresses: [createAddress('1', true)],
                        pendingEmail: null,
                        emailVerificationPending: false,
                        emailVerificationSentAt: null,
                    },
                ]),
                'utf-8',
            )

            await expect(
                updateUserAccount('guard-user', {
                    name: 'Usuário',
                    email: 'guard@example.com',
                    addresses: [],
                }),
            ).rejects.toBeInstanceOf(LastAddressRemovalError)
        } finally {
            await fs.writeFile(usersFilePath, originalUsers, 'utf-8')
        }
    })
})
