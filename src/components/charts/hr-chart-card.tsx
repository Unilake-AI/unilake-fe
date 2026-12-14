'use client'

import type { HrAvailability, HrChart, HrChartItem } from '@/api/shared/hr-dashboard'
import { EmptyState, formatNumber } from '@/components/page/page-parts'

import { ChartCard } from './chart-card'
import { orderedPeriods } from './chart-format'
import { ComparisonChart, DistributionChart, TrendChart } from './dashboard-charts'

import type { DashboardPoint } from './dashboard-charts'

export const HR_AVAILABILITY_TEXT: Record<Exclude<HrAvailability, 'AVAILABLE'>, string> = {
  NO_DATA: 'Chưa có dữ liệu',
  NOT_EVALUATED: 'Chưa đánh giá',
}

export type HrChartVariant = 'donut' | 'column' | 'horizontal' | 'trend'

function defaultVariant(chart: HrChart | undefined): HrChartVariant {
  if (chart?.chart_type === 'donut') return 'donut'
  if (chart?.chart_type === 'line') return 'trend'
  return 'column'
}

function detail(item: HrChartItem) {
  const parts = item.share_pct != null ? [`Chiếm ${formatNumber(item.share_pct)}%`] : []
  if (typeof item.extra.assignments === 'number') {
    parts.push(`${formatNumber(item.extra.assignments)} phân công đang hiệu lực`)
  }
  return parts.join(' · ') || undefined
}

/**
 * Vẽ một biểu đồ của dashboard nhân sự bằng các biểu đồ dùng chung của dự án.
 * Biểu đồ chưa đủ nguồn hiện lời giải thích của BE thay vì các cột 0.
 */
export function HrChartCard({
  chart,
  title,
  variant,
  loading,
  onRetry,
  retrying,
  centerLabel,
  className,
}: {
  chart?: HrChart
  /** Tiêu đề thay cho `chart.title` của BE. */
  title?: string
  variant?: HrChartVariant
  loading?: boolean
  /** Truyền khi lỗi tải dữ liệu: thẻ hiện lỗi và nút thử lại. */
  onRetry?: () => void
  retrying?: boolean
  centerLabel?: string
  className?: string
}) {
  const heading = title ?? chart?.title ?? 'Biểu đồ'
  if (loading || onRetry || !chart) {
    return (
      <ChartCard
        title={heading}
        className={className}
        loading={loading}
        onRetry={onRetry}
        retrying={retrying}
        empty={!loading && !onRetry ? 'Chưa có dữ liệu' : undefined}
      />
    )
  }

  const kind = variant ?? defaultVariant(chart)
  const unit = chart.unit_label
  const points: DashboardPoint[] = chart.items.map((item) => ({
    key: item.key,
    label: item.label,
    value: item.value,
    detail: detail(item),
  }))

  return (
    <ChartCard title={heading} subtitle={chart.description} className={className}>
      {chart.availability_status !== 'AVAILABLE' ? (
        <EmptyState
          title={HR_AVAILABILITY_TEXT[chart.availability_status]}
          description={chart.note ?? undefined}
        />
      ) : (
        <div className="space-y-2">
          {kind === 'donut' ? (
            <DistributionChart points={points} unit={unit} centerLabel={centerLabel} />
          ) : kind === 'trend' ? (
            <TrendChart
              points={orderedPeriods(points, (point) => point.label) ?? points}
              unit={unit}
              area
            />
          ) : (
            <ComparisonChart
              points={points}
              unit={unit}
              orientation={kind === 'horizontal' ? 'horizontal' : 'column'}
            />
          )}
          {chart.note && <p className="text-xs text-muted-foreground">{chart.note}</p>}
        </div>
      )}
    </ChartCard>
  )
}
