'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MarkdownEditor } from '@/components/ui/markdown-editor'
import { Switch } from '@/components/ui/switch'

export function ConsentProtocolFields({
  version,
  onVersionChange,
  isActive,
  onIsActiveChange,
  title,
  onTitleChange,
  contentMarkdown,
  onContentMarkdownChange,
  isFrozen,
  fieldErrors
}: {
  version: string
  onVersionChange: (value: string) => void
  isActive: boolean
  onIsActiveChange: (value: boolean) => void
  title: string
  onTitleChange: (value: string) => void
  contentMarkdown: string
  onContentMarkdownChange: (value: string) => void
  isFrozen: boolean
  fieldErrors: Record<string, string>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Naskah Protokol</CardTitle>
        <CardDescription>Gunakan Markdown terstruktur agar mudah dibaca peserta.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(fieldErrors.version) || undefined}>
            <FieldLabel htmlFor="consent-version">Versi Protokol</FieldLabel>
            <Input
              id="consent-version"
              name="version"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              placeholder="Contoh: consent-v1…"
              className="font-mono"
              readOnly={isFrozen}
              value={version}
              onChange={(e) => onVersionChange(e.target.value)}
              aria-invalid={Boolean(fieldErrors.version)}
            />
            {fieldErrors.version ? <FieldError>{fieldErrors.version}</FieldError> : null}
          </Field>

          <Field orientation="horizontal" className="self-end">
            <FieldLabel htmlFor="consent-active">Status Aktif</FieldLabel>
            <Switch
              id="consent-active"
              name="isActive"
              disabled={isFrozen}
              checked={isActive}
              onCheckedChange={onIsActiveChange}
            />
          </Field>
        </div>

        <Field data-invalid={Boolean(fieldErrors.title) || undefined}>
          <FieldLabel htmlFor="consent-title">Judul Lembar Persetujuan</FieldLabel>
          <Input
            id="consent-title"
            name="title"
            autoComplete="off"
            placeholder="Contoh: Lembar Informasi & Persetujuan Partisipan…"
            readOnly={isFrozen}
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-invalid={Boolean(fieldErrors.title)}
          />
          {fieldErrors.title ? <FieldError>{fieldErrors.title}</FieldError> : null}
        </Field>

        <Field data-invalid={Boolean(fieldErrors.contentMarkdown) || undefined}>
          <FieldLabel id="consent-content-label" htmlFor="consent-content">
            Isi Protokol (Markdown)
          </FieldLabel>
          <MarkdownEditor
            id="consent-content"
            name="contentMarkdown"
            labelledBy="consent-content-label"
            placeholder="Tuliskan naskah informed consent dalam format Markdown…"
            minHeightClassName="min-h-64"
            readOnly={isFrozen}
            value={contentMarkdown}
            onChange={onContentMarkdownChange}
            aria-invalid={Boolean(fieldErrors.contentMarkdown)}
          />
          {fieldErrors.contentMarkdown ? (
            <FieldError>{fieldErrors.contentMarkdown}</FieldError>
          ) : null}
        </Field>
      </CardContent>
    </Card>
  )
}
