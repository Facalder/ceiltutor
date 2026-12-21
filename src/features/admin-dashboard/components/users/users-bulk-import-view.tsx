'use client'

import * as React from 'react'
import { DownloadSimpleIcon, TableIcon, UploadSimpleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Form } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { InlineCode } from '@/components/ui/pre'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { notify } from '@/components/ui/toast'
import { useUnsavedGuard } from '@/hooks/use-unsaved-guard'
import { normalizeApiError } from '@/shared/api-error'
import { bulkImportStudentsSchema } from '@/shared/users'
import type { BulkStudentDraftRow } from '../../admin-ui.types'
import { useBulkImportStudentsMutation } from '../../hooks/use-admin-users'
import type { BulkImportStudentsInput, BulkImportStudentsResultDto } from '../../types'
import {
  CSV_TEMPLATE,
  createEmptyBulkDraftRow,
  downloadBulkCsvTemplate,
  draftRowsToStudentsInput,
  isDraftRowEmpty,
  parseBulkStudentsRaw,
  studentsInputToDraftRows
} from './bulk-import-helpers'
import { BulkImportPreviewCard } from './bulk-import-preview-card'
import { BulkManualRowsEditor } from './bulk-manual-rows-editor'

type BulkImportMode = 'manual' | 'csv'

