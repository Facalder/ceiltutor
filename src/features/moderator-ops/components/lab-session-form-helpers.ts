import { toDatetimeLocalInput } from '@/lib/format-id'
import type { AdminLabSessionDto } from '../types'

export const LAB_MEETING_ITEMS = [
  { value: '1', label: 'Pertemuan 1' },
  { value: '2', label: 'Pertemuan 2' },
  { value: '3', label: 'Pertemuan 3' }
] as const

export const LAB_CONDITION_ITEMS = [
  { value: 'treatment', label: 'Treatment (HC0 sampai HC3)' },
  { value: 'control', label: 'Control (Tanpa Ceiling)' },
  { value: 'pilot', label: 'Pilot Study' }
] as const

export function getLabSessionDefaultValues(editingSession: AdminLabSessionDto | null) {
  return {
    code: editingSession?.code ?? '',
    title: editingSession?.title ?? '',
    meetingNumber: String(editingSession?.meetingNumber ?? 1),
    targetCondition: editingSession?.targetCondition ?? 'treatment',
    isActive: editingSession?.isActive ?? true,
    startsAt: toDatetimeLocalInput(editingSession?.startsAt),
    endsAt: toDatetimeLocalInput(editingSession?.endsAt)
  }
}

export function buildLabSessionPayload(value: {
  code: string
  title: string
  meetingNumber: string
  targetCondition: 'treatment' | 'control' | 'pilot'
  isActive: boolean
  startsAt: string
  endsAt: string
}) {
  return {
    code: value.code.trim().toUpperCase(),
    title: value.title.trim(),
    meetingNumber: Number(value.meetingNumber),
    targetCondition: value.targetCondition,
    isActive: value.isActive,
    startsAt: value.startsAt ? new Date(value.startsAt) : null,
    endsAt: value.endsAt ? new Date(value.endsAt) : null
  }
}
