'use client'

import { Button } from '@base-ui/react/button'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function SegmentError({ error, reset }: ErrorPageProps) {
  return (
    <main>
      <h1>Terjadi Kesalahan</h1>
      <p>Maaf, sistem mengalami gangguan saat memuat halaman ini.</p>
      {error.digest ? <p>Kode referensi: {error.digest}</p> : null}
      <Button type="button" onClick={reset}>
        Coba Lagi
      </Button>
    </main>
  )
}
