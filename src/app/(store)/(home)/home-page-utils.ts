export interface ResolvedSearchParams {
  q?: string;
  categoria?: string;
  preco_max?: string;
  preco_min?: string;
  rating_min?: string;
  sort?: string;
  page?: string;
}

export function buildProductFiltersQuery(searchParams: ResolvedSearchParams) {
  const params = new URLSearchParams();

  if (searchParams.q) params.set("q", searchParams.q);
  if (searchParams.categoria) params.set("categoria", searchParams.categoria);
  if (searchParams.preco_max) params.set("preco_max", searchParams.preco_max);
  if (searchParams.preco_min) params.set("preco_min", searchParams.preco_min);
  if (searchParams.rating_min)
    params.set("rating_min", searchParams.rating_min);
  if (searchParams.sort) params.set("sort", searchParams.sort);

  return params;
}

export function buildProductsQuery(
  searchParams: ResolvedSearchParams,
  page: number,
) {
  const params = buildProductFiltersQuery(searchParams);
  params.set("page", String(page));

  return params;
}

export function resolveRequestedPage(
  searchParams: ResolvedSearchParams,
  totalPages: number,
) {
  const requestedPage = Number(searchParams.page) || 1;
  return Math.min(Math.max(requestedPage, 1), totalPages);
}
