'use client'

import * as React from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Form, validateZodSchema } from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import { BLIND_RATING_LABELS } from '@/shared/constants'
import { resolveRatingConsensusSchema } from '@/shared/ratings'
import { useResolveRatingConsensusMutation } from '../../hooks/use-admin-governance'
import type { BlindRatingLabel, RatingConsensusConflictItemDto } from '../../types'

const LABEL_ITEMS = BLIND_RATING_LABELS.map((label) => ({
  value: label,
  label
}))

function ConsensusResolveForm({
  item,
  onOpenChange
}: {
  item: RatingConsensusConflictItemDto
  onOpenChange: (open: boolean) => void
}) {
  const resolveMutation = useResolveRatingConsensusMutation()
  const [finalLabel, setFinalLabel] = React.useState<BlindRatingLabel>(
    item.consensus?.finalLabel ?? item.ratings[0]?.label ?? 'exact_match'
  )
  const [resolutionNotes, setResolutionNotes] = React.useState(
    item.consensus?.resolutionNotes ?? ''
  )
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    const payload = {
      finalLabel,
      resolutionNotes: resolutionNotes.trim() || null
    }
    const invalid = validateZodSchema(resolveRatingConsensusSchema, payload)
    if (invalid) {
      setFieldErrors(invalid.fields)
      return
    }

    try {
      await resolveMutation.mutateAsync({
        blindCode: item.blindCode,
        input: resolveRatingConsensusSchema.parse(payload)
      })
      notify.success('Konsensus disimpan', `Label final untuk ${item.blindCode} ditetapkan.`)
      onOpenChange(false)
    } catch (error) {
      setSubmitError(normalizeApiError(error).message)
    }
  }

  return (
    <Form
      onSubmit={(e) => void handleSubmit(e)}
      className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
    >
      {submitError ? (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2 rounded-xl bg-surface p-3.5">
        <span className="type-label text-foreground">Pesan Mahasiswa</span>
        <p className="type-body-sm whitespace-pre-wrap text-muted-foreground">
          {item.studentMessage}
        </p>
        <span className="type-label mt-2 text-foreground">Respons Tutor</span>
        <p className="type-body-sm whitespace-pre-wrap text-muted-foreground">
          {item.tutorResponse}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="type-label text-foreground">Penilaian Rater Masuk</span>
        {item.ratings.map((rating) => (
          <div key={rating.id} className="flex flex-col gap-1 rounded-xl bg-surface p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="type-code font-medium text-foreground">{rating.raterAlias}</span>
              <Badge variant="outline" translate="no">
                {rating.label}
              </Badge>
            </div>
            {rating.notes ? (
              <p className="type-meta text-muted-foreground">{rating.notes}</p>
            ) : null}
          </div>
        ))}
      </div>

      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="consensus-final-label">Label Konsensus Final</FieldLabel>
          <Select
            name="finalLabel"
            items={LABEL_ITEMS}
            value={finalLabel}
            onValueChange={(value) => setFinalLabel((value as BlindRatingLabel) ?? 'exact_match')}
          >
            <SelectTrigger id="consensus-final-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {LABEL_ITEMS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid={Boolean(fieldErrors.resolutionNotes) || undefined}>
          <FieldLabel htmlFor="consensus-notes">Catatan Resolusi (Opsional)</FieldLabel>
          <Textarea
            id="consensus-notes"
            name="resolutionNotes"
            autoComplete="off"
            placeholder="Jelaskan dasar penentuan label konsensus final…"
            rows={3}
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            aria-invalid={Boolean(fieldErrors.resolutionNotes)}
          />
          {fieldErrors.resolutionNotes ? (
            <FieldError>{fieldErrors.resolutionNotes}</FieldError>
          ) : null}
        </Field>
      </FieldGroup>

      <SheetFooter className="mt-4 px-0">
        <Button
          type="button"
          variant="outline"
          disabled={resolveMutation.isPending}
          onClick={() => onOpenChange(false)}
        >
          Batal
        </Button>
        <Button type="submit" disabled={resolveMutation.isPending}>
          {resolveMutation.isPending ? <Spinner data-icon="inline-start" /> : null}
          Simpan Konsensus
        </Button>
      </SheetFooter>
    </Form>
  )
}

export function ConsensusResolveSheet({
  item,
  open,
  onOpenChange
}: {
  item: RatingConsensusConflictItemDto | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Resolusi Konsensus {item?.blindCode ?? ''}</SheetTitle>
          <SheetDescription>
            {item ? `${item.problemCode} (Turn #${item.turnIndex}). ` : ''}Bandingkan penilaian
            rater tanpa identitas partisipan.
          </SheetDescription>
        </SheetHeader>

        {open && item ? (
          <ConsensusResolveForm key={item.blindCode} item={item} onOpenChange={onOpenChange} />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
