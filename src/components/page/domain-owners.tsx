'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import { listDomainOwnerAuditEvents } from '@/api/admin/client'
import {
  approvalManagementKey,
  getApprovalManagement,
  grantDomainOwner,
  listDomainOwnerGrants,
  revokeDomainOwner,
} from '@/api/shared/domain-owners'
import type { ApprovalCandidate, ManagedApprovalGrant } from '@/api/shared/domain-owners'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  formatDateTime,
} from '@/components/page/page-parts'
import { Button } from '@/components/ui/button'
import { ROLE_DEFINITIONS, getDepartmentDomain, toRoleCode } from '@/config/roles'

const departments: Record<string, string> = {
  admissions: 'Tuyển sinh',
  academic: 'Đào tạo',
  hr: 'Nhân sự',
}
const rosterKey = (user: { domain: string; user_id: number }) => `${user.domain}:${user.user_id}`
const roleName = (candidate: ApprovalCandidate | undefined, domain: string) => {
  const role = toRoleCode(candidate?.role)
  return role && getDepartmentDomain(role) === domain
    ? ROLE_DEFINITIONS[role].name
    : `Trưởng phòng ${departments[domain] ?? ''}`
}

export function DomainOwners({ canManage = false }: { canManage?: boolean }) {
  return canManage ? <ApprovalManagement /> : <ApprovalDirectory />
}

