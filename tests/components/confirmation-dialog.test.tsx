import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { ConfirmationDialog } from '@/components/confirmation-dialog'

describe('ConfirmationDialog', () => {
    const setup = (overrides = {}) => {
        const onClose = vi.fn()
        const onConfirm = vi.fn()

        const props = {
            isOpen: true,
            onClose,
            onConfirm,
            title: 'Excluir item',
            children: <p>Tem certeza que deseja excluir este item?</p>,
            ...overrides,
        }

        const utils = render(<ConfirmationDialog {...props} />)

        return { ...utils, onClose, onConfirm, props }
    }

    it('não renderiza nada quando isOpen é false', () => {
        const { container } = setup({ isOpen: false })
        expect(container).toBeEmptyDOMElement()
    })

    it('renderiza o título e o conteúdo quando isOpen é true', () => {
        setup()
        expect(screen.getByText('Excluir item')).toBeInTheDocument()
        expect(
            screen.getByText('Tem certeza que deseja excluir este item?')
        ).toBeInTheDocument()
    })

    it('usa os textos padrão dos botões quando não são informados', () => {
        setup()
        expect(screen.getByRole('button', { name: 'Confirmar' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
    })

    it('usa textos customizados dos botões quando informados', () => {
        setup({
            confirmButtonText: 'Excluir',
            cancelButtonText: 'Voltar',
        })
        expect(screen.getByRole('button', { name: 'Excluir' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Confirmar' })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument()
    })

    it('chama onConfirm ao clicar no botão de confirmação', () => {
        const { onConfirm, onClose } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
        expect(onConfirm).toHaveBeenCalledTimes(1)
        expect(onClose).not.toHaveBeenCalled()
    })

    it('chama onClose ao clicar no botão de cancelamento', () => {
        const { onClose, onConfirm } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
        expect(onClose).toHaveBeenCalledTimes(1)
        expect(onConfirm).not.toHaveBeenCalled()
    })

    it('chama onClose ao clicar no botão de fechar (X)', () => {
        const { onClose } = setup()
        fireEvent.click(screen.getByLabelText('Fechar'))
        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('chama onClose ao clicar no overlay (fora do modal)', () => {
        const { onClose, container } = setup()
        const overlay = container.firstChild as HTMLElement
        fireEvent.click(overlay)
        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('não chama onClose ao clicar dentro do conteúdo do modal', () => {
        const { onClose } = setup()
        fireEvent.click(screen.getByText('Excluir item'))
        expect(onClose).not.toHaveBeenCalled()
    })

    it('renderiza conteúdo children complexo (ReactNode)', () => {
        setup({
            children: (
                <div>
                    <span>Linha 1</span>
                    <span>Linha 2</span>
                </div>
            ),
        })
        expect(screen.getByText('Linha 1')).toBeInTheDocument()
        expect(screen.getByText('Linha 2')).toBeInTheDocument()
    })
})