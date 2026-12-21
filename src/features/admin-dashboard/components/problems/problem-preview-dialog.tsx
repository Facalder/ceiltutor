'use client'

import { Badge } from '@/components/ui/badge'
import { MarkdownViewer } from '@/components/ui/markdown-viewer'
import { Pre } from '@/components/ui/pre'
import type { ProblemMetadataValues } from '../../admin-ui.types'
import type { ProblemTestCaseInput } from '../../types'
import { EditorPreviewDialog } from '../shared/editor-dialogs'

export interface ProblemPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  metadata: ProblemMetadataValues
  starterCode: string
  testCases: ProblemTestCaseInput[]
}

export function ProblemPreviewDialog({
  open,
  onOpenChange,
  metadata,
  starterCode,
  testCases
}: ProblemPreviewDialogProps) {
  return (
    <EditorPreviewDialog
      open={open}
      onOpenChange={onOpenChange}
      title={metadata.title.trim() || 'Pratinjau Soal Mahasiswa'}
      description="Simulasi tampilan skenario masalah, kode awal, dan kasus uji di ruang lab mahasiswa."
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="uppercase" translate="no">
            {metadata.language}
          </Badge>
          <Badge variant="outline">Pertemuan {metadata.meetingNumber}</Badge>
          {metadata.topic.trim() ? <Badge variant="outline">{metadata.topic}</Badge> : null}
        </div>

        <div className="rounded-xl bg-surface p-4">
          <MarkdownViewer
            content={metadata.description}
            emptyText="Deskripsi tugas mahasiswa belum diisi."
          />
        </div>

        {starterCode.trim() ? (
          <Pre
            language={metadata.language}
            title={`starter.${metadata.language === 'go' ? 'go' : 'java'}`}
            lineNumbers
            size="sm"
          >
            {starterCode}
          </Pre>
        ) : null}

        {testCases.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="type-label text-muted-foreground">Kasus Uji</span>
            <div className="flex flex-col gap-2">
              {testCases.map((tc, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 gap-2 rounded-xl bg-surface p-3 sm:grid-cols-3"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="type-meta text-muted-foreground">Input #{index + 1}</span>
                    <code className="type-code break-words text-foreground" translate="no">
                      {tc.input || '—'}
                    </code>
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="type-meta text-muted-foreground">Expected</span>
                    <code className="type-code break-words text-success" translate="no">
                      {tc.expectedOutput || '—'}
                    </code>
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="type-meta text-muted-foreground">Actual</span>
                    <code className="type-code break-words text-destructive" translate="no">
                      {tc.actualOutput || '—'}
                    </code>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </EditorPreviewDialog>
  )
}