export function UsersBulkImportView() {
  const importMutation = useBulkImportStudentsMutation()
  const [inputMode, setInputMode] = React.useState<BulkImportMode>('manual')
  const [manualRows, setManualRows] = React.useState<BulkStudentDraftRow[]>(() => [
    createEmptyBulkDraftRow()
  ])
  const [rawInput, setRawInput] = React.useState('')
  const [parseError, setParseError] = React.useState<string | null>(null)
  const [result, setResult] = React.useState<BulkImportStudentsResultDto | null>(null)

  const hasUnsavedManual = manualRows.some((row) => !isDraftRowEmpty(row))
  useUnsavedGuard((hasUnsavedManual || rawInput.trim().length > 0) && !result)

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }
    const content = await file.text()
    setRawInput(content)
    setParseError(null)
    setResult(null)
  }

  const parsedPreview = React.useMemo(() => {
    try {
      const candidates =
        inputMode === 'manual'
          ? draftRowsToStudentsInput(manualRows)
          : parseBulkStudentsRaw(rawInput)
      if (candidates.length === 0) {
        return { students: [] as BulkImportStudentsInput['students'], error: null as string | null }
      }
      const validated = bulkImportStudentsSchema.safeParse({ students: candidates })
      if (!validated.success) {
        return {
          students: candidates,
          error: validated.error.issues[0]?.message ?? 'Format data impor tidak valid.'
        }
      }
      return { students: validated.data.students, error: null }
    } catch {
      return { students: [], error: 'Gagal membaca format JSON, CSV, atau tabel.' }
    }
  }, [inputMode, manualRows, rawInput])

  const handleUpdateManualRow = (
    key: string,
    field: keyof Omit<BulkStudentDraftRow, 'key'>,
    value: string
  ) => {
    setManualRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)))
    setParseError(null)
    setResult(null)
  }

  const handleAddManualRow = () => {
    setManualRows((prev) => {
      const lastGroup = prev[prev.length - 1]?.experimentGroup ?? 'unassigned'
      return [...prev, createEmptyBulkDraftRow(lastGroup)]
    })
  }

  const handleRemoveManualRow = (key: string) => {
    setManualRows((prev) => {
      if (prev.length <= 1) {
        return [createEmptyBulkDraftRow()]
      }
      return prev.filter((row) => row.key !== key)
    })
    setParseError(null)
    setResult(null)
  }

  const handleMoveCsvToManual = () => {
    if (parsedPreview.students.length === 0) {
      return
    }
    setManualRows(studentsInputToDraftRows(parsedPreview.students))
    setInputMode('manual')
    setParseError(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (parsedPreview.error || parsedPreview.students.length === 0) {
      setParseError(
        parsedPreview.error ?? 'Isi minimal 1 peserta mahasiswa sebelum menjalankan impor.'
      )
      return
    }
    setParseError(null)
    try {
      const response = await importMutation.mutateAsync({ students: parsedPreview.students })
      setResult(response)
      notify.success('Impor massal selesai', `${response.createdCount} peserta berhasil dibuat.`)
    } catch (error) {
      setParseError(normalizeApiError(error).message)
    }
  }

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        backHref="/dashboard/admin/users"
        backLabel="Kembali ke Pengguna"
        title="Impor Massal Peserta Mahasiswa"
        description="Tambahkan peserta secara manual lewat formulir tabel, atau tempel data langsung dari Excel, Google Sheets, CSV, dan JSON."
        actions={
          <Button type="button" variant="outline" onClick={downloadBulkCsvTemplate}>
            <DownloadSimpleIcon data-icon="inline-start" aria-hidden="true" />
            Unduh Template CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Daftar Peserta yang Akan Diimpor</CardTitle>
            <CardDescription>
              Pilih input tabel manual untuk mengisi baris satu per satu, atau tempel kolom dari
              Excel dan berkas CSV.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form onSubmit={(event) => void handleSubmit(event)}>
              {parseError ? (
                <Alert variant="destructive">
                  <AlertDescription>{parseError}</AlertDescription>
                </Alert>
              ) : null}

              <Tabs
                value={inputMode}
                onValueChange={(value) => {
                  setInputMode((value as BulkImportMode) ?? 'manual')
                  setParseError(null)
                }}
              >
                <TabsList>
                  <TabsTrigger value="manual">Input Tabel Manual</TabsTrigger>
                  <TabsTrigger value="csv">Tempel / Unggah CSV</TabsTrigger>
                </TabsList>

                <TabsContent value="manual" className="pt-3">
                  <BulkManualRowsEditor
                    rows={manualRows}
                    onUpdateRow={handleUpdateManualRow}
                    onAddRow={handleAddManualRow}
                    onRemoveRow={handleRemoveManualRow}
                  />
                </TabsContent>

                <TabsContent value="csv" className="pt-3">
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="bulk-file-input">Unggah Berkas CSV atau JSON</FieldLabel>
                      <Input
                        id="bulk-file-input"
                        name="studentFile"
                        type="file"
                        accept=".csv,.json,text/csv,application/json"
                        onChange={(event) => void handleFileUpload(event)}
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="bulk-raw-input">
                        Data Mentah (CSV, JSON, atau Copy-Paste Excel)
                      </FieldLabel>
                      <Textarea
                        id="bulk-raw-input"
                        name="rawStudentsData"
                        rows={8}
                        autoComplete="off"
                        spellCheck={false}
                        translate="no"
                        className="font-mono"
                        placeholder="Tempel sel dari Excel/Google Sheets atau tulis baris: Budi Santoso,budi@student.ac.id,2201001,treatment,123456…"
                        value={rawInput}
                        onChange={(event) => {
                          setRawInput(event.target.value)
                          setParseError(null)
                          setResult(null)
                        }}
                      />
                      <FieldDescription>
                        Kolom berurutan:{' '}
                        <InlineCode>name,email,nim,experimentGroup,initialPin</InlineCode>.
                        Mendukung pemisah koma, titik koma, dan tab Excel.
                      </FieldDescription>
                    </Field>
                  </FieldGroup>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setRawInput(CSV_TEMPLATE)
                        setParseError(null)
                      }}
                    >
                      Isi Contoh CSV
                    </Button>
                    {parsedPreview.students.length > 0 ? (
                      <Button type="button" variant="outline" onClick={handleMoveCsvToManual}>
                        <TableIcon data-icon="inline-start" aria-hidden="true" />
                        Edit di Tabel Manual
                      </Button>
                    ) : null}
                  </div>
                </TabsContent>
              </Tabs>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  type="submit"
                  disabled={
                    importMutation.isPending ||
                    parsedPreview.students.length === 0 ||
                    Boolean(parsedPreview.error)
                  }
                >
                  {importMutation.isPending ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <UploadSimpleIcon data-icon="inline-start" aria-hidden="true" />
                  )}
                  Jalankan Impor ({parsedPreview.students.length})
                </Button>
              </div>
            </Form>
          </CardContent>
        </Card>

        <BulkImportPreviewCard
          students={parsedPreview.students}
          validationError={parsedPreview.error}
          result={result}
        />
      </div>
    </WorkspacePageContainer>
  )
}
