'use client'

import * as React from 'react'
import { LinkBreakIcon, LinkIcon } from '@phosphor-icons/react'
import type { Editor } from '@tiptap/react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Toggle } from '@/components/ui/toggle'
import { isSafeMarkdownHref } from './markdown-safety'

export function LinkToolbarControl({
  editor,
  isLink,
  activeHref,
  disabled
}: {
  editor: Editor | null
  isLink: boolean
  activeHref: string
  disabled: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const [url, setUrl] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setUrl(activeHref)
      setError(null)
    }
    setOpen(nextOpen)
  }

  const handleApplyLink = (event: React.FormEvent) => {
    event.preventDefault()
    if (!editor) {
      return
    }
    const trimmed = url.trim()
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      setOpen(false)
      return
    }
    if (!isSafeMarkdownHref(trimmed)) {
      setError('Gunakan tautan http://, https://, atau mailto: yang valid.')
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run()
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        disabled={disabled}
        render={
          <Toggle
            size="sm"
            pressed={isLink}
            disabled={disabled}
            aria-label="Sisipkan atau sunting tautan"
          />
        }
      >
        <LinkIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <form onSubmit={handleApplyLink} className="flex flex-col gap-2.5">
          <Field data-invalid={Boolean(error) || undefined}>
            <FieldLabel htmlFor="tiptap-link-url">Alamat Tautan (URL)</FieldLabel>
            <Input
              id="tiptap-link-url"
              name="markdownLinkUrl"
              type="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://…"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value)
                setError(null)
              }}
              aria-invalid={Boolean(error)}
            />
            {error ? <FieldError>{error}</FieldError> : null}
          </Field>
          <div className="flex items-center justify-between gap-2">
            {isLink ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  editor?.chain().focus().extendMarkRange('link').unsetLink().run()
                  setOpen(false)
                }}
              >
                <LinkBreakIcon data-icon="inline-start" aria-hidden="true" />
                Hapus
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" size="sm">
              Terapkan
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
