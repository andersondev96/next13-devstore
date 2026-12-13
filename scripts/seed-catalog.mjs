import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import pg from 'pg'

const { Pool } = pg
const { products } = JSON.parse(
  await readFile(new URL('../src/app/api/products/data.json', import.meta.url), 'utf8'),
)

const sizeMap = {
  '34': 'S34',
  '35': 'S35',
  '36': 'S36',
  '37': 'S37',
  '38': 'S38',
  '39': 'S39',
  '40': 'S40',
  '41': 'S41',
  '42': 'S42',
  '43': 'S43',
  '44': 'S44',
  '45': 'S45',
  '46': 'S46',
  '47': 'S47',
  '48': 'S48',
  PP: 'PP',
  P: 'P',
  M: 'M',
  G: 'G',
  GG: 'GG',
  XG: 'XG',
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL não configurada.')
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const client = await pool.connect()

try {
  await client.query('BEGIN')

  const existingProducts = await client.query('SELECT 1 FROM "Product" LIMIT 1')
  if (existingProducts.rowCount > 0) {
    console.log('Catálogo já possui produtos; nenhum seed foi executado.')
    await client.query('ROLLBACK')
  } else {
    for (const legacyProduct of products) {
      const categoryResult = await client.query(
        `INSERT INTO "Category" ("id", "name", "slug")
         VALUES ($1, $2, $3)
         ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name"
         RETURNING "id"`,
        [randomUUID(), legacyProduct.category, legacyProduct.category],
      )
      const categoryId = categoryResult.rows[0].id

      const productId = randomUUID()
      await client.query(
        `INSERT INTO "Product"
          ("id", "externalId", "title", "slug", "price", "description", "featured", "discontinued", "rating", "ratingCount", "categoryId", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8, $9, $10, CURRENT_TIMESTAMP)`,
        [
          productId,
          legacyProduct.id,
          legacyProduct.title,
          legacyProduct.slug,
          legacyProduct.price,
          legacyProduct.description,
          legacyProduct.featured,
          legacyProduct.rating.rate,
          legacyProduct.rating.count,
          categoryId,
        ],
      )

      await client.query(
        `INSERT INTO "ProductImage" ("id", "productId", "url", "position")
         VALUES ($1, $2, $3, 0)`,
        [randomUUID(), productId, legacyProduct.image],
      )

      const sizes = legacyProduct.sizes ?? [null]
      const baseStock = Math.floor(legacyProduct.stock / sizes.length)
      const remainderStock = legacyProduct.stock % sizes.length

      for (const [index, size] of sizes.entries()) {
        await client.query(
          `INSERT INTO "ProductVariant" ("id", "productId", "size", "stock", "sku")
           VALUES ($1, $2, $3, $4, $5)`,
          [
            randomUUID(),
            productId,
            size ? sizeMap[size] : null,
            baseStock + (index < remainderStock ? 1 : 0),
            `legacy-${legacyProduct.id}-${size ?? 'unique'}`,
          ],
        )
      }
    }

    await client.query('COMMIT')
    console.log(`Catálogo inicial criado com ${products.length} produtos.`)
  }
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  client.release()
  await pool.end()
}
