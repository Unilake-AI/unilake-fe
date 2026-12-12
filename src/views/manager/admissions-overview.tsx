'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { AlertCircle, LayoutDashboard } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerDashboard } from '@/api/manager/analytics'
import type { BreakdownItem, ManagerMetricValue } from '@/api/manager/analytics'
import { API_ManagerIssueStats } from '@/api/manager/reports'
import { ChartCard } from '@/components/charts/chart-card'
import { chartBrand, chartStatus } from '@/components/charts/chart-format'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiStripSkeleton } from '@/components/page/kpi-strip'
import { Card, ErrorState, PageHeader, formatNumber } from '@/components/page/page-parts'
import { Conclusion, localTime } from '@/components/page/status-parts'
import { Button } from '@/components/ui/button'

import { AdmissionYearsCard, sameDateComparison } from './admission-years-chart'

/** Thứ tự cố định của trạng thái hồ sơ: màu đi theo trạng thái, không theo thứ hạng. */
export const STATUS_SERIES = [
  { key: 'confirmed', label: 'Đã xác nhận nhập học', color: chartStatus.success },
  { key: 'admitted', label: 'Trúng tuyển, chưa nhập học', color: chartBrand.medium },
  { key: 'rejected', label: 'Không trúng tuyển', color: chartStatus.error },
  { key: 'pending', label: 'Chưa có kết quả', color: chartStatus.neutral },
] as const

type StatusKey = (typeof STATUS_SERIES)[number]['key']

export interface Totals {
  applicants: number
  applications: number
  decided: number
  admitted: number
  confirmed: number
  pending: number
  /** Trúng tuyển nhưng từ chối nhập học (lấy từ số liệu theo năm). */
  declined: number
}

export interface MajorRow {
  code: string
  name: string
  total: number
  counts: Record<StatusKey, number>
}

