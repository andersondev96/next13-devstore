import { listCachedProducts } from '@/lib/products'
import { Metadata } from 'next'
import { ProductFilters } from './product-filters'
import { ProductSort } from './product-sort'
import { ProductList } from './product-list'
import { buildProductFiltersQuery, buildProductsQuery } from './home-page-utils'

interface ResolvedSearchParams {
  categoria?: string
  preco_max?: string
  preco_min?: string
  rating_min?: string
  sort?: string
  page?: string
}

interface HomeProps {
  searchParams: Promise<ResolvedSearchParams>
}

export const metadata: Metadata = {
  title: 'Home',
}

export const revalidate = 60

function parseOptionalNumber(value?: string) {
  if (!value) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

async function fetchProductsPage(
  searchParams: ResolvedSearchParams,
  page: number,
) {
  return listCachedProducts({
    categoria: searchParams.categoria,
    preco_max: parseOptionalNumber(searchParams.preco_max),
    preco_min: parseOptionalNumber(searchParams.preco_min),
    rating_min: parseOptionalNumber(searchParams.rating_min),
    sort: searchParams.sort,
    page,
    limit: 9,
  })
}

export default async function Home({ searchParams }: HomeProps) {
  const resolvedSearchParams = await searchParams

  const requestedPage = Number(resolvedSearchParams.page) || 1
  const pageToRender = await fetchProductsPage(
    resolvedSearchParams,
    requestedPage,
  )

  const products = Array.from(
    new Map(
      pageToRender.products.map((product) => [product.id, product]),
    ).values(),
  )

  // Coloca os produtos indisponíveis no final da lista
  products.sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))

  const filterLabels: Record<string, string> = {
    categoria: 'Categoria',
    preco_min: 'Preço mín.',
    preco_max: 'Preço máx.',
    rating_min: 'Nota mín.',
  }

  const appliedFilters = Object.entries(resolvedSearchParams)
    .filter(([key, value]) => value && key in filterLabels)
    .map(([key, value]) => ({
      key,
      label: filterLabels[key],
      value: value as string,
    }))

  return (
    <div className="flex flex-col gap-8">
      <ProductFilters />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-sm font-semibold text-violet-300 ring-1 ring-inset ring-violet-500/30">
            {pageToRender.total} produto{pageToRender.total === 1 ? '' : 's'}
          </span>

          {appliedFilters.map((filter) => (
            <span
              key={filter.key}
              className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-zinc-300 ring-1 ring-inset ring-white/10"
            >
              <span className="text-zinc-500">{filter.label}:</span>
              <span className="text-white">{filter.value}</span>
            </span>
          ))}
        </div>

        <ProductSort />
      </div>

      <ProductList
        key={buildProductsQuery(
          resolvedSearchParams,
          pageToRender.page,
        ).toString()}
        initialProducts={products}
        initialPage={pageToRender.page}
        totalPages={pageToRender.totalPages}
        filtersQuery={buildProductFiltersQuery(resolvedSearchParams).toString()}
      />
    </div>
  )
}
