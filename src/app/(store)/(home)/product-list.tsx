'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Product } from '@/data/types/product'
import { useCart } from '@/context/cart-context'
import { ProductCard } from './product-card'
import { LoadingSpinner } from '@/components/loading-spinner'

interface ProductsResponse {
    products: Product[]
    page: number
    totalPages: number
    total: number
}

function isProductsResponse(data: unknown): data is ProductsResponse {
    if (!data || typeof data !== 'object') return false

    const response = data as Partial<ProductsResponse>
    return Array.isArray(response.products)
        && typeof response.page === 'number'
        && typeof response.totalPages === 'number'
        && typeof response.total === 'number'
}

interface ProductListProps {
    initialProducts: Product[]
    initialPage: number
    totalPages: number
    basePath?: string
}

export function ProductList({
    initialProducts,
    initialPage,
    totalPages,
    basePath = '/',
}: ProductListProps) {
    const searchParams = useSearchParams()
    const { getQuantityInCart } = useCart()

    const [products, setProducts] = useState(initialProducts)
    const [page, setPage] = useState(initialPage)
    const [isLoading, setIsLoading] = useState(false)
    const [loadError, setLoadError] = useState<string | null>(null)
    const sentinelRef = useRef<HTMLDivElement>(null)

    const hasMore = page < totalPages

    // Reordena levando em conta o estoque já reservado no carrinho do
    // usuário (persistido no localStorage), e não só o estoque bruto que
    // veio do servidor. Assim, um produto que zerou porque o próprio
    // usuário colocou tudo no carrinho também desce para o fim da lista
    // assim que a Home é (re)carregada — o sort é estável, então a ordem
    // relativa dentro de cada grupo (disponível/indisponível) é preservada.
    const sortedProducts = useMemo(() => {
        function getAvailableStock(product: Product) {
            return product.stock - getQuantityInCart(product.id)
        }

        return [...products].sort(
            (a, b) =>
                (getAvailableStock(b) > 0 ? 1 : 0) -
                (getAvailableStock(a) > 0 ? 1 : 0),
        )
    }, [products, getQuantityInCart])

    const loadMore = useCallback(async () => {
        if (isLoading || !hasMore || loadError) return

        setIsLoading(true)

        const nextPage = page + 1
        const params = new URLSearchParams(searchParams.toString())
        params.set('page', String(nextPage))

        try {
            const response = await fetch(`/api/products?${params.toString()}`)
            const data: unknown = await response.json()

            if (!response.ok || !isProductsResponse(data)) {
                throw new Error('Resposta inválida ao carregar produtos.')
            }

            // A ordenação final é toda responsabilidade do useMemo acima, então
            // aqui só concatenamos os produtos recém-carregados.
            setProducts((current) => {
                const productsById = new Map(
                    current.map((product) => [product.id, product]),
                )
                data.products.forEach((product) => {
                    productsById.set(product.id, product)
                })
                return Array.from(productsById.values())
            })
            setPage(data.page)
            setLoadError(null)

            // Atualiza a URL sem disparar uma nova navegação do App Router. Uma
            // navegação aqui faria a página buscar somente a nova página no
            // servidor e substituiria a lista acumulada no cliente.
            window.history.replaceState(
                window.history.state,
                '',
                `${basePath}?${params.toString()}`,
            )
        } catch (error) {
            console.error('Falha ao carregar mais produtos:', error)
            setLoadError('Não foi possível carregar mais produtos. Tente novamente.')
        } finally {
            setIsLoading(false)
        }
    }, [hasMore, isLoading, loadError, page, searchParams, basePath])

    // Carrega automaticamente ao rolar até o fim da lista
    useEffect(() => {
        const sentinel = sentinelRef.current
        if (!sentinel || !hasMore) return

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) loadMore()
            },
            { rootMargin: '200px' },
        )

        observer.observe(sentinel)
        return () => observer.disconnect()
    }, [hasMore, loadMore])

    if (sortedProducts.length === 0) {
        return (
            <div className="flex min-h-96 flex-col items-center justify-center gap-4 text-center">
                <h2 className="text-xl font-semibold text-white">Nenhum produto encontrado</h2>
                <p className="max-w-md text-zinc-400">
                    Não encontramos produtos com os filtros selecionados. Tente ajustar os filtros ou explore todo o catálogo.
                </p>
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-4 py-2 text-sm font-semibold text-violet-300 ring-1 ring-inset ring-violet-500/30 transition-colors hover:bg-violet-500/20"
                >
                    Ver todos os produtos
                </Link>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {sortedProducts.map((product, index) => (
                    <ProductCard
                        key={product.id}
                        product={product}
                        isAboveFold={index === 0}
                    />
                ))}
            </div>

            <div ref={sentinelRef} className="flex justify-center py-4">
                {hasMore ? (
                    loadError ? (
                        <div className="flex flex-col items-center gap-2 text-center">
                            <p className="text-sm text-red-400">{loadError}</p>
                            <button
                                type="button"
                                onClick={() => setLoadError(null)}
                                className="rounded-md bg-slate-800 px-6 py-2 text-sm font-semibold text-white ring-1 ring-inset ring-white/10 hover:bg-slate-700"
                            >
                                Tentar novamente
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={loadMore}
                            disabled={isLoading}
                            className="rounded-md bg-slate-800 px-6 py-2 text-sm font-semibold text-white ring-1 ring-inset ring-white/10 hover:bg-slate-700 disabled:opacity-50"
                        >
                            {isLoading ? <><LoadingSpinner className="h-4 w-4" /> Carregando...</> : 'Carregar mais'}
                        </button>
                    )
                ) : (
                    <p className="text-sm text-zinc-500">Você chegou ao fim</p>
                )}
            </div>
        </div>
    )
}