const MAJOR_LIMIT = 12

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function pct(part: number, whole: number): string {
  if (!whole) return '—'
  return `${((part / whole) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

export function totalsFrom(metrics: ManagerMetricValue[]): Totals {
  const value = (key: string) => num(metrics.find((m) => m.metric_key === key)?.value)
  return {
    applicants: value('unique_applicants'),
    applications: value('total_applications'),
    decided: value('decided_count'),
    admitted: value('admitted_count'),
    confirmed: value('confirmed_count'),
    pending: value('pending_count'),
    declined: 0,
  }
}

export function majorRows(items: BreakdownItem[]): MajorRow[] {
  return items
    .map((item) => {
      const extra = item.extra ?? {}
      const admitted = num(extra.admitted_count)
      const confirmed = Math.min(num(extra.confirmed_count), admitted)
      return {
        code: item.key ?? item.label,
        name: item.label,
        total: item.value,
        counts: {
          confirmed,
          admitted: admitted - confirmed,
          rejected: num(extra.rejected_count),
          pending: num(extra.pending_count),
        },
      }
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'vi'))
}

/** Một câu trả lời "tình hình tuyển sinh đang thế nào" cho trưởng phòng. */
export function admissionsConclusion(
  totals: Totals,
  majors: MajorRow[],
  year: string | null = null
) {
  const { applicants, applications, decided, admitted, confirmed } = totals
  if (!applications) {
    return { healthy: false, text: 'Chưa có hồ sơ xét tuyển nào trong phạm vi đang xem.' }
  }
  const parts = [
    `${year ? `Năm ${year}: ` : ''}${formatNumber(applications)} hồ sơ của ${formatNumber(applicants)} thí sinh, vào ${formatNumber(majors.length)} ngành.`,
  ]
  if (!decided) {
    parts.push('Chưa hồ sơ nào có kết quả xét tuyển cuối.')
    return { healthy: false, text: parts.join(' ') }
  }
  parts.push(
    `Đã có kết quả ${formatNumber(decided)} hồ sơ (${pct(decided, applications)}); trúng tuyển ${formatNumber(admitted)}, trong đó ${formatNumber(confirmed)} đã xác nhận nhập học (${pct(confirmed, admitted)}).`
  )
  const waiting = Math.max(0, admitted - confirmed - totals.declined)
  if (totals.declined > 0) parts.push(`${formatNumber(totals.declined)} thí sinh từ chối nhập học.`)
  if (waiting > 0) parts.push(`Còn ${formatNumber(waiting)} thí sinh trúng tuyển chưa xác nhận.`)
  return { healthy: waiting === 0 && decided === applications, text: parts.join(' ') }
}

/** "06/2026" cho tháng, "15/06/2026" cho ngày hoặc tuần. */
export function periodLabel(isoDate: string, granularity: string) {
  const [year, month, day] = isoDate.split('-')
  return granularity === 'month' ? `${month}/${year}` : `${day}/${month}/${year}`
}

function Funnel({ totals }: { totals: Totals }) {
  const steps = [
    { label: 'Nộp hồ sơ', value: totals.applications, previous: null },
    { label: 'Có kết quả cuối', value: totals.decided, previous: totals.applications },
    { label: 'Trúng tuyển', value: totals.admitted, previous: totals.decided },
    { label: 'Xác nhận nhập học', value: totals.confirmed, previous: totals.admitted },
  ]
  return (
    <Card title="Tiến độ xét tuyển" subtitle="Mỗi bước tính trên số hồ sơ của bước trước">
      <ol className="space-y-3 p-4" aria-label="Tiến độ xét tuyển">
        {steps.map((step) => (
          <li key={step.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-slate-700">{step.label}</span>
              <span className="tabular-nums">
                <span className="font-semibold text-slate-900">{formatNumber(step.value)}</span>
                {step.previous != null && (
                  <span className="ml-2 text-xs text-slate-500">
                    {step.previous ? pct(step.value, step.previous) : 'chưa đánh giá'}
                  </span>
                )}
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-slate-100">
              <div
                className="h-2 rounded-full bg-gradient-to-r from-rose-700 via-rose-600 to-rose-400"
                style={{
                  width: totals.applications
                    ? `${(step.value / totals.applications) * 100}%`
                    : '0%',
                }}
              />
            </div>
          </li>
        ))}
      </ol>
    </Card>
  )
}

function MajorChart({ rows }: { rows: MajorRow[] }) {
  const [showAll, setShowAll] = useState(false)
  const max = Math.max(1, ...rows.map((row) => row.total))
  const visible = showAll ? rows : rows.slice(0, MAJOR_LIMIT)
  return (
    <ChartCard
      title="Hồ sơ theo ngành"
      subtitle="Xếp theo số hồ sơ; màu cho biết hồ sơ đang ở bước nào"
      empty={rows.length ? undefined : 'Chưa có hồ sơ theo ngành.'}
    >
      <div className="space-y-3 p-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Chú giải">
          {STATUS_SERIES.map((series) => (
            <li key={series.key} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: series.color }}
                aria-hidden="true"
              />
              {series.label}
            </li>
          ))}
        </ul>
        <ul className="space-y-2" data-testid="major-rows">
          {visible.map((row) => {
            const description = STATUS_SERIES.filter((s) => row.counts[s.key])
              .map((s) => `${s.label}: ${formatNumber(row.counts[s.key])}`)
              .join(', ')
            return (
              <li
                key={row.code}
                className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm sm:grid-cols-[minmax(0,15rem)_1fr_2.5rem]"
              >
                <span className="truncate text-slate-700" title={row.name}>
                  {row.name}
                </span>
                <div
                  className="flex h-3 gap-[2px]"
                  style={{ width: `${(row.total / max) * 100}%` }}
                  role="img"
                  aria-label={`${row.name}: ${formatNumber(row.total)} hồ sơ. ${description}`}
                  title={description}
                >
                  {STATUS_SERIES.map((series) =>
                    row.counts[series.key] ? (
                      <span
                        key={series.key}
                        className="h-3 first:rounded-l last:rounded-r"
                        style={{
                          backgroundColor: series.color,
                          flexGrow: row.counts[series.key],
                        }}
                      />
                    ) : null
                  )}
                </div>
                <span className="text-right font-semibold tabular-nums text-slate-900">
                  {formatNumber(row.total)}
                </span>
              </li>
            )
          })}
        </ul>
        {rows.length > MAJOR_LIMIT && (
          <Button variant="outline" size="sm" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Thu gọn' : `Xem tất cả ${formatNumber(rows.length)} ngành`}
          </Button>
        )}
        <p className="text-xs text-slate-500">
          Chưa có chỉ tiêu theo ngành nên chưa so được ngành nào thiếu hay vượt chỉ tiêu.
        </p>
        <details className="text-sm">
          <summary className="cursor-pointer text-xs font-medium text-slate-600">
            Xem bảng số liệu
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-1 pr-3 font-medium">Ngành</th>
                  <th className="py-1 pr-3 text-right font-medium">Hồ sơ</th>
                  {STATUS_SERIES.map((s) => (
                    <th key={s.key} className="py-1 pr-3 text-right font-medium">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {rows.map((row) => (
                  <tr key={row.code}>
                    <td className="py-1 pr-3">{row.name}</td>
                    <td className="py-1 pr-3 text-right">{formatNumber(row.total)}</td>
                    {STATUS_SERIES.map((s) => (
                      <td key={s.key} className="py-1 pr-3 text-right">
                        {formatNumber(row.counts[s.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </ChartCard>
  )
}

function TrendCard({ items, granularity }: { items: BreakdownItem[]; granularity: string }) {
  const max = Math.max(1, ...items.map((item) => item.value))
  const total = items.reduce((sum, item) => sum + item.value, 0)
  return (
    <ChartCard
      title="Hồ sơ nộp theo thời gian"
      subtitle={granularity === 'month' ? 'Theo tháng nộp hồ sơ' : 'Theo ngày nộp hồ sơ'}
      empty={items.length ? undefined : 'Chưa có ngày nộp hồ sơ.'}
    >
      {items.length === 1 ? (
        <p className="p-4 text-sm text-slate-700">
          Tất cả {formatNumber(total)} hồ sơ nộp trong {granularity === 'month' ? 'tháng ' : 'kỳ '}
          {periodLabel(items[0]!.key ?? items[0]!.label, granularity)}.
        </p>
      ) : (
        <ul className="flex h-40 items-end gap-1 p-4" aria-label="Hồ sơ nộp theo thời gian">
          {items.map((item) => (
            <li
              key={item.key ?? item.label}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              title={`${periodLabel(item.key ?? item.label, granularity)}: ${formatNumber(item.value)} hồ sơ`}
            >
              <span className="text-[10px] tabular-nums text-slate-600">
                {formatNumber(item.value)}
              </span>
              <span
                className="w-full max-w-8 rounded-t-md bg-gradient-to-t from-rose-700 via-rose-600 to-rose-400"
                style={{ height: `${(item.value / max) * 100}%` }}
              />
              <span className="truncate text-[10px] text-slate-500">
                {periodLabel(item.key ?? item.label, granularity)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  )
}

function MethodCard({ items }: { items: BreakdownItem[] }) {
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const sorted = [...items].sort((a, b) => b.value - a.value)
  return (
    <ChartCard
      title="Phương thức xét tuyển"
      subtitle="Số hồ sơ theo phương thức"
      empty={items.length ? undefined : 'Chưa có số liệu theo phương thức.'}
    >
      {sorted.length === 1 ? (
        <p className="p-4 text-sm text-slate-700">
          Toàn bộ {formatNumber(total)} hồ sơ xét bằng {sorted[0]!.label}.
        </p>
      ) : (
        <ul className="space-y-2 p-4">
          {sorted.map((item) => (
            <li key={item.key ?? item.label} className="text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-slate-700">{item.label}</span>
                <span className="tabular-nums">
                  <span className="font-semibold text-slate-900">{formatNumber(item.value)}</span>
                  <span className="ml-2 text-xs text-slate-500">{pct(item.value, total)}</span>
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-rose-700 via-rose-600 to-rose-400"
                  style={{ width: `${(item.value / (sorted[0]!.value || 1)) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  )
}

