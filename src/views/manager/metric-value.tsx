'use client'

import type { ReactNode } from 'react'

import { Info } from 'lucide-react'

import type { AvailabilityStatus, ManagerMetricValue } from '@/api/manager/analytics'
import { KpiItem } from '@/components/page/kpi-strip'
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

  const available = metric?.availability_status === 'AVAILABLE' && metric.value != null
  const display = formatMetricDisplay(metric)
  return (
    <KpiItem
      label={title}
      title={definition ?? undefined}
      value={
        available ? (
          formatNumber(metric.value)
        ) : (
          <span className="text-xs font-medium text-muted-foreground">
            {display === '—' ? 'Chưa có dữ liệu' : display}
          </span>
        )
      }
      subtitle={available ? metric.unit_label : undefined}
      icon={
        icon || definition ? (
          <span className="flex items-center gap-1 [&>svg]:size-3.5" aria-hidden="true">
            {definition && <Info className="size-3" />}
            {icon}
          </span>
        ) : undefined
      }
    />
  )
}
