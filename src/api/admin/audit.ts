import { http } from '@/api/http'

export type AuditKind = 'changes' | 'rejected' | 'logins'

export interface AuditEntry {
  id: string
  occurred_at: string
  actor: string
  action: string
  action_label: string
  summary: string
  outcome: 'SUCCESS' | 'REJECTED'
  reason: string | null
}

export interface AuditSummary {
  days: number
  logins: number
  login_users: number
  changes: number
  rejected: number
  conclusion: string
}

export async function listAuditTimeline(kind: AuditKind, offset: number, limit = 20) {
  const { data } = await http.get<AuditEntry[]>('/users/audit/timeline', {
    params: { kind, offset, limit },
  })
  return data
}

export async function getAuditSummary() {
  const { data } = await http.get<AuditSummary>('/users/audit/summary')
  return data
}
