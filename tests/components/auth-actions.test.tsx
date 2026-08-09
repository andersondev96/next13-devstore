import { render, screen } from '@testing-library/react'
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
})