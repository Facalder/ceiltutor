import { z } from 'zod'

const optionalTrimmedString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional()
)

export const seedEnvSchema = z
  .object({
    SEED_ADMIN_EMAIL: optionalTrimmedString.pipe(z.string().email().optional()),
    SEED_ADMIN_PASSWORD: optionalTrimmedString.pipe(z.string().min(8).max(128).optional()),
    SEED_ADMIN_NAME: z.string().trim().min(2).max(120).default('Administrator CeilTutor')
  })
  .superRefine((data, ctx) => {
    const hasEmail = Boolean(data.SEED_ADMIN_EMAIL)
    const hasPassword = Boolean(data.SEED_ADMIN_PASSWORD)
    if (hasEmail !== hasPassword) {
      ctx.addIssue({
        code: 'custom',
        path: [hasEmail ? 'SEED_ADMIN_PASSWORD' : 'SEED_ADMIN_EMAIL'],
        message: 'SEED_ADMIN_EMAIL dan SEED_ADMIN_PASSWORD harus diisi berpasangan'
      })
    }
  })

export type SeedEnv = z.infer<typeof seedEnvSchema>

export function parseSeedEnv(input: Record<string, string | undefined>): SeedEnv {
  const parsed = seedEnvSchema.safeParse(input)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid seed environment variables: ${details}`)
  }
  return parsed.data
}
