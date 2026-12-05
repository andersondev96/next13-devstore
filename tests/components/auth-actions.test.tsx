import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AuthActions } from '@/features/auth/auth-actions'

describe('AuthActions', () => {
    it('renders the email access action with tooltip text for guests', () => {
        render(<AuthActions />)

        const emailLink = screen.getByRole('link', { name: 'E-mail' })

        expect(emailLink).toHaveAttribute('href', '/account')
        expect(emailLink).toHaveAttribute(
            'title',
            'Entrar ou criar conta com e-mail',
        )
    })

    it('shows the user initial when the avatar image fails to load', () => {
        render(
            <AuthActions
                user={{ name: 'Anderson', image: 'https://example.com/avatar.png' }}
            />,
        )

        fireEvent.error(screen.getByRole('img', { name: 'Anderson' }))

        expect(screen.queryByRole('img', { name: 'Anderson' })).not.toBeInTheDocument()
        expect(screen.getByText('A')).toBeInTheDocument()
    })
})