"use server";

import { z } from "zod";
import { validateProductQuantity } from "@/lib/products";

const changeQuantityInputSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(0),
});

export interface ChangeCartItemQuantityResult {
  success: boolean;
  message: string;
  product?: {
    id: number;
    title: string;
    price: number;
    image: string;
    stock: number;
    discontinued?: boolean;
  };
  quantity: number;
}

/**
 * Fonte única de verdade para validar quantidade de um item do carrinho
 * contra o estoque ATUAL do produto no servidor.
 *
 * Usada tanto para adicionar (quantity = quantidade atual + 1) quanto
 * para alterar/remover (quantity = quantidade desejada, 0 = remover)
 * um item já presente no carrinho.
 */
export async function changeCartItemQuantityAction(
  productId: number,
  quantity: number,
): Promise<ChangeCartItemQuantityResult> {
  const parsed = changeQuantityInputSchema.safeParse({ productId, quantity });

  if (!parsed.success) {
    return {
      success: false,
      message: "Quantidade inválida.",
      quantity: 0,
    };
  }

  const productResult = await validateProductQuantity(
    parsed.data.productId,
    parsed.data.quantity,
  );

  if (!productResult.product) {
    return {
      success: false,
      message: "Produto não encontrado.",
      quantity: 0,
    };
  }

  if (productResult.product.discontinued && parsed.data.quantity > 0) {
    return {
      success: false,
      message: "Produto indisponível.",
      product: productResult.product,
      quantity: 0,
    };
  }

  if (parsed.data.quantity > productResult.product.stock) {
    return {
      success: false,
      message: `Quantidade indisponível. Restam apenas ${productResult.product.stock} unidade(s) em estoque.`,
      product: productResult.product,
      quantity: productResult.product.stock,
    };
  }

  return {
    success: true,
    message:
      parsed.data.quantity === 0
        ? "Produto removido do carrinho."
        : "Carrinho atualizado.",
      product: productResult.product,
    quantity: parsed.data.quantity,
  };
}

/**
 * Mantida por compatibilidade com o botão "Adicionar ao carrinho": soma
 * 1 à quantidade já presente no carrinho e revalida contra o estoque.
 */
export async function addToCartAction(
  productId: number,
  currentQuantityInCart: number,
): Promise<ChangeCartItemQuantityResult> {
  return changeCartItemQuantityAction(productId, currentQuantityInCart + 1);
}

/**
 * Remove um item do carrinho (equivale a definir a quantidade como 0),
 * também passando pela validação do servidor.
 */
export async function removeFromCartAction(
  productId: number,
): Promise<ChangeCartItemQuantityResult> {
  return changeCartItemQuantityAction(productId, 0);
}
