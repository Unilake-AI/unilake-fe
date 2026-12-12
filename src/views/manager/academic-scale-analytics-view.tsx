'use client'

import { useMemo, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ClipboardList, GraduationCap, LayoutGrid, Search, Users } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerDashboard, API_ManagerTeachingSections } from '@/api/manager/analytics'
import type { BreakdownItem, ManagerMetricValue } from '@/api/manager/analytics'
import { DecisionChartView } from '@/components/ai/decision-chart'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiCard, KpiCardGrid } from '@/components/page/kpi-card'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'
import type { DecisionChart } from '@/types/ai'

import { AcademicFilterBar } from './academic-filter-bar'
import { ManagerGate } from './report-parts'

type ScaleTab = 'faculty' | 'major' | 'cohort'

function available(metric: ManagerMetricValue | undefined): number | null {
  return metric?.availability_status === 'AVAILABLE' && metric.value != null ? metric.value : null
}

function metricText(metric: ManagerMetricValue | undefined): string {
  const value = available(metric)
  return value == null ? '—' : formatNumber(value)
}
type SortOrder = 'value_desc' | 'value_asc' | 'label_asc'

const FILTER_KEYS = ['academic_year', 'semester_code', 'faculty_code', 'major_code', 'year_label']

function pct(part: number, whole: number): string {
  return `${(Math.round((part * 1000) / whole) / 10).toLocaleString('vi-VN')}%`
}

/** Sinh viên theo khoa: khoa đông nhất chiếm bao nhiêu phần. */
export function buildFacultyChart(items: BreakdownItem[]): DecisionChart | null {
  const rows = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value)
  if (rows.length === 0) return null
  const total = rows.reduce((n, r) => n + r.value, 0)
  const top = rows[0]!
  return {
    title: 'Sinh viên theo khoa',
    takeaway:
      rows.length === 1
        ? `Toàn bộ ${formatNumber(total)} sinh viên thuộc ${top.label}.`
        : `${top.label} đông nhất với ${formatNumber(top.value)} sinh viên (${pct(top.value, total)}); ${rows.length} khoa có sinh viên. Bấm vào cột để xem theo ngành của khoa.`,
    unit: '',
    bars: rows.slice(0, 10).map((r) => ({
      label: r.label,
      value: r.value,
      display: formatNumber(r.value),
      note: `${formatNumber(r.value)} sinh viên · ${pct(r.value, total)}`,
      tone: 'focus' as const,
    })),
  }
}

/** Sinh viên theo khóa tuyển sinh: khóa mới so với khóa trước. */
export function buildCohortChart(items: BreakdownItem[]): DecisionChart | null {
  const rows = [...items].filter((i) => i.value > 0).sort((a, b) => a.label.localeCompare(b.label))
  if (rows.length === 0) return null
  const last = rows[rows.length - 1]!
  const prev = rows[rows.length - 2]
  let takeaway: string
  if (!prev) {
    takeaway = `Mới có 1 khóa (${last.label}, ${formatNumber(last.value)} sinh viên) nên chưa so sánh được giữa các khóa.`
  } else {
    const diff = last.value - prev.value
    takeaway =
      diff === 0
        ? `Khóa ${last.label} bằng khóa ${prev.label}: ${formatNumber(last.value)} sinh viên.`
        : `Khóa ${last.label} có ${formatNumber(last.value)} sinh viên, ${diff > 0 ? 'tăng' : 'giảm'} ${formatNumber(Math.abs(diff))} (${pct(Math.abs(diff), prev.value)}) so với khóa ${prev.label}.`
  }
  return {
    title: 'Sinh viên theo khóa tuyển sinh',
    takeaway,
    unit: '',
    bars: rows.slice(-10).map((r) => ({
      label: r.label,
      value: r.value,
      display: formatNumber(r.value),
      tone:
        r === last && prev && last.value < prev.value ? ('warning' as const) : ('focus' as const),
    })),
  }
}

