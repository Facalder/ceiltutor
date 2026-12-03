import type { NextConfig } from 'next'
import { buildDocumentSecurityHeaders, parseSecurityHeaderEnv } from './src/shared/security-headers'

const nextConfig: NextConfig = {
  serverExternalPackages: ['pino'],
  async headers() {
    const headerOptions = parseSecurityHeaderEnv(process.env)
    return [
      {
        source: '/:path*',
        headers: buildDocumentSecurityHeaders(headerOptions)
      }
    ]
  }
}

export default nextConfig
