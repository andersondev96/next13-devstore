'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { LoadingSpinner } from '@/components/loading-spinner'
import { captureClientException } from '@/lib/sentry-client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const [isResetting, setIsResetting] = useState(false)

  function handleReset() {
    if (isResetting) return
    setIsResetting(true)
    reset()
  }

  useEffect(() => {
    void captureClientException(error)
  }, [error])

  return (
    <html lang="pt">
      <body
        className="bg-slate-950 text-slate-50 antialiased"
        style={{ backgroundColor: '#020617', color: '#f8fafc' }}
      >
        <main
          className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center"
          style={{
            minHeight: '100vh',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '20px',
            textAlign: 'center',
          }}
        >
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-300">
            Algo deu errado
          </p>
          <h1 className="text-3xl font-semibold text-white">
            Ocorreu um erro inesperado
          </h1>
          <p className="max-w-lg text-slate-400">
            Tente novamente ou volte para a página inicial.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              disabled={isResetting}
              className="rounded-full bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              style={{
                border: 0,
                borderRadius: '9999px',
                padding: '12px 20px',
                backgroundColor: '#06b6d4',
                color: '#020617',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {isResetting ? (
                <>
                  <LoadingSpinner className="h-4 w-4" /> Carregando...
                </>
              ) : (
                'Tentar novamente'
              )}
            </button>
            <Link
              href="/"
              className="rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/5"
              style={{
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: '9999px',
                padding: '12px 20px',
                color: '#f8fafc',
                textDecoration: 'none',
              }}
            >
              Voltar para o início
            </Link>
          </div>
        </main>
      </body>
    </html>
  )
}
