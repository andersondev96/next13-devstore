'use client'

import { usePathname } from 'next/navigation'
import { Suspense } from 'react'

export function StoreLayoutClient({
    header,
    children,
}: {
    header: React.ReactNode
    children: React.ReactNode
}) {
    const pathname = usePathname()

    if (pathname.startsWith('/account')) {
        return (
            <div className="mx-auto w-full max-w-[1600px] p-8">
                <main>{children}</main>
            </div>
        )
    }

    return (
        <div className="mx-auto grid min-h-screen w-full max-w-[1600px] grid-rows-app gap-5 p-8">
            <Suspense>{header}</Suspense>
            <main>{children}</main>
        </div>
    )
}