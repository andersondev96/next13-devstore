'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { Info } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'
import { cn } from '@/shared/lib/cn'
import { loginSchema, registerSchema } from '@/lib/validations/auth'
import { LoadingOverlay } from '@/components/loading-overlay'
import { LoadingSpinner } from '@/components/loading-spinner'

interface CredentialsAuthFormProps {
    callbackUrl?: string
    className?: string
}

type Mode = 'login' | 'register'

function getFirstIssueMessage(error: z.ZodError) {
    return error.issues[0]?.message ?? 'Dados inválidos.'
}

export function CredentialsAuthForm({
    callbackUrl = '/account',
    className,
}: CredentialsAuthFormProps) {
    const router = useRouter()
    const [mode, setMode] = useState<Mode>('login')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')

    function resetFeedback() {
        setErrorMessage(null)
    }

    function switchMode(nextMode: Mode) {
        setMode(nextMode)
        resetFeedback()
    }

    async function handleLogin() {
        const parsed = loginSchema.safeParse({ email, password })

        if (!parsed.success) {
            setErrorMessage(getFirstIssueMessage(parsed.error))
            return
        }

        const result = await signIn('credentials', {
            email: parsed.data.email,
            password: parsed.data.password,
            redirect: false,
            callbackUrl,
        })

        if (!result || result.error) {
            // Mensagem intencionalmente genérica: não revela se o e-mail existe
            // ou se foi a senha que errou (evita enumeração de contas).
            setErrorMessage('E-mail ou senha inválidos.')
            return
        }

        toast.success('Login realizado com sucesso!')
        router.push(result.url ?? callbackUrl)
        router.refresh()
    }

    async function handleRegister() {
        const parsed = registerSchema.safeParse({ name, email, password })

        if (!parsed.success) {
            setErrorMessage(getFirstIssueMessage(parsed.error))
            return
        }

        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(parsed.data),
        })

        const data = await response.json().catch(() => null)

        if (!response.ok) {
            setErrorMessage(data?.message ?? 'Não foi possível criar sua conta.')
            return
        }

        // Cadastro concluído: já loga o usuário automaticamente.
        const result = await signIn('credentials', {
            email: parsed.data.email,
            password: parsed.data.password,
            redirect: false,
            callbackUrl,
        })

        if (!result || result.error) {
            // Conta foi criada, mas o auto-login falhou por algum motivo — manda
            // para o modo login em vez de deixar o usuário travado.
            toast.success('Conta criada! Faça login para continuar.')
            switchMode('login')
            return
        }

        toast.success('Conta criada com sucesso!')
        router.push(result.url ?? callbackUrl)
        router.refresh()
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        resetFeedback()
        setIsSubmitting(true)

        try {
            if (mode === 'login') {
                await handleLogin()
            } else {
                await handleRegister()
            }
        } catch {
            setErrorMessage('Algo deu errado. Tente novamente em instantes.')
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div className={cn('w-full', className)}>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-full bg-slate-950/50 p-1 ring-1 ring-inset ring-white/10">
                    <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => switchMode('login')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-sm font-semibold transition',
                            mode === 'login'
                                ? 'bg-brand-500/20 text-brand-200'
                                : 'text-slate-400 hover:text-white',
                        )}
                    >
                        Entrar
                    </button>
                    <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => switchMode('register')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-sm font-semibold transition',
                            mode === 'register'
                                ? 'bg-brand-500/20 text-brand-200'
                                : 'text-slate-400 hover:text-white',
                        )}
                    >
                        Criar conta
                    </button>
                </div>

                <div className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-400">
                    <Info className="h-3.5 w-3.5 text-brand-300" />
                    <span>Use seu e-mail para entrar ou criar a conta</span>
                </div>
            </div>

            <div className="relative mt-6" aria-busy={isSubmitting}>
                {isSubmitting && <LoadingOverlay message={mode === 'login' ? 'Entrando...' : 'Criando sua conta...'} />}
                <form onSubmit={handleSubmit} inert={isSubmitting} className="space-y-3" noValidate>
                {mode === 'register' && (
                    <div>
                        <label htmlFor="name" className="mb-1 block text-xs font-medium text-slate-400">
                            Nome
                        </label>
                        <input
                            id="name"
                            type="text"
                            autoComplete="name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-brand-400 focus:outline-none"
                            placeholder="Seu nome completo"
                        />
                    </div>
                )}

                <div>
                    <label htmlFor="email" className="mb-1 block text-xs font-medium text-slate-400">
                        E-mail
                    </label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-brand-400 focus:outline-none"
                        placeholder="voce@email.com"
                    />
                </div>

                <div>
                    <label htmlFor="password" className="mb-1 block text-xs font-medium text-slate-400">
                        Senha
                    </label>
                    <input
                        id="password"
                        type="password"
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-brand-400 focus:outline-none"
                        placeholder="••••••••"
                    />
                    {mode === 'register' && (
                        <p className="mt-1 text-xs text-slate-500">
                            Mínimo 8 caracteres, com letra maiúscula, minúscula e número.
                        </p>
                    )}
                </div>

                {errorMessage && (
                    <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400 ring-1 ring-inset ring-red-500/30">
                        {errorMessage}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isSubmitting
                        ? <><LoadingSpinner className="h-4 w-4" /> Enviando...</>
                        : mode === 'login'
                            ? 'Entrar'
                            : 'Criar conta'}
                </button>
                </form>
            </div>
        </div>
    )
}
