'use client'

import { useMemo, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ClipboardList, GraduationCap, Search, Users } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerDashboard } from '@/api/manager/analytics'
import type { BreakdownItem } from '@/api/manager/analytics'
import { filterControlClassName } from '@/components/page/filter-bar'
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

import { ManagerKpiCard } from './metric-value'
import { ManagerGate } from './report-parts'

type ScaleTab = 'faculty' | 'major' | 'cohort'
type SortOrder = 'value_desc' | 'value_asc' | 'label_asc'

const FILTER_KEYS = ['academic_year', 'semester_code', 'faculty_code', 'major_code', 'year_label']
const DONUT_COLORS = ['#BE123C', '#64748B', '#E11D48', '#0F766E', '#D97706']

function pct(part: number, total: number) {
  if (total <= 0) return 0
  return Math.round((part / total) * 1000) / 10
}

function FacultyDistributionCard({
  items,
  selectedFaculty,
  onSelectFaculty,
}: {
  items: BreakdownItem[]
  selectedFaculty: string
  onSelectFaculty: (code: string) => void
}) {
  const total = items.reduce((sum, it) => sum + it.value, 0)
  const useDonut = items.length > 0 && items.length <= 5

  return (
    <Card title="Cơ cấu sinh viên theo khoa">
      <div className="p-4">
        {items.length === 0 ? (
          <EmptyState title="Chưa có dữ liệu phân bổ theo khoa" />
        ) : items.length === 1 && items[0] ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Khoa trong phạm vi lọc</p>
              <p className="mt-0.5 text-sm font-semibold text-[#172033]">{items[0].label}</p>
            </div>
            <p className="text-lg font-bold tabular-nums text-[#BE123C]">
              {formatNumber(items[0].value)} sinh viên
            </p>
          </div>
        ) : useDonut ? (
          <div className="grid items-center gap-4 sm:grid-cols-[180px_1fr]">
            <div className="relative h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={items}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={54}
                    outerRadius={78}
                    paddingAngle={2}
                    onClick={(entry: BreakdownItem) => {
                      if (entry.key) {
                        onSelectFaculty(selectedFaculty === entry.key ? '' : entry.key)
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    {items.map((item, idx) => (
                      <Cell
                        key={item.key ?? item.label}
                        fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                        opacity={
                          selectedFaculty && item.key && selectedFaculty !== item.key ? 0.35 : 1
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [
                      `${formatNumber(Number(value ?? 0))} sinh viên`,
                      'Quy mô',
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold tabular-nums text-[#172033]">
                  {formatNumber(total)}
                </span>
                <span className="text-[11px] text-slate-500">Sinh viên</span>
              </div>
            </div>

            <div className="space-y-1.5">
              {items.map((item, idx) => {
                const share = pct(item.value, total)
                const isSelected = Boolean(item.key && selectedFaculty === item.key)
                return (
                  <button
                    key={item.key ?? item.label}
                    type="button"
                    onClick={() => {
                      if (item.key) onSelectFaculty(isSelected ? '' : item.key)
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                      isSelected
                        ? 'bg-rose-50 font-semibold text-[#BE123C]'
                        : 'hover:bg-slate-50 text-[#172033]'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-600">
                      {formatNumber(item.value)} ({share}%)
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={items.slice(0, 8).map((it) => ({
                  ...it,
                  shortLabel: it.label.length > 24 ? `${it.label.slice(0, 23)}…` : it.label,
                }))}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="shortLabel"
                  width={150}
                  tick={{ fontSize: 11, fill: '#172033' }}
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatNumber(Number(value ?? 0))} sinh viên`,
                    'Quy mô',
                  ]}
                  labelFormatter={(_, payload) => {
                    const p = payload?.[0]?.payload as BreakdownItem | undefined
                    return p?.label ?? ''
                  }}
                />
                <Bar
                  dataKey="value"
                  fill="#BE123C"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={18}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const p = entry as unknown as BreakdownItem
                    if (p?.key) onSelectFaculty(selectedFaculty === p.key ? '' : p.key)
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  )
}

function StatusAndCohortCard({
  uniqueStudents,
  activeStudents,
  cohorts,
  selectedCohort,
  onSelectCohort,
}: {
  uniqueStudents: number | null
  activeStudents: number | null
  cohorts: BreakdownItem[]
  selectedCohort: string
  onSelectCohort: (code: string) => void
}) {
  const activeShare =
    uniqueStudents != null && uniqueStudents > 0 && activeStudents != null
      ? Math.min(100, Math.round((activeStudents / uniqueStudents) * 1000) / 10)
      : null
  const cohortTotal = cohorts.reduce((sum, c) => sum + c.value, 0)

  return (
    <Card title="Tình hình đào tạo & Khóa tuyển sinh">
      <div className="space-y-4 p-4">
        {/* Active students progress */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Sinh viên đang học</span>
            <span className="text-sm font-semibold tabular-nums text-[#172033]">
              {activeStudents != null ? formatNumber(activeStudents) : 'Chưa đánh giá'}
              {uniqueStudents != null ? (
                <span className="font-normal text-slate-500">
                  {' '}
                  / {formatNumber(uniqueStudents)} sinh viên
                </span>
              ) : null}
            </span>
          </div>
          {activeShare != null && (
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${activeShare}%` }}
              />
            </div>
          )}
        </div>

        {/* Cohort summary */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium text-slate-600">
              Khóa tuyển sinh hiện có ({cohorts.length})
            </span>
            {cohorts.length === 1 && <span>Chưa có nhiều khóa để so sánh biến động</span>}
          </div>

          {cohorts.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có dữ liệu khóa tuyển sinh.</p>
          ) : cohorts.length === 1 && cohorts[0] ? (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
              <span className="text-sm font-semibold text-[#172033]">{cohorts[0].label}</span>
              <span className="text-sm font-bold tabular-nums text-[#BE123C]">
                {formatNumber(cohorts[0].value)} SV
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              {cohorts.map((cohort) => {
                const share = pct(cohort.value, cohortTotal)
                const isSelected = Boolean(cohort.key && selectedCohort === cohort.key)
                return (
                  <button
                    key={cohort.key ?? cohort.label}
                    type="button"
                    onClick={() => {
                      if (cohort.key) onSelectCohort(isSelected ? '' : cohort.key)
                    }}
                    className={cn(
                      'w-full rounded-lg border px-3 py-2 text-left transition-colors',
                      isSelected
                        ? 'border-[#BE123C]/40 bg-rose-50/70'
                        : 'border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#172033]">{cohort.label}</span>
                      <span className="tabular-nums text-slate-600">
                        {formatNumber(cohort.value)} SV ({share}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#BE123C]"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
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

  const dashboard = dashboardQuery.data
  const metrics = dashboard?.metrics ?? []
  const charts = dashboard?.charts ?? []

  const uniqueStudents = metrics.find((m) => m.metric_key === 'unique_students')
  const activeStudents = metrics.find((m) => m.metric_key === 'active_students')
  const enrolledInPeriod = metrics.find((m) => m.metric_key === 'enrolled_students_in_period')

  const byFaculty = charts.find((c) => c.chart_id === 'students_by_faculty')
  const byMajor = charts.find((c) => c.chart_id === 'students_by_major')
  const byCohort = charts.find((c) => c.chart_id === 'students_by_cohort')

  const filterGroups = dashboard?.filters ?? []
  const visibleFilters = FILTER_KEYS.map((k) => filterGroups.find((f) => f.key === k)).filter(
    (f): f is NonNullable<typeof f> => Boolean(f)
  )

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

  const activeTotal = useMemo(() => {
    const source =
      tab === 'faculty'
        ? (byFaculty?.items ?? [])
        : tab === 'major'
          ? (byMajor?.items ?? [])
          : (byCohort?.items ?? [])
    return source.reduce((sum, item) => sum + item.value, 0)
  }, [tab, byFaculty, byMajor, byCohort])

  const hasFilters = Object.keys(filters).length > 0
  const selectedFacultyLabel =
    filterGroups
      .find((f) => f.key === 'faculty_code')
      ?.options.find((o) => o.value === filters.faculty_code)?.label ?? filters.faculty_code

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users />}
        title="Quy mô đào tạo"
        subtitle="Phân tích cơ cấu sinh viên theo khoa, ngành đào tạo và khóa tuyển sinh."
      />

      {/* Business Filters */}
      {visibleFilters.length > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {visibleFilters.map((group) => (
              <select
                key={group.key}
                aria-label={group.label}
                className={filterControlClassName}
                value={filters[group.key] ?? ''}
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
            {hasFilters && (
              <Button variant="outline" onClick={() => setFilters({})}>
                Xóa bộ lọc
              </Button>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Phạm vi lọc Khoa, Ngành, Khóa áp dụng cho toàn bộ chỉ số hồ sơ sinh viên; Năm học và Học
            kỳ áp dụng cho chỉ số sinh viên đăng ký học phần trong kỳ.
          </p>
        </div>
      )}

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
          {/* 3 Primary KPI Cards on 1 Row */}
          <div className="grid gap-3 md:grid-cols-3">
            <ManagerKpiCard
              metric={uniqueStudents}
              fallbackTitle="Tổng sinh viên duy nhất"
              icon={<Users className="size-4" />}
            />
            <ManagerKpiCard
              metric={activeStudents}
              fallbackTitle="Sinh viên đang học"
              icon={<GraduationCap className="size-4" />}
            />
            <ManagerKpiCard
              metric={enrolledInPeriod}
              fallbackTitle="Sinh viên đăng ký trong kỳ"
              icon={<ClipboardList className="size-4" />}
            />
          </div>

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

          {/* 2 Summary Cards Side by Side */}
          <div className="grid gap-4 lg:grid-cols-2">
            <FacultyDistributionCard
              items={byFaculty?.items ?? []}
              selectedFaculty={filters.faculty_code ?? ''}
              onSelectFaculty={(code) => {
                changeFilter('faculty_code', code)
                if (code) setTab('major')
              }}
            />
            <StatusAndCohortCard
              uniqueStudents={
                uniqueStudents?.availability_status === 'AVAILABLE' ? uniqueStudents.value : null
              }
              activeStudents={
                activeStudents?.availability_status === 'AVAILABLE' ? activeStudents.value : null
              }
              cohorts={byCohort?.items ?? []}
              selectedCohort={filters.year_label ?? ''}
              onSelectCohort={(code) => changeFilter('year_label', code)}
            />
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
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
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
                      <th className="w-48 px-4 py-2.5">Tỷ trọng</th>
                      <th className="px-4 py-2.5 text-right">Khai thác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeItems.map((row) => {
                      const share = pct(row.value, activeTotal)
                      return (
                        <tr key={row.key ?? row.label} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-medium text-[#172033]">{row.label}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#172033]">
                            {formatNumber(row.value)}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-[#BE123C]"
                                  style={{ width: `${share}%` }}
                                />
                              </div>
                              <span className="w-11 text-right text-xs tabular-nums text-slate-600">
                                {share}%
                              </span>
                            </div>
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
