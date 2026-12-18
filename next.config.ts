import type { NextConfig } from 'next'
import { buildDocumentHeaderRules, parseSecurityHeaderEnv } from './src/shared/security-headers'

const nextConfig: NextConfig = {
  serverExternalPackages: ['pino'],
  async headers() {
    const headerOptions = parseSecurityHeaderEnv(process.env)
    return buildDocumentHeaderRules(headerOptions)
  }
}

export default nextConfig
