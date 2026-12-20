import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return Response.json({ message: 'Não autenticado.' }, { status: 401 })
  }

  const items = await prisma.wishlistItem.findMany({
    where: { userId: session.user.id },
    select: { product: { select: { externalId: true } } },
  })

  return Response.json({
    productIds: items.map((item) => item.product.externalId),
  })
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return Response.json(
      { message: 'Faça login para usar a wishlist.' },
      { status: 401 },
    )
  }

  const parsed = z
    .object({ productId: z.number().int().positive() })
    .safeParse(await request.json())
  if (!parsed.success) {
    return Response.json({ message: 'Produto inválido.' }, { status: 400 })
  }

  const product = await prisma.product.findUnique({
    where: { externalId: parsed.data.productId },
  })
  if (!product) {
    return Response.json(
      { message: 'Produto não encontrado.' },
      { status: 404 },
    )
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: {
      userId_productId: {
        userId: session.user.id,
        productId: product.id,
      },
    },
  })

  if (existing) {
    await prisma.wishlistItem.delete({
      where: { id: existing.id },
    })
    return Response.json({ wishlist: false })
  }

  await prisma.wishlistItem.create({
    data: {
      userId: session.user.id,
      productId: product.id,
    },
  })

  return Response.json({ wishlist: true })
}
