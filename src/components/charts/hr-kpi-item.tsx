'use client'

import type { ReactNode } from 'react'

import type { HrKpi } from '@/api/shared/hr-dashboard'
import { KpiItem } from '@/components/page/kpi-strip'
import { formatNumber } from '@/components/page/page-parts'

import { HR_AVAILABILITY_TEXT } from './hr-chart-card'

/**
 * Một ô KPI của dashboard nhân sự: tỷ lệ kèm "x/y", chỉ số chưa đánh giá hiện chữ thay vì 0.
 * Rê chuột để xem cách tính (`description`) và ghi chú (`note`).
 */
export function HrKpiItem({
  kpi,
  label,
  icon,
  href,
  loading,
  tone,
}: {
  kpi?: HrKpi
  /** Nhãn thay cho `kpi.label` của BE. */
  label?: string
  icon?: ReactNode
  href?: string
  loading?: boolean
  tone?: 'default' | 'success' | 'danger' | 'warning'
}) {
  const available = kpi?.availability_status === 'AVAILABLE' && kpi.value != null
  const percent = kpi?.unit_label === '%'
  const ratio =
    kpi?.numerator != null && kpi.denominator != null
      ? `${formatNumber(kpi.numerator)}/${formatNumber(kpi.denominator)}`
      : undefined
  return (
    <KpiItem
      label={label ?? kpi?.label ?? ''}
      title={[kpi?.description, kpi?.note].filter(Boolean).join('\n') || undefined}
      icon={icon}
      href={available ? href : undefined}
      loading={loading}
      tone={available && kpi.value ? tone : 'default'}
      value={
        available ? (
          `${formatNumber(kpi.value)}${percent ? '%' : ''}`
        ) : (
          <span className="text-xs font-medium text-muted-foreground">
            {kpi && kpi.availability_status !== 'AVAILABLE'
              ? HR_AVAILABILITY_TEXT[kpi.availability_status]
              : 'Chưa có dữ liệu'}
          </span>
        )
      }
      subtitle={available ? (ratio ?? (percent ? undefined : kpi.unit_label)) : undefined}
    />
  )
}
