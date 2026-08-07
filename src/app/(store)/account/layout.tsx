import { Header } from '@/features/products/header'
import { StoreLayoutClient } from './store-layout'

export default function StoreLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return <StoreLayoutClient header={<Header />}>{children}</StoreLayoutClient>
}