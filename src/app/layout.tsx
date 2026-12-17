import type { Metadata, Viewport } from 'next'
import './css/globals.css'
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'
import { IconProvider } from '@/components/ui/icon-provider'
import { Toaster } from '@/components/ui/toast'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-plex-sans'
})

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-plex-mono'
})

export const metadata: Metadata = {
  title: 'CeilTutor — Platform Eksperimen Tutor Debugging',
  description:
    'Platform eksperimen terkendali untuk evaluasi kebijakan Hint Ceiling (HC0–HC3) berbasis bukti proses pada tutor debugging LLM.'
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1e1d1d' }
  ]
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="id" className={cn('dark font-sans', plexSans.variable, plexMono.variable)}>
      <body>
        <IconProvider>
          <TooltipProvider>
            <Toaster>{children}</Toaster>
          </TooltipProvider>
        </IconProvider>
      </body>
    </html>
  )
}
