'use client'

import Link from 'next/link'

import { staffBusinessHref } from '@/api/staff/dashboard'
import type { StaffDashboard } from '@/api/staff/dashboard'
import { ChartCard } from '@/components/charts/chart-card'
import { chartValue, orderedPeriods } from '@/components/charts/chart-format'
import { ComparisonChart, TrendChart } from '@/components/charts/dashboard-charts'

const BUSINESS_LABELS: Record<string, string> = {
  ACTIVE: 'Đang công tác',
  INACTIVE: 'Ngừng công tác',
  RESIGNED: 'Đã thôi việc',
  RETIRED: 'Đã nghỉ hưu',
  APPLIED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  ACCEPTED: 'Trúng tuyển',
  REJECTED: 'Không trúng tuyển',
  WITHDRAWN: 'Đã rút hồ sơ',
}

function pointLabel(raw: string | null) {
  if (!raw) return 'Chưa phân loại'
  return BUSINESS_LABELS[raw] ?? raw
}

export function StaffAnalyticsCharts({
  domain,
  charts,
}: {
  domain: string
  charts: StaffDashboard['charts']
}) {
  if (!charts.length) return null

  return (
    <div className={charts.length === 1 ? 'w-full min-w-0' : 'grid gap-4 md:grid-cols-2'}>
      {charts.map((chart) => {
        const points = chart.points.map((point) => ({ ...point, label: pointLabel(point.label) }))
        const isTrend = /(?:^|_)trend(?:_|$)/.test(chart.key ?? chart.id ?? '')
        const periods = isTrend ? orderedPeriods(points, (point) => point.label) : null
        const detailPoints = isTrend ? (periods ?? points) : points.slice(0, 5)

        return (
          <ChartCard
            key={chart.key ?? chart.id ?? chart.label}
            title={chart.label}
            subtitle={chart.unit}
            empty={!points.length ? 'Chưa có dữ liệu phù hợp' : undefined}
          >
            {points.length > 1 &&
              (periods ? (
                <TrendChart points={periods} unit={chart.unit} />
              ) : (
                !isTrend && <ComparisonChart points={points} unit={chart.unit} />
              ))}
            <ul className="max-h-64 space-y-1 overflow-auto text-xs">
              {detailPoints.map((point, index) => (
                <li key={index}>
                  <Link
                    href={staffBusinessHref(domain, point.drilldown)}
                    className="flex items-start justify-between gap-3 rounded-md bg-muted/55 px-2.5 py-2 hover:bg-muted"
                  >
                    <span className="min-w-0 break-words font-medium">{point.label}</span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {chartValue(point.value, chart.unit)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </ChartCard>
        )
      })}
    </div>
  )
}
