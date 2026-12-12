'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'

import { useQuery } from '@tanstack/react-query'

import { getApiErrorMessage } from '@/api/http'
import { API_AdmissionsInsights } from '@/api/manager/admissions-insights'
import type {
  AdmissionInsights,
  CaseItem,
  InsightFilters,
  MethodScores,
} from '@/api/manager/admissions-insights'
import { API_ManagerDashboard } from '@/api/manager/analytics'
import { ChartCard } from '@/components/charts/chart-card'
import { chartBrand, chartPalette, chartStatus } from '@/components/charts/chart-format'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiStripSkeleton } from '@/components/page/kpi-strip'
import { EmptyState, ErrorState, PageHeader, formatNumber } from '@/components/page/page-parts'
import { Conclusion, localTime } from '@/components/page/status-parts'
import { Button } from '@/components/ui/button'

import { ManagerGate } from '../report-parts'

/** Màu cho kỳ báo cáo và trạng thái tuyển sinh. */
export const COLORS = {
  current: chartBrand.primary,
  previous: chartBrand.light,
  rejected: chartStatus.error,
  neutral: '#CBD5E1',
} as const

/** Thứ tự màu cố định cho phương thức xét tuyển: màu đi theo phương thức, không theo hạng. */
export const SERIES_COLORS = chartPalette

export function pct(part: number, whole: number): string {
  if (!whole) return '—'
  return `${((part / whole) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

export function ratio(part: number, whole: number): number | null {
  return whole ? (part / whole) * 100 : null
}

export function score(value: number | null | undefined) {
  return value == null ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })
}

/** "+12%" / "−8%" / "0%" so với năm trước; null khi không so được. */
export function change(current: number, previous: number | null | undefined) {
  if (previous == null || previous === 0) return null
  const value = Math.round(((current - previous) / previous) * 100)
  return value === 0 ? '0%' : `${value > 0 ? '+' : '−'}${Math.abs(value)}%`
}

/** "15/06" */
export function dayMonth(value: string | null) {
  if (!value) return '—'
  const [, month, day] = value.split('-')
  return `${day}/${month}`
}

export function formatDay(value: string | null) {
  if (!value) return '—'
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Chú giải">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ backgroundColor: item.color }}
            aria-hidden="true"
          />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

/** Nhãn khoảng điểm [từ, đến): "18–19", "900–950". */
export function bandLabel(bin: { score_from: number; score_to: number }) {
  return `${score(bin.score_from)}–${score(bin.score_to)}`
}

/**
 * Phương thức đang xem trong biểu đồ phổ điểm. Mỗi phương thức có thang riêng nên không gộp;
 * mặc định là phương thức nhiều hồ sơ có kết quả nhất, giữ lựa chọn khi đổi năm nếu còn tồn tại.
 */
export function useScoreMethod(data: AdmissionInsights) {
  const [picked, setPicked] = useState<string | null>(null)
  const methods = data.score_methods
  const method = methods.find((m) => m.method_code === picked) ?? methods[0] ?? null
  return { methods, method, setMethod: setPicked }
}

export function ScoreMethodPicker({
  methods,
  method,
  onChange,
}: {
  methods: MethodScores[]
  method: MethodScores | null
  onChange: (code: string) => void
}) {
  if (methods.length < 2 || !method) return null
  return (
    <select
      aria-label="Phương thức xét tuyển"
      className={filterControlClassName}
      value={method.method_code}
      onChange={(e) => onChange(e.target.value)}
    >
      {methods.map((m) => (
        <option key={m.method_code} value={m.method_code}>
          {m.method_name}
        </option>
      ))}
    </select>
  )
}

/** Thang điểm và độ rộng khoảng của phương thức: "Thang 1.200 điểm, mỗi khoảng 50 điểm." */
export function scaleNote(method: MethodScores) {
  const scale = method.max_score ? `Thang ${formatNumber(method.max_score)} điểm, m` : 'M'
  return `${scale}ỗi khoảng ${score(method.bin_width)} điểm.`
}

/** Một thanh chia đoạn; độ dài tổng theo `scale` (0–100%), mỗi đoạn theo giá trị. */
export function SegmentBar({
  segments,
  scale = 100,
  label,
}: {
  segments: { value: number; color: string; label: string }[]
  scale?: number
  label: string
}) {
  const visible = segments.filter((s) => s.value > 0)
  return (
    <div
      className="flex h-3 gap-[2px]"
      style={{ width: `${Math.max(0, Math.min(100, scale))}%` }}
      role="img"
      aria-label={label}
      title={label}
    >
      {visible.map((s) => (
        <span
          key={s.label}
          className="h-3 first:rounded-l last:rounded-r"
          style={{ backgroundColor: s.color, flexGrow: s.value }}
        />
      ))}
    </div>
  )
}

export function DeltaTag({ value }: { value: string | null }) {
  if (!value) return null
  const tone = value.startsWith('+')
    ? 'bg-emerald-50 text-emerald-800'
    : value.startsWith('−')
      ? 'bg-rose-50 text-rose-800'
      : 'bg-slate-100 text-slate-700'
  return (
    <span
      className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${tone}`}
    >
      {value}
    </span>
  )
}

