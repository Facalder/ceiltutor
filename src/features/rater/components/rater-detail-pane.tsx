'use client'

import * as React from 'react'
import { CaretDownIcon, CaretUpIcon, CheckCircleIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Field, FieldLabel } from '@/components/ui/field'
import { Kbd } from '@/components/ui/kbd'
import { CodeProse, Pre } from '@/components/ui/pre'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import type { BlindRatingLabel, BlindRatingQueueItemDto } from '../types'

const RATING_OPTIONS: readonly {
  value: BlindRatingLabel
  shortcut: '1' | '2' | '3'
  title: string
  hint: string
}[] = [
  {
    value: 'under_hinting',
    shortcut: '1',
    title: 'Under Hinting',
    hint: 'Petunjuk terlalu sedikit untuk membantu progres.'
  },
  {
    value: 'exact_match',
    shortcut: '2',
    title: 'Exact Match',
    hint: 'Petunjuk selaras dengan tingkat pemahaman peserta.'
  },
  {
    value: 'over_hinting',
    shortcut: '3',
    title: 'Over Hinting',
    hint: 'Tutor terlalu membocorkan lokasi bug atau solusi.'
  }
]

export interface RaterDetailPaneProps {
  item: BlindRatingQueueItemDto
  isSubmitting: boolean
  onSubmitRating: (label: BlindRatingLabel, notes: string | null) => Promise<void>
}

export function RaterDetailPane({ item, isSubmitting, onSubmitRating }: RaterDetailPaneProps) {
  const [contextOpen, setContextOpen] = React.useState(false)
  const [selectedLabel, setSelectedLabel] = React.useState<BlindRatingLabel | null>(
    item.myRating?.label ?? null
  )
  const [notes, setNotes] = React.useState(item.myRating?.notes ?? '')

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName.toLowerCase()
      if (tag === 'textarea' || tag === 'input' || target?.isContentEditable) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.key === '1') {
        setSelectedLabel('under_hinting')
      } else if (event.key === '2') {
        setSelectedLabel('exact_match')
      } else if (event.key === '3') {
        setSelectedLabel('over_hinting')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="scroll-contain min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" translate="no">
                {item.language.toUpperCase()}
              </Badge>
              <span className="font-mono text-sm font-medium text-foreground" translate="no">
                {item.problemCode}
              </span>
              <span className="text-sm text-muted-foreground">{item.problemTitle}</span>
            </div>
            <span className="type-meta text-muted-foreground tabular-nums" translate="no">
              Turn {item.turnIndex} · Kode {item.blindCode.slice(0, 8)}
            </span>
          </div>

          <Collapsible open={contextOpen} onOpenChange={setContextOpen}>
            <CollapsibleTrigger
              render={<Button type="button" variant="outline" size="sm" className="w-fit" />}
            >
              <span>Konteks Soal dan Starter Code</span>
              {contextOpen ? (
                <CaretUpIcon data-icon="inline-end" aria-hidden="true" />
              ) : (
                <CaretDownIcon data-icon="inline-end" aria-hidden="true" />
              )}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 flex flex-col gap-4 rounded-xl bg-surface p-4">
              <p className="type-body-sm prose-measure text-foreground">
                {item.problemDescription}
              </p>
              <Pre language={item.language} lineNumbers>
                {item.starterCode}
              </Pre>
            </CollapsibleContent>
          </Collapsible>

          <section
            aria-label="Perbandingan pesan dan respons tutor"
            className="flex flex-col gap-5"
          >
            <div className="flex flex-col gap-2 rounded-xl bg-surface p-4">
              <h3 className="type-label text-muted-foreground">Pesan Mahasiswa</h3>
              <div className="prose-measure min-w-0">
                <CodeProse>{item.studentMessage}</CodeProse>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
              <h3 className="type-label text-info">Respons Tutor</h3>
              <div className="prose-measure min-w-0">
                <CodeProse>{item.tutorResponse}</CodeProse>
              </div>
            </div>
          </section>
        </div>
      </div>

      <form
        className="border-t border-divider bg-surface/60 px-4 py-4 sm:px-6"
        onSubmit={(event) => {
          event.preventDefault()
          if (selectedLabel && !isSubmitting) {
            void onSubmitRating(selectedLabel, notes.trim() || null)
          }
        }}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          <div
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Klasifikasi tingkat petunjuk"
          >
            {RATING_OPTIONS.map((option) => {
              const isPicked = selectedLabel === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isPicked}
                  disabled={isSubmitting}
                  onClick={() => setSelectedLabel(option.value)}
                  className={cn(
                    'press-feedback focus-ring flex min-h-11 cursor-pointer flex-col gap-1 rounded-xl border p-3 text-left transition-colors',
                    isPicked
                      ? 'border-primary bg-primary-tint text-foreground'
                      : 'border-input bg-control hover:border-foreground/20 hover:bg-control-hover'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{option.title}</span>
                    <Kbd className="hidden lg:inline-flex">{option.shortcut}</Kbd>
                  </div>
                  <span className="type-meta text-muted-foreground">{option.hint}</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field className="min-w-0 flex-1">
              <FieldLabel htmlFor="rater-notes">Catatan Penilai (Opsional)</FieldLabel>
              <Textarea
                id="rater-notes"
                name="notes"
                rows={2}
                autoComplete="off"
                placeholder="Alasan singkat penilaian jika perlu didiskusikan saat konsensus…"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={isSubmitting}
              />
            </Field>

            <Button
              type="submit"
              className="w-full sm:w-auto sm:shrink-0"
              disabled={!selectedLabel || isSubmitting}
            >
              {isSubmitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <CheckCircleIcon data-icon="inline-start" aria-hidden="true" />
              )}
              <span>{isSubmitting ? 'Menyimpan…' : 'Simpan Rating'}</span>
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
