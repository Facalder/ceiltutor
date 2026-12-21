import { HouseIcon, MagnifyingGlassIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'

export default function NotFoundPage() {
  return (
    <main className="app-container flex min-h-dvh items-center justify-center py-12">
      <Empty className="max-w-md border border-border bg-card">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MagnifyingGlassIcon color="var(--primary)" weight="duotone" aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="type-section-title">Halaman tidak ditemukan (404)</EmptyTitle>
          <EmptyDescription>
            Tautan yang Anda buka tidak tersedia atau sudah dipindahkan.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
            <HouseIcon
              color="var(--primary)"
              weight="duotone"
              data-icon="inline-start"
              aria-hidden="true"
            />
            Kembali ke Beranda
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  )
}