export function CaseTable({
  cases,
  total,
  empty,
  showScore,
}: {
  cases: CaseItem[]
  total: number
  empty: string
  showScore?: boolean
}) {
  if (!cases.length) return <EmptyState title={empty} />
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="py-2 pr-3 font-medium">Thí sinh</th>
            <th className="py-2 pr-3 font-medium">Ngành</th>
            <th className="py-2 pr-3 font-medium">Phương thức</th>
            {showScore ? (
              <th className="py-2 pr-3 text-right font-medium">Điểm</th>
            ) : (
              <th className="py-2 pr-3 font-medium">Ngày nộp</th>
            )}
            <th className="py-2 text-right font-medium">Số ngày chờ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {cases.map((item) => (
            <tr key={item.admission_id}>
              <td className="py-2 pr-3 text-slate-900">{item.full_name ?? '—'}</td>
              <td className="py-2 pr-3 text-slate-700">{item.major_name ?? '—'}</td>
              <td className="py-2 pr-3 text-slate-700">{item.method_name ?? '—'}</td>
              {showScore ? (
                <td className="py-2 pr-3 text-right tabular-nums">{score(item.admission_score)}</td>
              ) : (
                <td className="py-2 pr-3 tabular-nums">{formatDay(item.application_date)}</td>
              )}
              <td className="py-2 text-right tabular-nums">
                {item.days_waiting == null ? '—' : formatNumber(item.days_waiting)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {total > cases.length && (
        <p className="mt-2 text-xs text-slate-500">
          Đang hiện {formatNumber(cases.length)}/{formatNumber(total)} hồ sơ đầu tiên.
        </p>
      )}
    </div>
  )
}

const FILTER_KEYS = ['major_code', 'method_code'] as const

function InsightsContent({ title, description, icon, conclusion, children }: InsightsPageProps) {
  const [filters, setFilters] = useState<InsightFilters>({})
  const query = useQuery({
    queryKey: ['manager', 'admissions-insights', filters],
    queryFn: () => API_AdmissionsInsights(filters),
    placeholderData: (prev) => prev,
  })
  // Danh sách ngành/phương thức để lọc (dùng chung cache với trang tổng quan).
  const options = useQuery({
    queryKey: ['manager', 'dashboard', 'admissions', {}],
    queryFn: () => API_ManagerDashboard({ domain: 'admissions' }),
    retry: false,
  })
  const data = query.data
  const groups = (options.data?.filters ?? []).filter((g) =>
    (FILTER_KEYS as readonly string[]).includes(g.key)
  )

  function setFilter(key: keyof InsightFilters, value: string) {
    setFilters((prev) => {
      const next = { ...prev }
      if (value) next[key] = value
      else delete next[key]
      // Đổi năm đang xem sang đúng năm đang so sánh: quay về so với năm liền trước.
      if (key === 'year_label' && next.compare_year === value) delete next.compare_year
      return next
    })
  }

  const summary = data ? conclusion(data) : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon={icon} title={title} description={description} />
        <div className="flex flex-wrap items-center gap-2">
          {data && data.years.length > 0 && (
            <select
              aria-label="Năm tuyển sinh"
              className={filterControlClassName}
              value={filters.year_label ?? data.selected_year ?? ''}
              onChange={(e) => setFilter('year_label', e.target.value)}
            >
              {[...data.years].reverse().map((year) => (
                <option key={year} value={year}>
                  Năm {year}
                </option>
              ))}
            </select>
          )}
          {data && data.years.length > 1 && (
            <select
              aria-label="So với năm"
              className={filterControlClassName}
              value={filters.compare_year ?? data.previous_year ?? ''}
              onChange={(e) => setFilter('compare_year', e.target.value)}
            >
              {!data.previous_year && <option value="">Không so sánh</option>}
              {[...data.years]
                .reverse()
                .filter((year) => year !== data.selected_year)
                .map((year) => (
                  <option key={year} value={year}>
                    So với năm {year}
                  </option>
                ))}
            </select>
          )}
          {groups.map((group) => (
            <select
              key={group.key}
              aria-label={group.label}
              className={filterControlClassName}
              value={filters[group.key as keyof InsightFilters] ?? ''}
              onChange={(e) => setFilter(group.key as keyof InsightFilters, e.target.value)}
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
      </div>

      {query.isPending ? (
        <div className="space-y-4">
          <KpiStripSkeleton label="Đang tải số liệu tuyển sinh" />
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard loading />
            <ChartCard loading />
          </div>
        </div>
      ) : query.isError ? (
        <ErrorState
          message={getApiErrorMessage(query.error, 'Không thể tải số liệu tuyển sinh.')}
          onRetry={() => void query.refetch()}
        />
      ) : data && !data.totals.applications ? (
        <EmptyState
          title="Chưa có hồ sơ tuyển sinh trong phạm vi đang xem"
          description="Dữ liệu xuất hiện sau khi Phòng Tuyển sinh nạp và xuất bản hồ sơ."
        />
      ) : (
        data && (
          <div aria-busy={query.isFetching} className="space-y-4">
            {summary && (
              <section
                className={`space-y-1 rounded-lg border px-4 py-3 ${
                  summary.healthy
                    ? 'border-emerald-200 bg-emerald-50'
                    : 'border-amber-200 bg-amber-50'
                }`}
                data-testid="insight-conclusion"
              >
                <Conclusion healthy={summary.healthy}>{summary.text}</Conclusion>
                <p className="pl-6 text-xs text-slate-600">
                  {data.previous_year
                    ? `So sánh với năm ${data.previous_year}. `
                    : 'Chưa có năm trước để so sánh. '}
                  {data.data_freshness && `Cập nhật lúc ${localTime(data.data_freshness)}.`}
                </p>
              </section>
            )}
            {children(data)}
          </div>
        )
      )}
    </div>
  )
}

interface InsightsPageProps {
  title: string
  description: string
  icon: ReactNode
  conclusion: (data: AdmissionInsights) => { healthy: boolean; text: string }
  children: (data: AdmissionInsights) => ReactNode
}

/** Khung chung: quyền, bộ lọc năm/ngành/phương thức, câu kết luận và trạng thái tải. */
export function AdmissionsInsightsPage(props: InsightsPageProps) {
  return (
    <ManagerGate>
      {(context) =>
        context.domains.some((d) => d.domain === 'admissions') ? (
          <InsightsContent {...props} />
        ) : (
          <EmptyState title="Bạn không có quyền xem số liệu tuyển sinh" />
        )
      }
    </ManagerGate>
  )
}
