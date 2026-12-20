'use client'

import { Suspense, useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { LoadingSpinner } from '@/components/loading-spinner'

const NAVIGATION_START_EVENT = 'lumen:navigation-start'

export function requestNavigationLoading() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NAVIGATION_START_EVENT))
  }
}

function NavigationLoadingIndicator() {
  const [isNavigating, setIsNavigating] = useState(false)

  useEffect(() => {
    let timeoutId: number | undefined

    function startLoading() {
      setIsNavigating(true)
      if (timeoutId) window.clearTimeout(timeoutId)
      timeoutId = window.setTimeout(() => setIsNavigating(false), 30_000)
    }

    function handleLinkClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return

      const target = event.target
      if (!(target instanceof Element)) return

      const link = target.closest('a[href]')
      if (!(link instanceof HTMLAnchorElement)) return
      if (link.target && link.target !== '_self') return
      if (link.hasAttribute('download')) return

      const destination = new URL(link.href, window.location.href)
      if (destination.origin !== window.location.origin) return
      if (
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      )
        return
      if (
        destination.hash &&
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      )
        return

      startLoading()
    }

    function handleNavigationRequest() {
      startLoading()
    }

    document.addEventListener('click', handleLinkClick, true)
    window.addEventListener(NAVIGATION_START_EVENT, handleNavigationRequest)

    return () => {
      document.removeEventListener('click', handleLinkClick, true)
      window.removeEventListener(
        NAVIGATION_START_EVENT,
        handleNavigationRequest,
      )
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [])

  if (!isNavigating) return null

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/45 p-6 backdrop-blur-[1px]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex items-center gap-3 rounded-full border border-white/10 bg-slate-900/95 px-5 py-3 text-sm font-medium text-white shadow-2xl">
        <LoadingSpinner className="h-5 w-5 text-cyan-300" />
        <span>Carregando página...</span>
      </div>
    </div>
  )
}

export function NavigationLoading() {
  return (
    <Suspense fallback={null}>
      <NavigationLoadingRoute />
    </Suspense>
  )
}

function NavigationLoadingRoute() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const routeKey = `${pathname}?${searchParams.toString()}`

  return <NavigationLoadingIndicator key={routeKey} />
}
