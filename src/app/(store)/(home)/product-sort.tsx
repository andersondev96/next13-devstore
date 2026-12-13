'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { ChangeEvent, useTransition } from 'react'
import { LoadingSpinner } from '@/components/loading-spinner'
import { requestNavigationLoading } from '@/app/navigation-loading'

const sortOptions = [
    { value: 'relevancia', label: 'Relevância' },
    { value: 'price_asc', label: 'Menor preço' },
    { value: 'price_desc', label: 'Maior preço' },
    { value: 'rating_desc', label: 'Melhor avaliação' },
]

interface ProductSortProps {
    basePath?: string
}

export function ProductSort({ basePath = '/' }: ProductSortProps) {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [isPending, startTransition] = useTransition()

    function handleSortChange(event: ChangeEvent<HTMLSelectElement>) {
        const sort = event.target.value
        const params = new URLSearchParams(searchParams.toString())

        if (sort && sort !== 'relevancia') params.set('sort', sort)
        else params.delete('sort')

        params.delete('page') // toda nova ordenação reinicia a paginação

        requestNavigationLoading()
        startTransition(() => router.push(`${basePath}?${params.toString()}`))
    }

    return (
        <div className="flex items-center gap-2" aria-busy={isPending}>
            <label htmlFor="sort" className="text-sm text-zinc-400">
                Ordenar por
            </label>
            <select
                id="sort"
                name="sort"
                value={searchParams.get('sort') ?? 'relevancia'}
                onChange={handleSortChange}
                disabled={isPending}
                className="rounded-md border-gray-600 bg-slate-800 p-2 text-sm text-white"
            >
                {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            {isPending && <LoadingSpinner className="h-4 w-4 text-cyan-300" />}
        </div>
    )
}
