import type { Metadata } from 'next'
import { PolicyEditorView } from '@/features/admin-dashboard'

export const metadata: Metadata = {
  title: 'Detail Policy | Admin CeilTutor'
}

export default async function AdminPolicyDetailPage({
  params
}: {
  params: Promise<{ policyId: string }>
}) {
  const { policyId } = await params
  return <PolicyEditorView policyId={policyId} />
}
