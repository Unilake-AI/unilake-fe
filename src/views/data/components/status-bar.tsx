'use client'

import { chartValue } from '@/components/charts/chart-format'
import { ChartValuesTable } from '@/components/charts/dashboard-charts'
import { Skeleton } from '@/components/ui/skeleton'

export interface StatusBarSegment {
  key: string
  label: string
  count: number
  barClass: string
  dotClass: string
}

export interface StatusBarProps {
  segments: StatusBarSegment[]
  total: number
  loading?: boolean
}

export function StatusBar({ segments, total, loading = false }: StatusBarProps) {
  if (loading) {
    return (
      <div className="space-y-3" role="status">
        <span className="sr-only">Đang tải phân bố trạng thái…</span>
        <Skeleton className="h-3 w-full rounded-full" />
        <div className="flex flex-wrap gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
    )
  }

  const complete =
    total > 0 &&
    Number.isFinite(total) &&
    segments.every(({ count }) => Number.isFinite(count) && count >= 0) &&
    segments.reduce((sum, segment) => sum + segment.count, 0) === total

  if (!complete) {
    return (
      <ChartValuesTable
        points={segments.map(({ count, ...segment }) => ({ ...segment, value: count }))}
        unit="lượt"
        label="Trạng thái"
      />
    )
  }

  return (
    <div className="space-y-3">
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label="Phân bố trạng thái nạp dữ liệu"
      >
        {segments.map((segment) => {
          if (segment.count <= 0) return null
          const widthPercent = (segment.count / total) * 100
          return (
            <div
              key={segment.key}
              className={`h-full motion-safe:transition-[width] motion-safe:duration-500 ${segment.barClass}`}
              style={{ width: `${widthPercent}%` }}
              title={`${segment.label}: ${chartValue(segment.count, 'lượt')} (${chartValue(widthPercent, '%')})`}
            />
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        {segments.map((segment) => (
          <div key={segment.key} className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className={`size-2 shrink-0 rounded-full ${segment.dotClass}`}
              aria-hidden="true"
            />
            <span>{segment.label}:</span>
            <span className="font-semibold tabular-nums text-foreground">
              {chartValue(segment.count, '')} · {chartValue((segment.count / total) * 100, '%')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
