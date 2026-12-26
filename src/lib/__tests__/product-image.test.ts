import { describe, expect, it } from 'vitest'
import { getCatalogProductImageUrl } from '@/lib/product-image'

describe('getCatalogProductImageUrl', () => {
  it('converte URLs PNG legadas do catálogo para WebP', () => {
    expect(getCatalogProductImageUrl('/camiseta_lumen_git_commit.png')).toBe(
      '/camiseta_lumen_git_commit.webp',
    )
  })

  it('preserva URLs fora do catálogo legado', () => {
    expect(getCatalogProductImageUrl('/uploads/custom-product.png')).toBe(
      '/uploads/custom-product.png',
    )
  })
})
