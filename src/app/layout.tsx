import type { Metadata } from 'next'
import './globals.css'
import { Geist } from 'next/font/google'
import { cn } from '@/lib/utils'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = {
  title: 'CeilTutor — Debugging Tutor Experiment Platform',
  description: 'Controlled LLM debugging tutor experiment platform with Hint Ceiling (HC0–HC3)'
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="id" className={cn('font-sans', geist.variable)}>
      <body>{children}</body>
    </html>
  )
}
