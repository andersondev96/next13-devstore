import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-300">
        Página não encontrada
      </p>
      <h1 className="text-3xl font-semibold text-white">
        Não encontramos o que você procura
      </h1>
      <p className="max-w-lg text-slate-400">
        O endereço pode estar incorreto ou o conteúdo não está mais disponível.
      </p>
      <Link
        href="/"
        className="rounded-full bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
      >
        Ver produtos
      </Link>
    </main>
  )
}
