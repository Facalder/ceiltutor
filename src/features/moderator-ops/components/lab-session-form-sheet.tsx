'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import {
  Form,
  FormErrorAlert,
  isFieldInvalid,
  useAppForm,
  validateZodSchema
} from '@/components/ui/form'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { notify } from '@/components/ui/toast'
import { useUnsavedGuard } from '@/hooks/use-unsaved-guard'
import { normalizeApiError } from '@/shared/api-error'
import { createLabSessionSchema, updateLabSessionSchema } from '@/shared/lab-sessions'
import type { AdminLabSessionDto, CreateLabSessionInput, UpdateLabSessionInput } from '../types'
import { LabScheduleField, LabSelectField } from './lab-session-form-fields'
import {
  buildLabSessionPayload,
  getLabSessionDefaultValues,
  LAB_CONDITION_ITEMS,
  LAB_MEETING_ITEMS
} from './lab-session-form-helpers'

function SheetUnsavedGuard({ active }: { active: boolean }) {
  useUnsavedGuard(active)
  return null
}

export interface LabSessionFormSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingSession: AdminLabSessionDto | null
  onCreate: (input: CreateLabSessionInput) => Promise<unknown>
  onUpdate: (id: string, input: UpdateLabSessionInput) => Promise<unknown>
}

export function LabSessionFormSheet({
  open,
  onOpenChange,
  editingSession,
  onCreate,
  onUpdate
}: LabSessionFormSheetProps) {
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [requestId, setRequestId] = React.useState<string | undefined>(undefined)
  const isEditing = Boolean(editingSession)

  const form = useAppForm({
    defaultValues: getLabSessionDefaultValues(editingSession),
    validators: {
      onSubmit: ({ value }) =>
        validateZodSchema(
          isEditing ? updateLabSessionSchema : createLabSessionSchema,
          buildLabSessionPayload(value)
        )
    },
    onSubmit: async ({ value }) => {
      setSubmitError(null)
      setRequestId(undefined)
      const payload = buildLabSessionPayload(value)
      try {
        if (editingSession) {
          await onUpdate(editingSession.id, payload)
          notify.success('Sesi lab diperbarui', `Perubahan pada ${payload.code} tersimpan.`)
        } else {
          await onCreate(payload)
          notify.success('Sesi lab dibuat', `Sesi ${payload.code} siap dibuka gerbangnya.`)
        }
        onOpenChange(false)
      } catch (error) {
        const normalized = normalizeApiError(error)
        setSubmitError(normalized.message)
        setRequestId(normalized.status >= 500 ? normalized.requestId : undefined)
      }
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setSubmitError(null)
          setRequestId(undefined)
        }
        onOpenChange(nextOpen)
      }}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) {
          form.reset(getLabSessionDefaultValues(editingSession))
          setSubmitError(null)
          setRequestId(undefined)
        }
      }}
    >
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{isEditing ? 'Edit Sesi Lab' : 'Buat Sesi Lab Baru'}</SheetTitle>
          <SheetDescription>
            Tentukan kode sesi, pertemuan, kondisi target, dan jadwal pelaksanaan.
          </SheetDescription>
        </SheetHeader>

        <Form
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <FormErrorAlert
            title="Gagal menyimpan sesi lab"
            error={submitError}
            requestId={requestId}
          />

          <form.Subscribe selector={(state) => state.isDirty}>
            {(isDirty) => <SheetUnsavedGuard active={open && isDirty} />}
          </form.Subscribe>

          <FieldGroup>
            <form.AppField name="code">
              {(field) => (
                <field.TextField
                  label="Kode Sesi Lab"
                  placeholder="Contoh: LAB_P1_RPL_A…"
                  autoComplete="off"
                  spellCheck={false}
                  translate="no"
                  disabled={field.form.state.isSubmitting}
                />
              )}
            </form.AppField>

            <form.AppField name="title">
              {(field) => (
                <field.TextField
                  label="Judul Sesi"
                  placeholder="Contoh: Praktikum Debugging Pertemuan 1…"
                  autoComplete="off"
                  disabled={field.form.state.isSubmitting}
                />
              )}
            </form.AppField>

            <form.AppField name="meetingNumber">
              {(field) => (
                <LabSelectField
                  id="lab-meeting"
                  name="meetingNumber"
                  label="Pertemuan"
                  value={field.state.value}
                  items={LAB_MEETING_ITEMS}
                  disabled={field.form.state.isSubmitting}
                  onChange={field.handleChange}
                />
              )}
            </form.AppField>

            <form.AppField name="targetCondition">
              {(field) => (
                <LabSelectField
                  id="lab-condition"
                  name="targetCondition"
                  label="Kondisi Target"
                  value={field.state.value}
                  items={LAB_CONDITION_ITEMS}
                  disabled={field.form.state.isSubmitting}
                  onChange={field.handleChange}
                />
              )}
            </form.AppField>

            <form.AppField name="startsAt">
              {(field) => (
                <LabScheduleField
                  id={field.name}
                  label="Mulai (Opsional)"
                  value={field.state.value}
                  defaultTime="08:00"
                  placeholder="Pilih waktu mulai…"
                  disabled={field.form.state.isSubmitting}
                  invalid={isFieldInvalid(field.state.meta, field.form.state.submissionAttempts)}
                  errors={field.state.meta.errors}
                  onChange={field.handleChange}
                />
              )}
            </form.AppField>

            <form.AppField name="endsAt">
              {(field) => (
                <LabScheduleField
                  id={field.name}
                  label="Selesai (Opsional)"
                  value={field.state.value}
                  defaultTime="10:00"
                  placeholder="Pilih waktu selesai…"
                  disabled={field.form.state.isSubmitting}
                  invalid={isFieldInvalid(field.state.meta, field.form.state.submissionAttempts)}
                  errors={field.state.meta.errors}
                  onChange={field.handleChange}
                />
              )}
            </form.AppField>

            <form.AppField name="isActive">
              {(field) => (
                <field.SwitchField label="Sesi Aktif" disabled={field.form.state.isSubmitting} />
              )}
            </form.AppField>
          </FieldGroup>

          <SheetFooter className="mt-4 px-0">
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(isSubmitting) => (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => onOpenChange(false)}
                >
                  Batal
                </Button>
              )}
            </form.Subscribe>
            <form.AppForm>
              <form.SubmitButton pendingLabel="Menyimpan…">
                {isEditing ? 'Simpan Perubahan' : 'Buat Sesi Lab'}
              </form.SubmitButton>
            </form.AppForm>
          </SheetFooter>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
