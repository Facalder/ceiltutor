import 'server-only'
import { hashPassword, verifyPassword } from 'better-auth/crypto'

export async function hashSecretValue(plain: string): Promise<string> {
  return await hashPassword(plain)
}

export async function verifySecretValue(plain: string, hash: string): Promise<boolean> {
  if (!plain || !hash) {
    return false
  }
  return await verifyPassword({ hash, password: plain })
}
