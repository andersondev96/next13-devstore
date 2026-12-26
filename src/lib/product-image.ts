import catalog from '@/app/api/products/data.json'

const legacyImageUrls = new Map(
  catalog.products.map(({ image }) => [
    image.replace(/\.webp$/, '.png'),
    image,
  ]),
)

export function getCatalogProductImageUrl(imageUrl: string) {
  return legacyImageUrls.get(imageUrl) ?? imageUrl
}
