import { LoadingSpinner } from './loading-spinner'

interface LoadingOverlayProps {
  message?: string
  className?: string
}

export function LoadingOverlay({
  message = 'Carregando...',
  className = '',
}: LoadingOverlayProps) {
  return (
    <div
      className={`absolute inset-0 z-20 flex items-center justify-center rounded-[inherit] bg-slate-950/65 p-6 text-center backdrop-blur-[2px] ${className}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex items-center gap-3 rounded-full border border-white/10 bg-slate-900/95 px-4 py-3 text-sm font-medium text-white shadow-xl">
        <LoadingSpinner className="h-5 w-5 text-cyan-300" />
        <span>{message}</span>
      </div>
    </div>
  )
}
