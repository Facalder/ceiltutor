import * as React from 'react'
import type { Story } from '@ladle/react'
import { z } from 'zod'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { Form, useAppForm } from '@/components/ui/form'
import { toast } from '@/components/ui/toast'

export default {
  title: 'UI / TanStack Form'
}

const labUnlockSchema = z.object({
  nim: z.string().regex(/^\d{8,12}$/, 'NIM harus terdiri dari 8 sampai 12 digit angka.'),
  reason: z.string().min(10, 'Alasan buka kunci sesi minimal 10 karakter.'),
  resetPin: z.boolean(),
  confirmAudit: z.boolean().refine((value) => value, {
    message: 'Centang persetujuan pencatatan audit terlebih dahulu.'
  })
})

export const LabUnlockForm: Story = () => {
  const [submittedPayload, setSubmittedPayload] = React.useState<string | null>(null)

  const form = useAppForm({
    defaultValues: {
      nim: '',
      reason: '',
      resetPin: false,
      confirmAudit: false
    },
    validators: {
      onSubmit: labUnlockSchema
    },
    onSubmit: async ({ value }) => {
      setSubmittedPayload(JSON.stringify(value))
      toast.add({
        type: 'success',
        title: 'Permintaan buka kunci sesi tersimpan',
        description: `Sesi untuk NIM ${value.nim} siap diproses.`
      })
    }
  })

  return (
    <div className="flex max-w-lg flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Buka Kunci Sesi Mahasiswa</CardTitle>
          <CardDescription>
            Formulir berbasis TanStack Form dengan validasi Zod dan komponen Field.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form
            onSubmit={(event) => {
              event.preventDefault()
              event.stopPropagation()
              form.handleSubmit()
            }}
          >
            <FieldGroup>
              <form.AppField name="nim">
                {(field) => (
                  <field.TextField
                    label="NIM Mahasiswa"
                    placeholder="Contoh: 2201020045…"
                    inputMode="numeric"
                    spellCheck={false}
                    translate="no"
                    autoComplete="off"
                  />
                )}
              </form.AppField>

              <form.AppField name="reason">
                {(field) => (
                  <field.TextareaField
                    label="Alasan Operasional"
                    placeholder="Contoh: Peramban terputus saat pindah komputer di lab B…"
                    rows={3}
                  />
                )}
              </form.AppField>

              <form.AppField name="resetPin">
                {(field) => (
                  <field.SwitchField
                    label="Sekaligus reset PIN mahasiswa"
                    description="Mahasiswa akan diminta aktivasi ulang PIN 6 digit saat login."
                  />
                )}
              </form.AppField>

              <form.AppField name="confirmAudit">
                {(field) => (
                  <field.CheckboxField label="Catat tindakan ini ke log audit operasional" />
                )}
              </form.AppField>
            </FieldGroup>

            <form.AppForm>
              <div className="flex justify-end">
                <form.SubmitButton pendingLabel="Menyimpan…">Buka Kunci Sesi</form.SubmitButton>
              </div>
            </form.AppForm>
          </Form>
        </CardContent>
      </Card>

      {submittedPayload !== null && (
        <pre className="code-block p-3" translate="no">
          {submittedPayload}
        </pre>
      )}
    </div>
  )
}
