import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'
import { z } from 'zod'

const drizzleEnvSchema = z.object({
  DIRECT_DATABASE_URL: z.string().url('DIRECT_DATABASE_URL wajib diisi dan valid di .env')
})

const parsedEnv = drizzleEnvSchema.safeParse(process.env)
if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ')
  throw new Error(`Invalid Drizzle environment variables: ${details}`)
}

export default defineConfig({
  schema: './src/server/db/schema.ts',
  out: './src/server/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: parsedEnv.data.DIRECT_DATABASE_URL
  },
  strict: true,
  verbose: true
})
