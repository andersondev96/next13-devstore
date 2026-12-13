/** @type {import('next').NextConfig} */
const nextConfig = {
  // These packages are Node.js server dependencies. Keeping them external
  // avoids parsing and bundling their large graphs on every dev route.
  serverExternalPackages: [
    '@prisma/client',
    '@prisma/adapter-pg',
    'pg',
    'stripe',
    'bcryptjs',
  ],
  experimental: {
    // The persistent Turbopack dev cache is very expensive on the current
    // filesystem: Next reported multi-second writes and database compaction.
    turbopackFileSystemCacheForDev: false,
    optimizePackageImports: ['lucide-react', 'sonner'],
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'github.com',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
    qualities: [75, 100],
  },
}

export default nextConfig
