import { Skeleton } from '@/components/skeleton'

export default function ProductLoading() {
  return (
    <div
      role="status"
      aria-label="Carregando produto"
      className="flex flex-col gap-12"
    >
      <span className="sr-only">Carregando produto...</span>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
        <Skeleton className="h-80 rounded-[28px] sm:h-96 lg:col-span-3 lg:h-[520px]" />
        <div className="flex flex-col gap-5 rounded-[28px] border border-white/10 bg-slate-900/70 p-6 sm:p-8 lg:col-span-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-16 w-2/3" />
          <Skeleton className="mt-auto h-12 w-full" />
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  )
}
