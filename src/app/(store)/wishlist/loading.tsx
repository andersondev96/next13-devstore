import { Skeleton } from '@/components/skeleton'
import { LoadingSpinner } from '@/components/loading-spinner'

export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Carregando favoritos"
      className="flex flex-col gap-8"
    >
      <span className="sr-only">Carregando seus favoritos...</span>
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <LoadingSpinner className="h-4 w-4 text-cyan-300" /> Carregando
        favoritos...
      </div>
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-56" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-[28px] border border-white/10 bg-slate-900/70 p-5"
            aria-hidden="true"
          >
            <Skeleton className="-mx-5 -mt-5 h-64 rounded-none" />
            <div className="mt-5 space-y-3">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-11 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
