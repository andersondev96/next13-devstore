import type { Metadata } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { Providers } from './providers'
import './globals.css'
import { Toaster } from 'sonner'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
  title: {
    template: '%s | Lumen',
    default: 'Lumen',
  },
  description:
    'Uma loja virtual moderna, premium e elegante com identidade Lumen.',
  icons: {
    icon: '/lumen-mark.svg',
    shortcut: '/lumen-mark.svg',
    apple: '/lumen-mark.svg',
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const session = await getServerSession(authOptions)

  return (
    <html lang="pt" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="bg-slate-950 text-slate-50 antialiased">
        <Providers session={session}>{children}</Providers>
        <Toaster richColors />
      </body>
    </html>
  )
}
