'use client'

import type { ReactNode } from 'react'

import type { StatKpiCard } from '@/api/shared/stats'
import { KpiItem } from '@/components/page/kpi-strip'
import { formatNumber } from '@/components/page/page-parts'

import { STAT_AVAILABILITY_TEXT } from './stat-chart-card'

function isPercent(kpi: StatKpiCard) {
  return kpi.unit_label === '%'
}

/** Một ô KPI của API `/stats`: tỷ lệ kèm "x/y", chỉ số chưa đánh giá hiện chữ thay vì 0. */
export function StatKpiItem({
  kpi,
  label,
  icon,
  href,
  loading,
  tone,
}: {
  kpi?: StatKpiCard
  /** Nhãn thay cho `kpi.label` của BE. */
  label: string
  icon?: ReactNode
  href?: string
  loading?: boolean
  tone?: 'default' | 'success' | 'danger' | 'warning'
}) {
  const available = kpi?.availability_status === 'AVAILABLE' && kpi.value != null
  const ratio =
    kpi?.numerator != null && kpi.denominator != null
      ? `${formatNumber(kpi.numerator)}/${formatNumber(kpi.denominator)}`
      : undefined
  return (
    <KpiItem
      label={label}
      title={kpi?.note ?? kpi?.label}
      icon={icon}
      href={available ? href : undefined}
      loading={loading}
      tone={available ? tone : 'default'}
      value={
        available ? (
          `${formatNumber(kpi.value)}${isPercent(kpi) ? '%' : ''}`
        ) : (
          <span className="text-xs font-medium text-muted-foreground">
            {kpi && kpi.availability_status !== 'AVAILABLE'
              ? STAT_AVAILABILITY_TEXT[kpi.availability_status]
              : 'Chưa có dữ liệu'}
          </span>
        )
      }
      subtitle={available ? (ratio ?? (isPercent(kpi) ? undefined : kpi.unit_label)) : undefined}
    />
  )
}
