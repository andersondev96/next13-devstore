import { api } from '@/data/api'
import { Product } from '@/data/types/product'
import { Metadata } from 'next'
import { ProductFilters } from './product-filters'
import { ProductSort } from './product-sort'
import { ProductList } from './product-list'
import { buildProductsQuery, resolveRequestedPage } from './home-page-utils'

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

interface ProductsResponse {
  products: Product[]
  page: number
  totalPages: number
  total: number
}

export const metadata: Metadata = {
  title: 'Home',
}

async function fetchProductsPage(searchParams: ResolvedSearchParams, page: number) {
  const query = buildProductsQuery(searchParams, page)
  const response = await api(`/products?${query.toString()}`, {
    next: { revalidate: 60 * 60 }, // 1 hour
  })

  return response.json() as Promise<ProductsResponse>
}

export default async function Home({ searchParams }: HomeProps) {
  const resolvedSearchParams = await searchParams

  const firstPage = await fetchProductsPage(resolvedSearchParams, 1)
  const currentPage = resolveRequestedPage(resolvedSearchParams, firstPage.totalPages)

  const pageToRender = currentPage === 1
    ? firstPage
    : await fetchProductsPage(resolvedSearchParams, currentPage)

  const products = Array.from(
    new Map(pageToRender.products.map((product) => [product.id, product])).values(),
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
            {firstPage.total} produto{firstPage.total === 1 ? '' : 's'}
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
        key={buildProductsQuery(resolvedSearchParams, currentPage).toString()}
        initialProducts={products}
        initialPage={currentPage}
        totalPages={firstPage.totalPages}
      />
    </div>
  )
}