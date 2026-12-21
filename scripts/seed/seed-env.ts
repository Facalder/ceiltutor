import { parseArgs } from 'node:util'
import { z } from 'zod'
import { pinSchema, staffPasswordSchema } from '@/shared/auth'

function emptyToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value
}

const optionalTrimmedString = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional())

const normalizedEmailSchema = z
  .string()
  .trim()
  .email('Format email tidak valid')
  .max(255)
  .transform((value) => value.toLowerCase())

export const seedEnvSchema = z
  .object({
    SEED_ADMIN_EMAIL: optionalTrimmedString.pipe(normalizedEmailSchema.optional()),
    SEED_ADMIN_PASSWORD: optionalTrimmedString.pipe(staffPasswordSchema.optional()),
    SEED_ADMIN_NAME: z.string().trim().min(2).max(120).default('Administrator CeilTutor'),
    SEED_DEMO_MODERATOR_PASSWORD: optionalTrimmedString.pipe(staffPasswordSchema.optional()),
    SEED_DEMO_STUDENT_PIN: optionalTrimmedString.pipe(pinSchema.optional())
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

export const adminSeedInputSchema = z.object({
  email: normalizedEmailSchema,
  password: staffPasswordSchema,
  name: z
    .string()
    .trim()
    .min(2, 'Nama admin minimal 2 karakter')
    .max(120)
    .default('Administrator CeilTutor'),
  updatePassword: z.boolean().default(false)
})

export type SeedEnv = z.infer<typeof seedEnvSchema>
export type AdminSeedInput = z.infer<typeof adminSeedInputSchema>

export type AdminSeedCliParseResult = { help: true } | { help: false; data: AdminSeedInput }

export const ADMIN_SEED_USAGE = [
  'Penggunaan: bun run db:seed:admin -- --email <email> --password <password> [--name <nama>] [--update-password]',
  'Atau atur SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, dan SEED_ADMIN_NAME di .env lalu jalankan: bun run db:seed:admin'
].join('\n')

function formatZodErrors(issues: z.ZodIssue[]): string {
  return issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
}

export function parseSeedEnv(input: Record<string, string | undefined>): SeedEnv {
  const parsed = seedEnvSchema.safeParse(input)
  if (!parsed.success) {
    throw new Error(`Invalid seed environment variables: ${formatZodErrors(parsed.error.issues)}`)
  }
  return parsed.data
}

export function parseAdminSeedCliInput(
  argv: string[],
  env: Record<string, string | undefined>
): AdminSeedCliParseResult {
  const normalizedArgv = argv[0] === '--' ? argv.slice(1) : argv
  const { values } = parseArgs({
    args: normalizedArgv,
    strict: true,
    allowPositionals: false,
    options: {
      email: { type: 'string', short: 'e' },
      password: { type: 'string', short: 'p' },
      name: { type: 'string', short: 'n' },
      'update-password': { type: 'boolean', short: 'u', default: false },
      help: { type: 'boolean', short: 'h', default: false }
    }
  })

  if (values.help) {
    return { help: true }
  }

  const parsed = adminSeedInputSchema.safeParse({
    email: values.email ?? emptyToUndefined(env.SEED_ADMIN_EMAIL),
    password: values.password ?? emptyToUndefined(env.SEED_ADMIN_PASSWORD),
    name: values.name ?? emptyToUndefined(env.SEED_ADMIN_NAME),
    updatePassword: values['update-password']
  })

  if (!parsed.success) {
    throw new Error(
      `Argumen atau env seeder admin tidak valid: ${formatZodErrors(parsed.error.issues)}\n${ADMIN_SEED_USAGE}`
    )
  }

  return { help: false, data: parsed.data }
}
