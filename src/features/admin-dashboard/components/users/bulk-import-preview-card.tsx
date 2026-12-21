'use client'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { BulkImportStudentsInput, BulkImportStudentsResultDto } from '../../types'

export interface BulkImportPreviewCardProps {
  students: BulkImportStudentsInput['students']
  validationError: string | null
  result: BulkImportStudentsResultDto | null
}

export function BulkImportPreviewCard({
  students,
  validationError,
  result
}: BulkImportPreviewCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pratinjau &amp; Hasil Impor</CardTitle>
        <CardDescription>
          Terbaca {students.length} baris kandidat peserta siap verifikasi.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {validationError ? (
          <Alert variant="warning">
            <AlertTitle>Periksa Data Masukan</AlertTitle>
            <AlertDescription>{validationError}</AlertDescription>
          </Alert>
        ) : null}

        {result ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5">
              <span className="type-body-sm">Berhasil Dibuat</span>
              <Badge variant="status" dot="success">
                {result.createdCount}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5">
              <span className="type-body-sm">ID Pengguna Dibuat</span>
              <span className="type-code text-muted-foreground">{result.userIds.length} akun</span>
            </div>
          </div>
        ) : (
          <p className="type-body-sm text-muted-foreground">
            Belum ada impor dijalankan pada halaman ini.
          </p>
        )}

        {students.slice(0, 8).map((row, index) => (
          <div
            key={`${row.email}-${index}`}
            className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="type-body-sm truncate font-medium text-foreground">
                {row.name || '(tanpa nama)'}
              </span>
              <span className="type-code truncate text-muted-foreground" translate="no">
                {row.nim || '-'} | {row.email || '-'}
              </span>
            </div>
            {row.experimentGroup ? <Badge variant="outline">{row.experimentGroup}</Badge> : null}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
