'use client'

import { EmptyState, formatNumber } from '@/components/page/page-parts'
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

  if (total <= 0) {
    return <EmptyState title="Chưa có dữ liệu lượt nạp" />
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
              className={`h-full transition-all ${segment.barClass}`}
              style={{ width: `${widthPercent}%` }}
              title={`${segment.label}: ${formatNumber(segment.count)} (${widthPercent.toFixed(1)}%)`}
            />
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        {segments.map((segment) => (
          <div key={segment.key} className="flex items-center gap-1.5 text-muted-foreground">
            <span className={`size-2 shrink-0 rounded-full ${segment.dotClass}`} aria-hidden="true" />
            <span>{segment.label}:</span>
            <span className="font-semibold tabular-nums text-foreground">
              {formatNumber(segment.count)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
