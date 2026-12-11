'use client'

import type { AvailabilityStatus } from '@/api/manager/analytics'
import type { StatChart, StatChartPoint } from '@/api/shared/stats'
import { EmptyState } from '@/components/page/page-parts'

import { ChartCard } from './chart-card'
import { orderedPeriods } from './chart-format'
import { ComparisonChart, DistributionChart, TrendChart } from './dashboard-charts'

import type { DashboardPoint } from './dashboard-charts'

export const STAT_AVAILABILITY_TEXT: Record<Exclude<AvailabilityStatus, 'AVAILABLE'>, string> = {
  NO_DATA: 'Chưa có dữ liệu',
  NOT_EVALUATED: 'Chưa đánh giá',
  UNSUPPORTED_API: 'Chưa hỗ trợ',
  UNPUBLISHED: 'Chưa công bố',
}

export type StatChartVariant = 'donut' | 'column' | 'horizontal' | 'trend'

function defaultVariant(chart: StatChart | undefined): StatChartVariant {
  if (chart?.chart_type === 'donut') return 'donut'
  if (chart?.chart_type === 'line') return 'trend'
  return 'column'
}

/**
 * Vẽ một `StatChart` của API `/stats` bằng các biểu đồ dùng chung của dự án.
 * Biểu đồ chưa đủ nguồn (`NOT_EVALUATED`, `NO_DATA`…) hiện lời giải thích thay vì số 0.
 */
export function StatChartCard({
  chart,
  title,
  variant,
  loading,
  onRetry,
  retrying,
  labelOf,
  detailOf,
  limit,
  centerLabel,
  className,
}: {
  chart?: StatChart
  /** Tiêu đề thay cho `chart.title` của BE. */
  title?: string
  variant?: StatChartVariant
  loading?: boolean
  /** Truyền khi lỗi tải dữ liệu: thẻ hiện lỗi và nút thử lại. */
  onRetry?: () => void
  retrying?: boolean
  labelOf?: (point: StatChartPoint) => string
  detailOf?: (point: StatChartPoint) => string | undefined
  /** Chỉ vẽ `limit` nhóm đầu tiên (BE đã sắp xếp giảm dần). */
  limit?: number
  centerLabel?: string
  className?: string
}) {
  const heading = title ?? chart?.title ?? 'Biểu đồ'
  const unit = chart?.unit_label ?? ''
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
  const allPoints: DashboardPoint[] = chart.items.map((point) => ({
    key: point.key,
    label: labelOf?.(point) ?? point.label,
    value: point.value,
    detail: detailOf?.(point),
  }))
  const points = limit ? allPoints.slice(0, limit) : allPoints
  const hasValue = points.some((point) => point.value != null && point.value > 0)
  const available = chart.availability_status === 'AVAILABLE' && points.length > 0

  return (
    <ChartCard title={heading} subtitle={unit} className={className}>
      {!available || (!hasValue && kind !== 'column' && kind !== 'horizontal') ? (
        <EmptyState
          title={
            chart.availability_status === 'AVAILABLE'
              ? 'Chưa có dữ liệu'
              : STAT_AVAILABILITY_TEXT[chart.availability_status]
          }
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
          {limit && allPoints.length > limit && (
            <p className="text-xs text-muted-foreground">
              Hiển thị {limit}/{allPoints.length} nhóm có số lượng lớn nhất.
            </p>
          )}
          {chart.note && <p className="text-xs text-muted-foreground">{chart.note}</p>}
        </div>
      )}
    </ChartCard>
  )
}
