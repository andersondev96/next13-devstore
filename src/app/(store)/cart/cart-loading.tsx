import { Skeleton } from '@/components/skeleton'
import { LoadingSpinner } from '@/components/loading-spinner'

export function CartLoading() {
  return (
    <div
      role="status"
      aria-label="Carregando carrinho"
      className="grid min-h-[60vh] grid-cols-1 gap-8 lg:grid-cols-3"
    >
      <span className="sr-only">Carregando carrinho...</span>
      <div className="flex items-center gap-2 text-sm text-slate-400 lg:col-span-3">
        <LoadingSpinner className="h-4 w-4 text-cyan-300" /> Carregando
        carrinho...
      </div>
      <div className="space-y-6 lg:col-span-2">
        <Skeleton className="h-8 w-56" />
        {[0, 1].map((item) => (
          <div
            key={item}
            className="flex gap-4 border-t border-white/10 pt-6"
            aria-hidden="true"
          >
            <Skeleton className="h-24 w-24 shrink-0" />
            <div className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-8 w-28" />
            </div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
      <div
        className="space-y-5 rounded-lg border border-white/10 bg-slate-800/50 p-6"
        aria-hidden="true"
      >
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  )
}
