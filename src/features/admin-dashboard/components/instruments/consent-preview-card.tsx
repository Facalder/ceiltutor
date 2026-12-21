'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { MarkdownViewer } from '@/components/ui/markdown-viewer'

export function ConsentPreviewContent({
  title,
  contentMarkdown
}: {
  title: string
  contentMarkdown: string
}) {
  return (
    <div className="prose-measure flex flex-col gap-3 rounded-xl bg-surface p-5">
      <h2 className="type-card-title text-foreground">{title || 'Judul Protokol'}</h2>
      <MarkdownViewer
        content={contentMarkdown}
        emptyText="Teks informed consent akan tampil di sini."
      />
    </div>
  )
}

export function ConsentPreviewCard({
  title,
  contentMarkdown
}: {
  title: string
  contentMarkdown: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pratinjau Tampilan Peserta</CardTitle>
        <CardDescription>Tampilan baca terukur (~65 karakter per baris).</CardDescription>
      </CardHeader>
      <CardContent>
        <ConsentPreviewContent title={title} contentMarkdown={contentMarkdown} />
      </CardContent>
    </Card>
  )
}
