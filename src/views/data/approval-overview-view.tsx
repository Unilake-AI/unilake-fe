'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ClipboardCheck } from 'lucide-react'

import { API_GetApprovalOverview } from '@/api/admindata/profiles'
import type { ApprovalOverviewItem } from '@/api/admindata/profiles'
import { API_ProfileRevisions } from '@/api/manager/reviews'
import { DomainOwners } from '@/components/page/domain-owners'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatDateTime,
} from '@/components/page/page-parts'
import { Button } from '@/components/ui/button'

import { DATA_DOMAINS } from './data-helpers'

const statuses = {
  UNREGISTERED: 'Chưa đủ điều kiện gửi duyệt',
  PENDING: 'Chờ phê duyệt',
  APPROVED: 'Đã duyệt',
  REVOKED: 'Đã thu hồi quyết định',
}
const revisionStatus: Record<string, string> = {
  PENDING: statuses.PENDING,
  APPROVED: statuses.APPROVED,
  REVOKED: statuses.REVOKED,
}

function RuleHistory({ rule }: { rule: ApprovalOverviewItem }) {
  const query = useQuery({
    queryKey: ['data-admin', 'rule-history', rule.profile_id, rule.revision, rule.status],
    queryFn: () => API_ProfileRevisions(rule.profile_id),
  })
  if (query.isPending) return <LoadingState />
  if (query.isError)
    return (
      <ErrorState message="Không thể tải lịch sử phiên bản." onRetry={() => void query.refetch()} />
    )
  const current = query.data.find((entry) => Number(entry.revision) === rule.revision)
  const previous = query.data.find((entry) => Number(entry.revision) === rule.revision - 1)
  const before = previous?.definition?.field_mapping ?? {}
  const after = current?.definition?.field_mapping ?? {}
  const changedColumns = Object.keys(after)
    .filter((key) => after[key] !== before[key])
    .map((key) => after[key])
  const removedColumns = Object.keys(before)
    .filter((key) => !(key in after))
    .map((key) => before[key])
  return (
    <div className="space-y-3 border-t pt-3 text-sm">
      <p>Cột nguồn bổ sung hoặc thay đổi · {changedColumns.join(', ') || 'Không có'}</p>
      {removedColumns.length > 0 && <p>Cột nguồn bỏ khỏi quy tắc · {removedColumns.join(', ')}</p>}
      {!current?.evidence && (
        <p className="text-muted-foreground">Chưa có căn cứ kiểm tra đính kèm.</p>
      )}
      <ol className="space-y-2">
        {query.data
          .slice()
          .reverse()
          .map((item) => (
            <li key={item.revision} className="rounded-md bg-muted/50 p-2">
              <p>
                Phiên bản {item.revision} · {revisionStatus[item.status] ?? 'Đã ghi nhận'} ·{' '}
                {formatDateTime(item.revoked_at ?? item.approved_at ?? item.created_at)}
              </p>
              {item.evidence && <p>Căn cứ quyết định · {item.evidence}</p>}
              {item.revocation_reason && <p>Lý do thu hồi quyết định · {item.revocation_reason}</p>}
            </li>
          ))}
      </ol>
    </div>
  )
}

export function ApprovalOverviewView() {
  const [offset, setOffset] = useState(0)
  const [opened, setOpened] = useState<string>()
  const query = useQuery({
    queryKey: ['approval-overview', offset, 20],
    queryFn: () => API_GetApprovalOverview(offset),
    refetchInterval: 15000,
  })
  return (
    <div className="space-y-4">
      <PageHeader
        icon={<ClipboardCheck />}
        title="Quản lý phê duyệt"
        breadcrumb={['Quản trị dữ liệu', 'Quản lý phê duyệt']}
      />
      <Card
        title="Quy tắc xử lý"
        right={
          <Link
            className="text-sm font-medium text-primary underline"
            href="/data/profiles?tab=profiles"
          >
            Mở cấu hình
          </Link>
        }
      >
        {query.isPending ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState
            message="Không thể tải tình trạng phê duyệt."
            onRetry={() => void query.refetch()}
          />
        ) : !query.data.items.length ? (
          <EmptyState title="Chưa có quy tắc đã lưu để theo dõi" />
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {query.data.pending} quy tắc chờ phê duyệt
            </p>
            <ul className="divide-y">
              {query.data.items.map((rule) => (
                <li key={rule.profile_id} className="space-y-3 py-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="font-semibold">
                        {rule.dataset_name ?? 'Bộ dữ liệu chưa đủ điều kiện'}
                      </h3>
                      <p>
                        {DATA_DOMAINS.find(({ value }) => value === rule.domain)?.label} · Phiên bản{' '}
                        {rule.revision} · {statuses[rule.status]}
                      </p>
                      <p className="text-muted-foreground">
                        Người có quyền phê duyệt ·{' '}
                        {rule.approvers.join(', ') || 'Chưa có người được cấp quyền hiệu lực'}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      aria-expanded={opened === rule.profile_id}
                      onClick={() =>
                        setOpened(opened === rule.profile_id ? undefined : rule.profile_id)
                      }
                    >
                      Lịch sử phiên bản
                    </Button>
                  </div>
                  {opened === rule.profile_id && <RuleHistory rule={rule} />}
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={offset === 0}
                onClick={() => setOffset(offset - 20)}
              >
                Trang trước
              </Button>
              <Button
                variant="outline"
                disabled={offset + 20 >= query.data.total}
                onClick={() => setOffset(offset + 20)}
              >
                Trang sau
              </Button>
            </div>
          </div>
        )}
      </Card>
      <DomainOwners />
    </div>
  )
}
