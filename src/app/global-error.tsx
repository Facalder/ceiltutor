'use client'

import { Button } from '@base-ui/react/button'

interface GlobalErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="id">
      <body>
        <main>
          <h1>Gangguan Sistem</h1>
          <p>Terjadi kesalahan tak terduga pada aplikasi.</p>
          {error.digest ? <p>Kode referensi: {error.digest}</p> : null}
          <Button type="button" onClick={reset}>
            Muat Ulang
          </Button>
        </main>
      </body>
    </html>
  )
}
