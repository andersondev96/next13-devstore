'use client'

import * as Sentry from '@sentry/nextjs'
import Link from 'next/link'
import { useEffect } from 'react'

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-950 px-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-300">
        Algo deu errado
      </p>
      <h1 className="text-3xl font-semibold text-white">
        Não foi possível carregar esta página
      </h1>
      <p className="max-w-lg text-slate-400">
        Ocorreu um erro inesperado. Tente novamente ou volte para a página
        inicial.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
        >
          Tentar novamente
        </button>
        <Link
          href="/"
          className="rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/5"
        >
          Voltar para o início
        </Link>
      </div>
    </main>
  )
}
