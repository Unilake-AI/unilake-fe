'use client'

import type { ReactNode } from 'react'

import { Info } from 'lucide-react'

import type { AvailabilityStatus, ManagerMetricValue } from '@/api/manager/analytics'
import { formatNumber } from '@/components/page/page-parts'

const AVAILABILITY_TEXT: Record<Exclude<AvailabilityStatus, 'AVAILABLE'>, string> = {
  NO_DATA: 'Chưa có dữ liệu',
  NOT_EVALUATED: 'Chưa đánh giá',
  UNSUPPORTED_API: 'Chưa hỗ trợ',
  UNPUBLISHED: 'Chưa xuất bản',
}

export function formatMetricDisplay(metric: ManagerMetricValue | undefined): string {
  if (!metric) return '—'
  if (metric.availability_status !== 'AVAILABLE' || metric.value == null) {
    return metric.availability_status === 'AVAILABLE'
      ? 'Chưa có dữ liệu'
      : AVAILABILITY_TEXT[metric.availability_status]
  }
  const formatted = formatNumber(metric.value)
  return metric.unit_label === '%' ? `${formatted}%` : formatted
}

export function MetricValue({
  metric,
  fallbackText = 'Chưa có dữ liệu',
}: {
  metric?: ManagerMetricValue
  fallbackText?: string
}) {
  if (!metric) {
    return <span className="text-sm font-medium text-slate-400">{fallbackText}</span>
  }

  if (metric.availability_status !== 'AVAILABLE' || metric.value == null) {
    const label =
      metric.availability_status === 'AVAILABLE'
        ? fallbackText
        : AVAILABILITY_TEXT[metric.availability_status]
    return (
      <span className="text-sm font-medium text-slate-500" title={metric.note ?? undefined}>
        {label}
      </span>
    )
  }

  return (
    <span className="flex items-baseline gap-1.5">
      <strong className="text-2xl font-bold tabular-nums text-[#172033]">
        {formatNumber(metric.value)}
      </strong>
      {metric.unit_label && (
        <span className="text-xs font-medium text-slate-500">{metric.unit_label}</span>
      )}
    </span>
  )
}

export function ManagerKpiCard({
  metric,
  fallbackTitle,
  icon,
}: {
  metric?: ManagerMetricValue
  fallbackTitle: string
  icon?: ReactNode
}) {
  const title = metric?.business_label || fallbackTitle
  const definition = metric?.business_definition || metric?.note

  return (
    <div
      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5"
      title={definition ?? undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-600">{title}</span>
        <span className="flex items-center gap-1 text-slate-400">
          {definition && (
            <span title={definition} aria-label={`Định nghĩa: ${definition}`}>
              <Info className="size-3.5" aria-hidden="true" />
            </span>
          )}
          {icon}
        </span>
      </div>
      <div>
        <MetricValue metric={metric} />
      </div>
    </div>
  )
}