export function AdmissionsOverview() {
  const [filters, setFilters] = useState<Record<string, string>>({})
  const dashboardQuery = useQuery({
    queryKey: ['manager', 'dashboard', 'admissions', filters],
    queryFn: () =>
      API_ManagerDashboard({
        domain: 'admissions',
        ...filters,
        ...(filters.dataset_id ? { dataset_id: Number(filters.dataset_id) } : {}),
      }),
    placeholderData: (prev) => prev,
  })
  const issueStatsQuery = useQuery({
    queryKey: ['manager', 'issues', 'stats', 'admissions'],
    queryFn: () => API_ManagerIssueStats({ domain: 'admissions' }),
    retry: false,
  })

  const dashboard = dashboardQuery.data
  const chart = (id: string) => dashboard?.charts.find((c) => c.chart_id === id)?.items ?? []
  const majors = majorRows(chart('breakdown_by_major'))
  const selectedYear = dashboard?.selected_year ?? null
  const years = dashboard?.admission_years ?? []
  const totals = {
    ...totalsFrom(dashboard?.metrics ?? []),
    declined: years.find((year) => year.year_label === selectedYear)?.declined ?? 0,
  }
  const season = dashboard?.admission_season ?? []
  const conclusion = admissionsConclusion(totals, majors, selectedYear)
  const comparison = sameDateComparison(season, years, selectedYear)
  const openIssues = issueStatsQuery.data?.assigned ?? null
  const todo = [
    {
      label: 'Hồ sơ chưa có kết quả cuối',
      count: dashboard ? totals.pending : null,
      href: '/manager/admissions/results',
    },
    {
      label: 'Trúng tuyển, đang chờ xác nhận nhập học',
      count: dashboard ? Math.max(0, totals.admitted - totals.confirmed - totals.declined) : null,
      href: '/manager/admissions/enrollment',
    },
    { label: 'Yêu cầu hiệu chỉnh dữ liệu đang mở', count: openIssues, href: '/manager/issues' },
  ]

  function changeFilter(key: string, value: string) {
    setFilters((prev) => {
      const next = { ...prev }
      if (value) next[key] = value
      else delete next[key]
      return next
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          icon={<LayoutDashboard />}
          title="Tổng quan tuyển sinh"
          description="Hồ sơ đang ở bước nào, ngành nào nhiều hồ sơ và việc cần xử lý"
        />
        {dashboard && dashboard.filters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {dashboard.filters.slice(0, 3).map((group) => (
              <select
                key={group.key}
                aria-label={group.label}
                className={filterControlClassName}
                value={
                  filters[group.key] ??
                  (group.key === 'year_label' ? (dashboard.selected_year ?? '') : '')
                }
                onChange={(e) => changeFilter(group.key, e.target.value)}
              >
                <option value="">{group.label}</option>
                {group.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label || opt.value}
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

      {dashboardQuery.isPending ? (
        <div className="space-y-4">
          <KpiStripSkeleton label="Đang tải số liệu tuyển sinh" />
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard loading />
            <ChartCard loading />
          </div>
        </div>
      ) : dashboardQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(dashboardQuery.error, 'Không thể tải số liệu tuyển sinh.')}
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : (
        dashboard && (
          <div aria-busy={dashboardQuery.isFetching} className="space-y-4">
            <section
              className={`space-y-1 rounded-lg border px-4 py-3 ${
                conclusion.healthy
                  ? 'border-emerald-200 bg-emerald-50'
                  : 'border-amber-200 bg-amber-50'
              }`}
              data-testid="admissions-conclusion"
            >
              <Conclusion healthy={conclusion.healthy}>{conclusion.text}</Conclusion>
              {comparison && <p className="pl-6 text-sm text-slate-800">{comparison}</p>}
              <p className="pl-6 text-xs text-slate-600">
                {years.length < 2 && 'Chưa có năm trước để so sánh. '}
                Cập nhật lúc {dashboard.data_freshness ? localTime(dashboard.data_freshness) : '—'}.
              </p>
            </section>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div className="space-y-4">
                <Funnel totals={totals} />
                <Card title="Việc cần xử lý">
                  <ul className="divide-y divide-slate-100 px-4">
                    {todo.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                      >
                        <Link
                          href={item.href}
                          className="flex items-center gap-2 text-slate-700 hover:text-[#BE123C]"
                        >
                          <AlertCircle
                            className={`size-4 shrink-0 ${item.count ? 'text-amber-600' : 'text-slate-300'}`}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </Link>
                        <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                          {item.count == null ? '—' : formatNumber(item.count)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
              <MajorChart rows={majors} />
            </div>

            {years.length >= 2 && (
              <AdmissionYearsCard years={years} series={season} selected={selectedYear} />
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <TrendCard items={chart('registration_trend')} granularity="month" />
              <MethodCard items={chart('breakdown_by_method')} />
            </div>
          </div>
        )
      )}
    </div>
  )
}