function ApprovalDirectory() {
  const query = useQuery({ queryKey: ['domain-owner-grants'], queryFn: listDomainOwnerGrants })
  return (
    <Card title="Quyền phê duyệt dữ liệu">
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message="Không thể tải quyền phê duyệt." onRetry={() => void query.refetch()} />
      ) : !query.data.length ? (
        <EmptyState title="Chưa có quyền phê duyệt đang hiệu lực" />
      ) : (
        <ul className="space-y-1">
          {Object.entries(departments).map(([domain, label]) => {
            const total = query.data.filter((grant) => grant.domain === domain).length
            return (
              total > 0 && (
                <li key={domain}>
                  {label} · {total} người được cấp quyền
                </li>
              )
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function ApprovalManagement() {
  const client = useQueryClient()
  const [selected, setSelected] = useState('')
  const [revoking, setRevoking] = useState<ManagedApprovalGrant | null>(null)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [history, setHistory] = useState(false)
  const [offset, setOffset] = useState(0)
  const roster = useQuery({ queryKey: approvalManagementKey, queryFn: getApprovalManagement })
  const audit = useQuery({
    queryKey: ['admin', 'approval-history', offset],
    queryFn: () => listDomainOwnerAuditEvents(offset, 20, true),
    enabled: history,
  })
  const grants = roster.data?.grants ?? []
  const candidates = roster.data?.candidates ?? []
  const candidatesByKey = new Map(candidates.map((candidate) => [rosterKey(candidate), candidate]))
  const granted = new Set(grants.map(rosterKey))
  const options = candidates.filter((candidate) => !granted.has(rosterKey(candidate)))
  const recipient = options.find((candidate) => rosterKey(candidate) === selected)

  function beginRevoke(grant: ManagedApprovalGrant | null) {
    setRevoking(grant)
    setReason('')
    setError('')
    setMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (reason.trim().length < 10 || (!revoking && !recipient)) return
    setPending(true)
    setError('')
    setMessage('')
    try {
      if (revoking) {
        await revokeDomainOwner(revoking.grant_id, reason.trim())
        setMessage('Đã thu hồi quyền phê duyệt.')
      } else if (recipient) {
        await grantDomainOwner(recipient.domain, recipient.user_id, reason.trim())
        setMessage('Đã cấp quyền phê duyệt.')
      }
      setRevoking(null)
      setSelected('')
      setReason('')
      void client.invalidateQueries({ queryKey: approvalManagementKey })
      void client.invalidateQueries({ queryKey: ['admin', 'approval-history'] })
      void client.invalidateQueries({ queryKey: ['manager', 'reviews'] })
    } catch {
      setError(
        revoking
          ? 'Không thể thu hồi quyền. Hãy thử lại.'
          : 'Không thể cấp quyền. Kiểm tra lại vai trò và phân công của người nhận.'
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <Card
      title="Quyền phê duyệt dữ liệu"
      right={
        <Button variant="outline" onClick={() => setHistory(!history)}>
          {history ? 'Ẩn lịch sử' : 'Lịch sử cấp và thu hồi'}
        </Button>
      }
    >
      <div className="space-y-4">
        {roster.isPending ? (
          <LoadingState />
        ) : roster.isError ? (
          <ErrorState
            message="Không thể tải danh sách trưởng phòng."
            onRetry={() => void roster.refetch()}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    {[
                      'Tài khoản',
                      'Vai trò',
                      'Phòng ban',
                      'Phân công',
                      'Quyền phê duyệt',
                      'Ngày cấp',
                      'Người cấp',
                      'Lý do cấp',
                      'Thao tác',
                    ].map((title) => (
                      <th key={title} scope="col" className="p-2">
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...grants, ...options].map((row) => {
                    const grant = 'grant_id' in row ? row : null
                    const candidate = candidatesByKey.get(rosterKey(row))
                    return (
                      <tr key={grant?.grant_id ?? rosterKey(row)} className="border-t">
                        <td className="p-2">{row.username ?? 'Tài khoản không còn hiển thị'}</td>
                        <td className="p-2">{roleName(candidate, row.domain)}</td>
                        <td className="p-2">{candidate?.department ?? departments[row.domain]}</td>
                        <td className="p-2">
                          {candidate ? 'Đang hiệu lực' : 'Không còn đủ điều kiện'}
                        </td>
                        <td className="p-2">
                          {grant
                            ? grant.effective
                              ? 'Đang hiệu lực'
                              : 'Tạm ngừng hiệu lực'
                            : candidate?.previously_revoked
                              ? 'Đã thu hồi'
                              : 'Chưa được cấp'}
                        </td>
                        <td className="p-2">{grant ? formatDateTime(grant.granted_at) : '—'}</td>
                        <td className="p-2">{grant?.granted_by_name ?? '—'}</td>
                        <td className="p-2">{grant?.reason ?? '—'}</td>
                        <td className="p-2">
                          {grant && (
                            <Button
                              variant="outline"
                              disabled={pending}
                              onClick={() => beginRevoke(grant)}
                            >
                              Thu hồi quyền
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!grants.length && !options.length && (
              <EmptyState title="Chưa có trưởng phòng đủ điều kiện" />
            )}
            {(options.length > 0 || revoking) && (
              <form
                onSubmit={(event) => void handleSubmit(event)}
                className="space-y-3 rounded-lg border p-4"
              >
                <h3 className="font-semibold">
                  {revoking ? 'Thu hồi quyền phê duyệt' : 'Cấp quyền phê duyệt'}
                </h3>
                {revoking ? (
                  <p>
                    {revoking.username ?? 'Tài khoản đã chọn'} · {departments[revoking.domain]}
                  </p>
                ) : (
                  <label className="grid gap-1 text-sm">
                    Trưởng phòng
                    <select
                      required
                      value={selected}
                      className={filterControlClassName}
                      onChange={(event) => setSelected(event.target.value)}
                    >
                      <option value="">Chọn người được cấp quyền</option>
                      {options.map((candidate) => (
                        <option key={rosterKey(candidate)} value={rosterKey(candidate)}>
                          {candidate.username} · {roleName(candidate, candidate.domain)} ·{' '}
                          {candidate.department}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="grid gap-1 text-sm">
                  {revoking ? 'Lý do thu hồi' : 'Lý do cấp quyền'}
                  <textarea
                    required
                    minLength={10}
                    maxLength={2000}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="rounded-md border bg-background p-2"
                  />
                </label>
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    disabled={pending || reason.trim().length < 10 || (!revoking && !recipient)}
                  >
                    {revoking ? 'Xác nhận thu hồi quyền' : 'Xác nhận cấp quyền'}
                  </Button>
                  {revoking && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending}
                      onClick={() => beginRevoke(null)}
                    >
                      Hủy
                    </Button>
                  )}
                </div>
              </form>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        {history && (
          <section aria-label="Lịch sử cấp và thu hồi">
            {audit.isPending ? (
              <LoadingState />
            ) : audit.isError ? (
              <ErrorState
                message="Không thể tải lịch sử cấp và thu hồi quyền."
                onRetry={() => void audit.refetch()}
              />
            ) : !audit.data.length ? (
              <EmptyState title="Chưa có lịch sử cấp và thu hồi quyền" />
            ) : (
              <ul className="divide-y rounded-lg border">
                {audit.data.map((event) => (
                  <li key={event.grant_id + event.action} className="space-y-1 p-3 text-sm">
                    <p className="font-semibold">
                      {event.action === 'GRANTED' ? 'Cấp quyền' : 'Thu hồi quyền'} ·{' '}
                      {event.user_name ?? 'Tài khoản không còn hiển thị'} ·{' '}
                      {departments[event.domain]}
                    </p>
                    <p>
                      {event.actor_name ?? 'Chưa rõ người thực hiện'} ·{' '}
                      {formatDateTime(event.occurred_at)}
                    </p>
                    {event.reason && <p>Lý do · {event.reason}</p>}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex gap-2">
              <Button variant="outline" disabled={!offset} onClick={() => setOffset(offset - 20)}>
                Trang trước
              </Button>
              <Button
                variant="outline"
                disabled={(audit.data?.length ?? 0) < 20}
                onClick={() => setOffset(offset + 20)}
              >
                Trang sau
              </Button>
            </div>
          </section>
        )}
      </div>
    </Card>
  )
}
