import { http } from '@/api/http'

export interface DomainOwnerGrant {
  grant_id: string
  domain: string
  user_id: number
}

const path = '/pipeline/profiles/owners/grants'

export async function listDomainOwnerGrants() {
  const { data } = await http.get<DomainOwnerGrant[]>(path)
  return data
}

export async function grantDomainOwner(domain: string, userId: number, reason: string) {
  await http.post(path, { domain, user_id: userId, reason })
}

export async function revokeDomainOwner(grantId: string, reason: string) {
  await http.post(`${path}/${encodeURIComponent(grantId)}/revoke`, { reason })
}

export interface ApprovalCandidate {
  user_id: number
  username: string
  department: string
  domain: string
  role: string
  previously_revoked: boolean
}

export interface ManagedApprovalGrant extends DomainOwnerGrant {
  username: string | null
  granted_by_name: string | null
  granted_at: string
  reason: string
  effective: boolean
}

export const approvalManagementKey = ['admin', 'approval-permissions'] as const

export async function getApprovalManagement() {
  const { data } = await http.get<{
    candidates: ApprovalCandidate[]
    grants: ManagedApprovalGrant[]
  }>('/pipeline/profiles/owners/management')
  return data
}