function ScaleAnalyticsContent() {
  const [tab, setTab] = useState<ScaleTab>('major')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [sortOrder, setSortOrder] = useState<SortOrder>('value_desc')

  const dashboardQuery = useQuery({
    queryKey: ['manager', 'dashboard', 'academic', 'scale', filters],
    queryFn: () =>
      API_ManagerDashboard({
        domain: 'academic',
        ...filters,
      }),
    placeholderData: (prev) => prev,
  })

  // Chỉ lấy con số tổng hợp lấp đầy; chi tiết theo lớp nằm ở trang Tổ chức giảng dạy.
  const fillFilters = {
    academic_year: filters.academic_year || undefined,
    semester_code: filters.semester_code || undefined,
    faculty_code: filters.faculty_code || undefined,
  }
  const fillQuery = useQuery({
    queryKey: ['manager', 'academic', 'teaching', 'fill', fillFilters],
    queryFn: () => API_ManagerTeachingSections({ ...fillFilters, limit: 1, offset: 0 }),
    placeholderData: (prev) => prev,
    retry: false,
  })
  const fill = fillQuery.data?.fill_summary ?? null

  const dashboard = dashboardQuery.data
  const metrics = dashboard?.metrics ?? []
  const charts = dashboard?.charts ?? []

  const uniqueStudents = metrics.find((m) => m.metric_key === 'unique_students')
  const activeStudents = metrics.find((m) => m.metric_key === 'active_students')
  const enrolledInPeriod = metrics.find((m) => m.metric_key === 'enrolled_students_in_period')

  const byFaculty = charts.find((c) => c.chart_id === 'students_by_faculty')
  const byMajor = charts.find((c) => c.chart_id === 'students_by_major')
  const byCohort = charts.find((c) => c.chart_id === 'students_by_cohort')

  const facultyChart = buildFacultyChart(byFaculty?.items ?? [])
  const cohortChart = buildCohortChart(byCohort?.items ?? [])

  const filterGroups = dashboard?.filters ?? []
  function changeFilter(key: string, value: string) {
    setFilters((prev) => {
      const next = { ...prev }
      if (value) next[key] = value
      else delete next[key]
      return next
    })
  }

  const activeItems = useMemo(() => {
    const source =
      tab === 'faculty'
        ? (byFaculty?.items ?? [])
        : tab === 'major'
          ? (byMajor?.items ?? [])
          : (byCohort?.items ?? [])

    const q = search.trim().toLowerCase()
    const filtered = q
      ? source.filter(
          (item) =>
            item.label.toLowerCase().includes(q) || (item.key?.toLowerCase().includes(q) ?? false)
        )
      : source

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'value_asc') return a.value - b.value
      if (sortOrder === 'label_asc') return a.label.localeCompare(b.label, 'vi')
      return b.value - a.value
    })
  }, [tab, byFaculty, byMajor, byCohort, search, sortOrder])

  const selectedFacultyLabel =
    filterGroups
      .find((f) => f.key === 'faculty_code')
      ?.options.find((o) => o.value === filters.faculty_code)?.label ?? filters.faculty_code

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users />}
        title="Quy mô đào tạo"
        description="Phân tích cơ cấu sinh viên theo khoa, ngành đào tạo và khóa tuyển sinh."
      />

      <AcademicFilterBar
        groups={filterGroups}
        keys={FILTER_KEYS}
        mode="students"
        values={filters}
        onChange={setFilters}
        onClear={() => setFilters({})}
        note="Khoa, Ngành, Khóa lọc toàn bộ số sinh viên; Học kỳ chỉ ảnh hưởng số đăng ký học trong kỳ."
      />

      {dashboardQuery.isPending ? (
        <LoadingState label="Đang tải dữ liệu quy mô đào tạo…" />
      ) : dashboardQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(
            dashboardQuery.error,
            'Không thể tải dữ liệu quy mô đào tạo.'
          )}
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : (
        <div aria-busy={dashboardQuery.isFetching} className="space-y-4">
          <KpiCardGrid label="Chỉ số quy mô đào tạo" columns={4}>
            <KpiCard
              label="Sinh viên"
              icon={<Users className="size-4" />}
              accent="brand"
              value={metricText(uniqueStudents)}
              context={
                available(activeStudents) != null && available(uniqueStudents)
                  ? `${formatNumber(available(activeStudents))} đang học (${pct(available(activeStudents)!, available(uniqueStudents)!)})`
                  : undefined
              }
              title={uniqueStudents?.business_definition ?? undefined}
            />
            <KpiCard
              label="Đăng ký học trong kỳ"
              icon={<ClipboardList className="size-4" />}
              accent="brand-dark"
              value={metricText(enrolledInPeriod)}
              context={
                available(enrolledInPeriod) != null && available(activeStudents)
                  ? `${pct(available(enrolledInPeriod)!, available(activeStudents)!)} sinh viên đang học có đăng ký`
                  : 'sinh viên có đăng ký học phần'
              }
            />
            <KpiCard
              label="Khoa · Ngành"
              icon={<GraduationCap className="size-4" />}
              accent="green"
              value={`${formatNumber((byFaculty?.items ?? []).length)} · ${formatNumber((byMajor?.items ?? []).length)}`}
              context="khoa và ngành đang có sinh viên"
            />
            <Link
              href="/manager/academic/teaching"
              className="rounded-2xl outline-none ring-[#BE123C] focus-visible:ring-2"
            >
              <KpiCard
                label="Lấp đầy lớp học phần"
                icon={<LayoutGrid className="size-4" />}
                accent="amber"
                loading={fillQuery.isPending}
                value={
                  fill?.avg_fill_rate != null
                    ? `${fill.avg_fill_rate.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
                    : '—'
                }
                tone={
                  fill?.over_count
                    ? 'bad'
                    : fill && (fill.avg_fill_rate ?? 100) < fill.low_threshold
                      ? 'warn'
                      : 'neutral'
                }
                context={
                  fill
                    ? `${formatNumber(fill.low_count)} lớp vắng · ${formatNumber(fill.over_count)} lớp vượt · Xem theo lớp →`
                    : undefined
                }
              />
            </Link>
          </KpiCardGrid>

          {/* Contextual Drill-down Banner when faculty selected */}
          {filters.faculty_code && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BE123C]/20 bg-rose-50/50 px-4 py-2.5 text-xs">
              <span className="font-medium text-[#172033]">
                Đang xem phạm vi khoa:{' '}
                <strong className="text-[#BE123C]">{selectedFacultyLabel}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setTab('major')}>
                  Xem theo ngành
                </Button>
                <Button variant="outline" onClick={() => setTab('cohort')}>
                  Xem theo khóa
                </Button>
                <Button variant="outline" onClick={() => changeFilter('faculty_code', '')}>
                  Toàn trường
                </Button>
              </div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Khoa nào đông sinh viên nhất?" subtitle="Số sinh viên theo khoa">
              {facultyChart ? (
                <DecisionChartView
                  variant="columns"
                  chart={facultyChart}
                  minBars={1}
                  onBarClick={(label) => {
                    const code = byFaculty?.items.find((i) => i.label === label)?.key
                    if (code) {
                      changeFilter('faculty_code', filters.faculty_code === code ? '' : code)
                      setTab('major')
                    }
                  }}
                />
              ) : (
                <EmptyState title="Chưa có dữ liệu phân bổ theo khoa" />
              )}
            </Card>
            <Card
              title="Khóa mới tuyển nhiều hay ít hơn?"
              subtitle="Số sinh viên theo khóa tuyển sinh"
            >
              {cohortChart ? (
                <DecisionChartView variant="columns" chart={cohortChart} minBars={1} />
              ) : (
                <EmptyState title="Chưa có dữ liệu khóa tuyển sinh" />
              )}
            </Card>
          </div>

          {/* Detailed Analysis Workspace */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4">
              <div className="flex gap-6">
                {[
                  { id: 'faculty' as const, label: 'Theo khoa' },
                  { id: 'major' as const, label: 'Theo ngành' },
                  { id: 'cohort' as const, label: 'Theo khóa' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id)
                      setSearch('')
                    }}
                    className={cn(
                      '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
                      tab === t.id
                        ? 'border-[#BE123C] text-[#BE123C]'
                        : 'border-transparent text-slate-500 hover:text-slate-700'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500">
                {formatNumber(activeItems.length)} nhóm trong phạm vi
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    tab === 'faculty'
                      ? 'Tìm khoa…'
                      : tab === 'major'
                        ? 'Tìm ngành đào tạo…'
                        : 'Tìm khóa tuyển sinh…'
                  }
                  className={cn(filterControlClassName, 'w-full pl-8')}
                />
              </div>
              <select
                aria-label="Sắp xếp bảng quy mô"
                className={filterControlClassName}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              >
                <option value="value_desc">Sinh viên: Cao đến thấp</option>
                <option value="value_asc">Sinh viên: Thấp đến cao</option>
                <option value="label_asc">Tên: A đến Z</option>
              </select>
            </div>

            {activeItems.length === 0 ? (
              <div className="p-4">
                <EmptyState title="Không có dữ liệu phù hợp trong phạm vi lọc" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">
                        {tab === 'faculty'
                          ? 'Khoa'
                          : tab === 'major'
                            ? 'Ngành đào tạo'
                            : 'Khóa tuyển sinh'}
                      </th>
                      <th className="px-4 py-2.5 text-right">Sinh viên</th>
                      <th className="px-4 py-2.5 text-right">Khai thác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeItems.map((row) => {
                      return (
                        <tr key={row.key ?? row.label} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-medium text-[#172033]">{row.label}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#172033]">
                            {formatNumber(row.value)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {row.key ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (tab === 'faculty') {
                                    changeFilter('faculty_code', row.key!)
                                    setTab('major')
                                  } else if (tab === 'major') {
                                    changeFilter('major_code', row.key!)
                                  } else {
                                    changeFilter('year_label', row.key!)
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#BE123C] hover:underline"
                              >
                                <span>Lọc phạm vi</span>
                                <ArrowRight className="size-3" />
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function AcademicScaleAnalyticsView() {
  return (
    <ManagerGate>
      {(context) => {
        const hasScope = context.domains.some((d) => d.domain === 'academic')
        if (!hasScope) {
          return <EmptyState title="Bạn không có quyền truy cập phân hệ Đào tạo" />
        }
        return <ScaleAnalyticsContent />
      }}
    </ManagerGate>
  )
}
