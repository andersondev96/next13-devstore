import { Header } from '@/features/products/header'
import { ReactNode } from 'react'
import { Providers } from '../providers'
import { StoreLayoutClient } from './store-layout-client'

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <StoreLayoutClient header={<Header />}>{children}</StoreLayoutClient>
    </Providers>
  )
}
