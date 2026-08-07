import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AuthActions } from '@/features/auth/auth-actions'

describe('AuthActions', () => {
    it('renders the email access action with tooltip text for guests', () => {
        render(<AuthActions />)

        const emailButton = screen.getByRole('link', { name: /entrar ou criar conta com e-mail/i })

        expect(emailButton).toHaveAttribute('title', 'Entrar ou criar conta com e-mail')
        expect(screen.getByText(/entrar com e-mail/i)).toBeInTheDocument()
    })
})
