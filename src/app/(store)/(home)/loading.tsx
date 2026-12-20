import { Skeleton } from '@/components/skeleton'
import { LoadingSpinner } from '@/components/loading-spinner'

export default function HomeLoading() {
  return (
    <div
      role="status"
      aria-label="Carregando produtos"
      className="flex flex-col gap-8"
    >
      <span className="sr-only">Carregando produtos...</span>
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <LoadingSpinner className="h-4 w-4 text-cyan-300" /> Carregando
        produtos...
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[86px] w-full" />
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-11 w-48" />
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-[400px]" />
        ))}
      </div>
    </div>
  )
}
