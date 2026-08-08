import { Header } from '@/features/products/header'
import { CartProvider } from '@/context/cart-context'
import { ReactNode } from 'react'
import { StoreLayoutClient } from './store-layout-client'

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <StoreLayoutClient header={<Header />}>{children}</StoreLayoutClient>
    </CartProvider>
  )
}
