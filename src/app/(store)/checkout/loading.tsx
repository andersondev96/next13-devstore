import { LoadingSpinner } from '@/components/loading-spinner'
import { Skeleton } from '@/components/skeleton'

export default function CheckoutLoading() {
  return (
    <div role="status" aria-label="Carregando checkout" className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <LoadingSpinner className="h-4 w-4 text-cyan-300" />
        Carregando checkout...
      </div>
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-96 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
    </div>
  )
}
