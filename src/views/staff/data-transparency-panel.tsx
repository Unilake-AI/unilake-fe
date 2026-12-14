'use client'

import { CheckCircle2, Clock, Database, ShieldCheck } from 'lucide-react'

import type { StaffDashboard } from '@/api/staff/dashboard'
import { formatDateTime } from '@/components/page/page-parts'

export function DataTransparencyPanel({ dashboard }: { dashboard: StaffDashboard | undefined }) {
  if (!dashboard) return null

  const availableCount = dashboard.metrics.filter(({ state }) => state === 'AVAILABLE').length
  const latestUpdate = dashboard.metrics
    .map(({ updated_at }) => updated_at)
    .filter((date): date is string => Boolean(date))
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .at(-1)

  return (
    <dl className="grid gap-3 rounded-lg border bg-card px-4 py-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
      <div>
        <dt className="flex items-center gap-2 text-muted-foreground">
          <Database className="size-4" aria-hidden="true" />
          Nguồn chỉ số
        </dt>
        <dd className="mt-1 font-medium">Kho dữ liệu nghiệp vụ</dd>
      </div>
      <div>
        <dt className="flex items-center gap-2 text-muted-foreground">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Chỉ số sẵn sàng
        </dt>
        <dd className="mt-1 font-medium tabular-nums">
          {availableCount} / {dashboard.metrics.length}
        </dd>
      </div>
      <div>
        <dt className="flex items-center gap-2 text-muted-foreground">
          <Clock className="size-4" aria-hidden="true" />
          Cập nhật chỉ số gần nhất
        </dt>
        <dd className="mt-1 font-medium">
          {latestUpdate ? formatDateTime(latestUpdate) : 'Chưa ghi nhận thời điểm'}
        </dd>
      </div>
      <div>
        <dt className="flex items-center gap-2 text-muted-foreground">
          <ShieldCheck className="size-4" aria-hidden="true" />
          Chất lượng cấp bộ dữ liệu
        </dt>
        <dd className="mt-1 font-medium">Chưa có kết quả đánh giá tổng hợp</dd>
      </div>
    </dl>
  )
}
