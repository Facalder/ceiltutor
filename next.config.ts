import type { NextConfig } from 'next'
import { buildDocumentHeaderRules, parseSecurityHeaderEnv } from './src/shared/security-headers'

const nextConfig: NextConfig = {
  serverExternalPackages: ['pino'],
  async headers() {
    const headerOptions = parseSecurityHeaderEnv(process.env)
    return buildDocumentHeaderRules(headerOptions)
  },
  async redirects() {
    return [
      {
        source: '/admin',
        destination: '/dashboard/admin',
        permanent: false
      },
      {
        source: '/admin/:path*',
        destination: '/dashboard/admin/:path*',
        permanent: false
      },
      {
        source: '/lab-ops',
        destination: '/dashboard/lab-ops',
        permanent: false
      },
      {
        source: '/lab-ops/:path*',
        destination: '/dashboard/lab-ops/:path*',
        permanent: false
      },
      {
        source: '/rater',
        destination: '/dashboard/rater',
        permanent: false
      },
      {
        source: '/rater/:path*',
        destination: '/dashboard/rater/:path*',
        permanent: false
      }
    ]
  }
}

export default nextConfig
