'use client'

import type { ReactNode } from 'react'

import { AlertCircle, Database, Lock, ShieldAlert } from 'lucide-react'

import type { AvailabilityStatus } from '@/api/manager/analytics'
import { Card } from '@/components/page/page-parts'

export const AVAILABILITY_LABELS: Record<Exclude<AvailabilityStatus, 'AVAILABLE'>, string> = {
  NO_DATA: 'Chưa có dữ liệu',
  NOT_EVALUATED: 'Chưa đánh giá',
  UNSUPPORTED_API: 'Chưa hỗ trợ',
  UNPUBLISHED: 'Chưa xuất bản',
}

export function MetricAvailabilityState({
  status,
  reason,
  compact = false,
}: {
  status: AvailabilityStatus
  reason?: string | null
  compact?: boolean
}) {
  if (status === 'AVAILABLE') return null

  const label = AVAILABILITY_LABELS[status]
  const Icon =
    status === 'UNSUPPORTED_API'
      ? Database
      : status === 'UNPUBLISHED'
        ? Lock
        : status === 'NOT_EVALUATED'
          ? ShieldAlert
          : AlertCircle

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B]"
        title={reason ?? undefined}
      >
        <Icon className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <span>{label}</span>
      </span>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-slate-50/80 px-4 py-6 text-center">
      <Icon className="size-6 text-slate-300" aria-hidden="true" />
      <p className="text-xs font-semibold text-slate-600">{label}</p>
      {reason && <p className="max-w-xs text-xs text-[#64748B]">{reason}</p>}
    </div>
  )
}

export function CompactChartCard({
  title,
  right,
  availability = 'AVAILABLE',
  emptyReason,
  children,
}: {
  title: string
  right?: ReactNode
  availability?: AvailabilityStatus
  emptyReason?: string | null
  children: ReactNode
}) {
  return (
    <Card title={title} right={right} className="shadow-xs flex h-full flex-col rounded-[12px] border-slate-200">
      <div className="flex flex-1 flex-col justify-between p-4">
        {availability !== 'AVAILABLE' ? (
          <MetricAvailabilityState status={availability} reason={emptyReason} />
        ) : (
          children
        )}
      </div>
    </Card>
  )
}
