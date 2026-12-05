import { Header } from '@/features/products/header'
import { CartProvider } from '@/context/cart-context'
import { ReactNode } from 'react'
import { StoreLayoutClient } from './store-layout-client'
import { WishlistProvider } from '@/context/wishlist-context'

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <WishlistProvider>
        <StoreLayoutClient header={<Header />}>{children}</StoreLayoutClient>
      </WishlistProvider>
    </CartProvider>
  )
}
