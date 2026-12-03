import type { Metadata } from 'next'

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
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}
