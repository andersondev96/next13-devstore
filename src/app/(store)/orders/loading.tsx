import { LoadingSpinner } from '@/components/loading-spinner'
import { Skeleton } from '@/components/skeleton'

export default function OrdersLoading() {
  return (
    <div role="status" aria-label="Carregando pedidos" className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <LoadingSpinner className="h-4 w-4 text-cyan-300" />
        Carregando pedidos...
      </div>
      <Skeleton className="h-12 w-64" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}
