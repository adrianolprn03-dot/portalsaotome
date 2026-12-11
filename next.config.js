/** @type {import('next').NextConfig} */
const nextConfig = {
  // Usa 'standalone' apenas quando NEXT_OUTPUT_STANDALONE=true (para VPS/Docker)
  // Na Vercel, não define output para usar o modo padrão
  ...(process.env.NEXT_OUTPUT_STANDALONE === 'true' ? { output: 'standalone' } : {}),
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
  experimental: {
    serverActions: { allowedOrigins: ['saotome.rn.gov.br', 'www.saotome.rn.gov.br', 'localhost:3000'] },
    serverComponentsExternalPackages: ["@vercel/blob"],
    optimizePackageImports: ['lucide-react', 'react-icons', 'framer-motion'],
    outputFileTracingExcludes: {
      '*': ['public/uploads/**/*']
    }
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  }
}

module.exports = nextConfig
