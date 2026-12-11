'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'

import { getAuditSummary, listAuditTimeline } from '@/api/admin/audit'
import type { AuditEntry, AuditKind } from '@/api/admin/audit'
import { listDomainOwnerAuditEvents } from '@/api/admin/client'
import { getApiErrorMessage } from '@/api/http'
import { Card, EmptyState, PageHeader, Tag } from '@/components/page/page-parts'
import { Conclusion } from '@/components/page/status-parts'
import { Button } from '@/components/ui/button'

type Tab = AuditKind | 'approvals'

const PAGE_SIZE = 20

const DOMAIN_NAMES: Record<string, string> = {
  hr: 'Phòng Nhân sự',
  academic: 'Phòng Đào tạo',
  admissions: 'Phòng Tuyển sinh',
}

const TABS: { value: Tab; label: string; hint: string }[] = [
  {
    value: 'changes',
    label: 'Thay đổi tài khoản',
    hint: 'Tạo tài khoản, đổi vai trò, khóa/mở khóa, gắn hồ sơ và phân công phòng ban.',
  },
  {
    value: 'approvals',
    label: 'Quyền phê duyệt',
    hint: 'Cấp và thu hồi quyền phê duyệt dữ liệu của trưởng phòng.',
  },
  {
    value: 'rejected',
    label: 'Bị từ chối',
    hint: 'Thao tác không thực hiện được và lý do.',
  },
  { value: 'logins', label: 'Đăng nhập', hint: 'Ai đăng nhập, lúc nào, bằng thiết bị gì.' },
]

/** "11/12/2026 15:53" theo giờ Việt Nam. */
export function formatLogTime(value: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(value))
      .map((part) => [part.type, part.value])
  )
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`
}

async function approvalEntries(offset: number): Promise<AuditEntry[]> {
  const events = await listDomainOwnerAuditEvents(offset, PAGE_SIZE, true)
  return events.map((event) => {
    const department = DOMAIN_NAMES[event.domain] ?? event.domain
    const person = event.user_name ?? `tài khoản #${event.user_id}`
    const granted = event.action === 'GRANTED'
    return {
      id: `${event.action}-${event.grant_id}`,
      occurred_at: event.occurred_at,
      actor: event.actor_name ?? `#${event.actor_id}`,
      action: event.action,
      action_label: granted ? 'Cấp quyền phê duyệt' : 'Thu hồi quyền phê duyệt',
      summary: `${granted ? 'Cấp' : 'Thu hồi'} quyền phê duyệt dữ liệu ${department} ${
        granted ? 'cho' : 'của'
      } ${person}${event.reason ? `. Lý do: ${event.reason}` : ''}`,
      outcome: 'SUCCESS',
      reason: null,
    }
  })
}

export function LogsView() {
  const [tab, setTab] = useState<Tab>('changes')
  const [offset, setOffset] = useState(0)
  const summary = useQuery({ queryKey: ['admin', 'audit-summary'], queryFn: getAuditSummary })
  const events = useQuery({
    queryKey: ['admin', 'audit-timeline', tab, offset],
    queryFn: () =>
      tab === 'approvals' ? approvalEntries(offset) : listAuditTimeline(tab, offset, PAGE_SIZE),
  })
  const current = TABS.find((item) => item.value === tab) ?? TABS[0]!

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<ScrollText />}
        title="Nhật ký hệ thống"
        breadcrumb={['Quản trị hệ thống', 'Nhật ký hệ thống']}
        description="Ai đã làm gì với tài khoản và quyền truy cập, để tra lại khi có thắc mắc."
      />

      {summary.data && (
        <section
          className={`rounded-lg border px-4 py-3 ${
            summary.data.rejected
              ? 'border-amber-200 bg-amber-50'
              : 'border-emerald-200 bg-emerald-50'
          }`}
          data-testid="audit-summary"
        >
          <Conclusion healthy={summary.data.rejected === 0}>{summary.data.conclusion}</Conclusion>
        </section>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Loại nhật ký">
        {TABS.map((item) => (
          <Button
            key={item.value}
            size="sm"
            variant={tab === item.value ? 'default' : 'outline'}
            aria-pressed={tab === item.value}
            onClick={() => {
              setTab(item.value)
              setOffset(0)
            }}
          >
            {item.label}
            {item.value === 'rejected' && summary.data?.rejected
              ? ` (${summary.data.rejected})`
              : ''}
          </Button>
        ))}
      </div>

      <Card title={current.label} subtitle={current.hint}>
        {events.isPending && (
          <p role="status" className="py-6 text-center text-sm text-slate-500">
            Đang tải nhật ký…
          </p>
        )}
        {events.isError && (
          <p role="alert" className="text-sm text-rose-700">
            {getApiErrorMessage(events.error, 'Không thể tải nhật ký.')}
          </p>
        )}
        {events.data?.length === 0 && (
          <EmptyState
            title={tab === 'rejected' ? 'Không có thao tác nào bị từ chối' : 'Chưa có sự kiện'}
          />
        )}
        {events.data && events.data.length > 0 && (
          <ul className="divide-y divide-slate-100" data-testid="audit-list">
            {events.data.map((event) => (
              <li key={event.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-4">
                <time
                  dateTime={event.occurred_at}
                  className="shrink-0 text-xs tabular-nums text-slate-500 sm:w-32 sm:pt-0.5"
                >
                  {formatLogTime(event.occurred_at)}
                </time>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-900">{event.summary}</p>
                  {tab !== 'logins' && (
                    <p className="mt-0.5 text-xs text-slate-500">Người thực hiện: {event.actor}</p>
                  )}
                  {event.outcome === 'REJECTED' && (
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-700">
                      <Tag tone="rose">Bị từ chối</Tag>
                      {event.reason && <span>Lý do: {event.reason}</span>}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-slate-500">Trang {offset / PAGE_SIZE + 1}</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={offset === 0}
              onClick={() => setOffset(offset - PAGE_SIZE)}
            >
              Trang trước
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={events.data?.length !== PAGE_SIZE}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Trang sau
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
