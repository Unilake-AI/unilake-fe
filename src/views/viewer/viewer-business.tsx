'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'

import { getApiErrorMessage } from '@/api/http'
import type { DomainName, ManagerChart, ManagerMetricValue } from '@/api/manager/analytics'
import { API_ViewerDomainDashboard } from '@/api/viewer'
import { ChartCard } from '@/components/charts/chart-card'
import { ComparisonChart } from '@/components/charts/dashboard-charts'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiStrip, KpiStripSkeleton } from '@/components/page/kpi-strip'
import { Button, ErrorState, formatDateTime } from '@/components/page/page-parts'
import { ManagerKpiCard, formatMetricDisplay } from '@/views/manager/metric-value'

import { labelDomain } from './viewer-parts'

/**
 * Chỉ số điều hành Ban Giám hiệu cần nhìn đầu tiên cho mỗi phân hệ, theo thứ tự ưu tiên.
 * Số liệu lấy từ dữ liệu nghiệp vụ toàn trường (mọi phòng ban), không phải số liệu kỹ thuật
 * của pipeline.
 */
export const EXECUTIVE_METRICS: Record<DomainName, { key: string; fallback: string }[]> = {
  admissions: [
    { key: 'total_applications', fallback: 'Hồ sơ xét tuyển' },
    { key: 'admitted_count', fallback: 'Trúng tuyển' },
    { key: 'confirmed_count', fallback: 'Xác nhận nhập học' },
    { key: 'acceptance_rate', fallback: 'Tỷ lệ trúng tuyển' },
  ],
  academic: [
    { key: 'active_students', fallback: 'Sinh viên đang học' },
    { key: 'total_classes', fallback: 'Lớp học phần' },
    { key: 'pass_rate', fallback: 'Tỷ lệ học phần đạt' },
    { key: 'grade_completion_rate', fallback: 'Tiến độ có kết quả' },
  ],
  hr: [
    { key: 'active_employees', fallback: 'Nhân sự đang công tác' },
    { key: 'total_lecturers', fallback: 'Giảng viên' },
    { key: 'unique_employees', fallback: 'Tổng nhân sự' },
    { key: 'total_departments', fallback: 'Đơn vị công tác' },
  ],
}

export function pickMetric(metrics: ManagerMetricValue[], key: string) {
  return metrics.find((metric) => metric.metric_key === key)
}

export function useViewerDashboard(domain: DomainName, filters: Record<string, string> = {}) {
  return useQuery({
    queryKey: ['viewer', 'domains', domain, 'dashboard', filters],
    queryFn: () => API_ViewerDomainDashboard(domain, filters),
    placeholderData: (previous) => previous,
  })
}

/** Thẻ một phân hệ trên trang tổng quan: bốn chỉ số điều hành và mốc cập nhật. */
function ChartBlock({ chart }: { chart: ManagerChart }) {
  return (
    <ChartCard
      title={chart.label}
      subtitle={chart.unit_label}
      empty={!chart.items.length ? 'Chưa có số liệu.' : undefined}
    >
      <ComparisonChart points={chart.items} unit={chart.unit_label} orientation="horizontal" />
    </ChartCard>
  )
}

/** Khối chỉ số nghiệp vụ toàn trường của một phân hệ, có bộ lọc và các biểu đồ phân bổ. */
export function DomainBusinessSection({ domain }: { domain: DomainName }) {
  const [filters, setFilters] = useState<Record<string, string>>({})
  const query = useViewerDashboard(domain, filters)
  const dashboard = query.data
  const metrics = dashboard?.metrics ?? []
  const headline = EXECUTIVE_METRICS[domain].map((item) => item.key)
  const others = metrics.filter((metric) => !headline.includes(metric.metric_key))
  const charts = (dashboard?.charts ?? []).filter((chart) => chart.items.length > 0)

  function changeFilter(key: string, value: string) {
    setFilters((previous) => {
      const next = { ...previous }
      if (value) next[key] = value
      else delete next[key]
      return next
    })
  }

  if (query.isPending) {
    return <KpiStripSkeleton label="Đang tải chỉ số nghiệp vụ" />
  }
  if (query.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, 'Không thể tải chỉ số nghiệp vụ toàn trường.')}
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (!dashboard) return null

  return (
    <div aria-busy={query.isFetching} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Chỉ số {labelDomain(domain)} toàn trường
          </h2>
          <p className="text-xs text-slate-500">
            {dashboard.data_freshness
              ? `Số liệu cập nhật ${formatDateTime(dashboard.data_freshness)}`
              : 'Chưa có mốc cập nhật số liệu'}
          </p>
        </div>
        {dashboard.filters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {dashboard.filters.slice(0, 3).map((group) => (
              <select
                key={group.key}
                aria-label={group.label}
                className={filterControlClassName}
                value={filters[group.key] ?? ''}
                onChange={(event) => changeFilter(group.key, event.target.value)}
              >
                <option value="">{group.label}</option>
                {group.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label || option.value}
                  </option>
                ))}
              </select>
            ))}
            {Object.keys(filters).length > 0 && (
              <Button variant="outline" onClick={() => setFilters({})}>
                Xóa lọc
              </Button>
            )}
          </div>
        )}
      </div>

      <KpiStrip label={`Chỉ số chính ${labelDomain(domain)}`}>
        {EXECUTIVE_METRICS[domain].map((item) => (
          <ManagerKpiCard
            key={item.key}
            metric={pickMetric(metrics, item.key)}
            fallbackTitle={item.fallback}
          />
        ))}
      </KpiStrip>

      {others.length > 0 && (
        <dl className="shadow-xs grid gap-3 rounded-xl border border-slate-200/90 bg-white p-4 sm:grid-cols-3 lg:grid-cols-4">
          {others.map((metric) => (
            <div key={metric.metric_key} title={metric.business_definition}>
              <dt className="text-xs text-slate-500">{metric.business_label}</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                {formatMetricDisplay(metric)}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {charts.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {charts.map((chart) => (
            <ChartBlock key={chart.chart_id} chart={chart} />
          ))}
        </div>
      )}
    </div>
  )
}
