'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { BarChart3, BookOpen, Calendar, ClipboardList, Search, Users } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ManagerDashboard,
  API_ManagerTeachingCourses,
  API_ManagerTeachingLecturers,
  API_ManagerTeachingSections,
} from '@/api/manager/analytics'
import type {
  ManagerChart,
  ManagerMetricValue,
  TeachingSectionsFilters,
} from '@/api/manager/analytics'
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

type TeachingTab = 'scale' | 'sections' | 'lecturers'

const DASHBOARD_FILTER_KEYS = [
  'academic_year',
  'semester_code',
  'faculty_code',
  'major_code',
  'year_label',
]

const PAGE_SIZE = 15

function formatSemesterLabel(
  key: string | null,
  rawLabel: string,
  academicYear?: string | number | null
) {
  const code = (key || rawLabel).trim()
  if (!academicYear) return code
  const ayStr = String(academicYear).trim()
  if (code.includes(ayStr)) return code
  return `${code} · ${ayStr}`
}

function formatClassStatus(status: string) {
  switch (status.toUpperCase()) {
    case 'OPEN':
    case 'ACTIVE':
      return 'Đang mở'
    case 'CLOSED':
    case 'COMPLETED':
      return 'Đã kết thúc'
    case 'CANCELLED':
      return 'Đã hủy'
    case 'DRAFT':
      return 'Dự thảo'
    default:
      return status
  }
}

function CompactBarChart({
  title,
  chart,
  horizontal = false,
  onBarClick,
}: {
  title: string
  chart: ManagerChart
  horizontal?: boolean
  onBarClick?: (key: string | null, label: string) => void
}) {
  const data = chart.items.slice(0, 8).map((item) => ({
    key: item.key,
    label: item.label.length > 22 ? `${item.label.slice(0, 21)}…` : item.label,
    fullLabel: item.label,
    value: item.value,
  }))

  return (
    <Card title={title}>
      <div className="p-3.5">
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {horizontal ? (
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={145}
                  tick={{ fontSize: 11, fill: '#172033' }}
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatNumber(Number(value ?? 0))} ${chart.unit_label}`,
                    'Số lượng',
                  ]}
                  labelFormatter={(_, payload) => {
                    const p = payload?.[0]?.payload as { fullLabel?: string } | undefined
                    return p?.fullLabel ?? ''
                  }}
                />
                <Bar
                  dataKey="value"
                  fill="#BE123C"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={20}
                  className={onBarClick ? 'cursor-pointer' : undefined}
                  onClick={(entry) => {
                    const payload = entry as unknown as { key?: string | null; fullLabel?: string }
                    if (onBarClick && payload) {
                      onBarClick(payload.key ?? null, payload.fullLabel ?? '')
                    }
                  }}
                />
              </BarChart>
            ) : (
              <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#172033' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  formatter={(value) => [
                    `${formatNumber(Number(value ?? 0))} ${chart.unit_label}`,
                    'Số lượng',
                  ]}
                  labelFormatter={(_, payload) => {
                    const p = payload?.[0]?.payload as { fullLabel?: string } | undefined
                    return p?.fullLabel ?? ''
                  }}
                />
                <Bar
                  dataKey="value"
                  fill="#BE123C"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                  className={onBarClick ? 'cursor-pointer' : undefined}
                  onClick={(entry) => {
                    const payload = entry as unknown as { key?: string | null; fullLabel?: string }
                    if (onBarClick && payload) {
                      onBarClick(payload.key ?? null, payload.fullLabel ?? '')
                    }
                  }}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  )
}

function PaginationBar({
  total,
  limit,
  offset,
  onPageChange,
}: {
  total: number
  limit: number
  offset: number
  onPageChange: (nextOffset: number) => void
}) {
  if (total <= limit) return null
  const currentPage = Math.floor(offset / limit) + 1
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const start = offset + 1
  const end = Math.min(offset + limit, total)

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
      <span>
        Hiển thị {formatNumber(start)}–{formatNumber(end)} / {formatNumber(total)}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          disabled={offset === 0}
          onClick={() => onPageChange(Math.max(0, offset - limit))}
        >
          Trước
        </Button>
        <span className="tabular-nums">
          Trang {currentPage}/{totalPages}
        </span>
        <Button
          variant="outline"
          disabled={offset + limit >= total}
          onClick={() => onPageChange(offset + limit)}
        >
          Sau
        </Button>
      </div>
    </div>
  )
}

function TeachingAnalyticsContent() {
  const [tab, setTab] = useState<TeachingTab>('scale')
  const [filters, setFilters] = useState<Record<string, string>>({})

  // Drill-down & table states
  const [coursesOffset, setCoursesOffset] = useState(0)
  const [lecturersOffset, setLecturersOffset] = useState(0)
  const [sectionsOffset, setSectionsOffset] = useState(0)
  const [sectionSearch, setSectionSearch] = useState('')
  const [sectionCourseCode, setSectionCourseCode] = useState('')
  const [unassignedOnly, setUnassignedOnly] = useState(false)
  const [sortBy, setSortBy] = useState<TeachingSectionsFilters['sort_by']>('class_code')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const dashboardQuery = useQuery({
    queryKey: ['manager', 'dashboard', 'academic', 'teaching', filters],
    queryFn: () =>
      API_ManagerDashboard({
        domain: 'academic',
        ...filters,
      }),
    placeholderData: (prev) => prev,
  })

  const sharedTeachingFilters = {
    academic_year: filters.academic_year || undefined,
    semester_code: filters.semester_code || undefined,
    faculty_code: filters.faculty_code || undefined,
  }

  const coursesQuery = useQuery({
    queryKey: ['manager', 'academic', 'teaching', 'courses', sharedTeachingFilters, coursesOffset],
    queryFn: () =>
      API_ManagerTeachingCourses({
        ...sharedTeachingFilters,
        limit: PAGE_SIZE,
        offset: coursesOffset,
      }),
    enabled: tab === 'scale',
    placeholderData: (prev) => prev,
  })

  const sectionsQuery = useQuery({
    queryKey: [
      'manager',
      'academic',
      'teaching',
      'sections',
      sharedTeachingFilters,
      sectionCourseCode,
      sectionSearch,
      unassignedOnly,
      sortBy,
      sortDir,
      sectionsOffset,
    ],
    queryFn: () =>
      API_ManagerTeachingSections({
        ...sharedTeachingFilters,
        course_code: sectionCourseCode || undefined,
        search: sectionSearch.trim() || undefined,
        unassigned_only: unassignedOnly || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        limit: PAGE_SIZE,
        offset: sectionsOffset,
      }),
    enabled: tab === 'sections',
    placeholderData: (prev) => prev,
  })

  const lecturersQuery = useQuery({
    queryKey: [
      'manager',
      'academic',
      'teaching',
      'lecturers',
      sharedTeachingFilters,
      lecturersOffset,
    ],
    queryFn: () =>
      API_ManagerTeachingLecturers({
        ...sharedTeachingFilters,
        limit: PAGE_SIZE,
        offset: lecturersOffset,
      }),
    enabled: tab === 'lecturers',
    placeholderData: (prev) => prev,
  })

  const dashboard = dashboardQuery.data
  const metrics = dashboard?.metrics ?? []
  const charts = dashboard?.charts ?? []

  const totalClasses = metrics.find((m) => m.metric_key === 'total_classes')
  const totalEnrollments = metrics.find((m) => m.metric_key === 'total_enrollments')
  const enrolledStudents = metrics.find((m) => m.metric_key === 'enrolled_students_in_period')
  const unassignedSections = metrics.find((m) => m.metric_key === 'unassigned_sections')
  const assignedLecturers = metrics.find((m) => m.metric_key === 'assigned_lecturers_count')

  // Sĩ số trung bình mỗi lớp = total_enrollments / total_classes (chỉ tính khi cả 2 cùng AVAILABLE và mẫu số > 0)
  const avgClassSizeMetric: ManagerMetricValue = {
    metric_key: 'avg_class_size',
    business_label: 'Sĩ số trung bình mỗi lớp',
    business_definition:
      'Tính bằng tổng lượt đăng ký học phần chia cho tổng số lớp học phần trong cùng phạm vi bộ lọc.',
    counting_unit: 'enrollment_per_class',
    unit_label: 'lượt/lớp',
    data_source: 'app.enrollment / app.class',
    aggregation_formula: 'ROUND(total_enrollments * 1.0 / total_classes, 1)',
    supported_filters: totalClasses?.supported_filters ?? [],
    required_permissions: ['ACADEMIC_MANAGER'],
    value:
      totalClasses?.availability_status === 'AVAILABLE' &&
      totalEnrollments?.availability_status === 'AVAILABLE' &&
      totalClasses.value != null &&
      totalClasses.value > 0 &&
      totalEnrollments.value != null
        ? Math.round((totalEnrollments.value / totalClasses.value) * 10) / 10
        : null,
    availability_status:
      totalClasses?.availability_status === 'AVAILABLE' &&
      totalEnrollments?.availability_status === 'AVAILABLE' &&
      totalClasses.value != null &&
      totalClasses.value > 0
        ? 'AVAILABLE'
        : totalClasses?.availability_status === 'NO_DATA' ||
            totalEnrollments?.availability_status === 'NO_DATA'
          ? 'NO_DATA'
          : 'NOT_EVALUATED',
  }

  const classesBySemester = charts.find((c) => c.chart_id === 'classes_by_semester')
  const sectionsByFaculty = charts.find((c) => c.chart_id === 'sections_by_faculty')
  const classSizeDistribution = charts.find((c) => c.chart_id === 'class_size_distribution')
  const enrollmentsByCourse = charts.find((c) => c.chart_id === 'enrollments_by_course')
  const avgClassSizeByFaculty = charts.find((c) => c.chart_id === 'avg_class_size_by_faculty')
  const lecturerDistribution = charts.find((c) => c.chart_id === 'classes_by_lecturer')

  const filterGroups = dashboard?.filters ?? []
  const visibleFilters = DASHBOARD_FILTER_KEYS.map((k) =>
    filterGroups.find((f) => f.key === k)
  ).filter((f): f is NonNullable<typeof f> => Boolean(f))

  function changeFilter(key: string, value: string) {
    setFilters((prev) => {
      const next = { ...prev }
      if (value) next[key] = value
      else delete next[key]
      return next
    })
    setCoursesOffset(0)
    setLecturersOffset(0)
    setSectionsOffset(0)
  }

  function drillDownToSections(opts: {
    facultyCode?: string
    courseCode?: string
    unassigned?: boolean
  }) {
    if (opts.facultyCode !== undefined) {
      setFilters((prev) => ({ ...prev, faculty_code: opts.facultyCode! }))
    }
    if (opts.courseCode !== undefined) {
      setSectionCourseCode(opts.courseCode)
    }
    if (opts.unassigned !== undefined) {
      setUnassignedOnly(opts.unassigned)
    }
    setSectionsOffset(0)
    setTab('sections')
  }

  const semesterItems = (classesBySemester?.items ?? []).map((item) => ({
    ...item,
    cleanLabel: formatSemesterLabel(item.key, item.label, item.extra?.academic_year),
  }))

  const hasFilters = Object.keys(filters).length > 0

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Calendar />}
        title="Tổ chức giảng dạy"
        subtitle="Phân tích quy mô lớp học phần, lượt đăng ký và phân bổ nguồn lực giảng dạy."
      />

      {/* Business Filters */}
      {visibleFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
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
            <Button
              variant="outline"
              onClick={() => {
                setFilters({})
                setCoursesOffset(0)
                setLecturersOffset(0)
                setSectionsOffset(0)
              }}
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>
      )}

      {dashboardQuery.isPending ? (
        <LoadingState label="Đang tải dữ liệu tổ chức giảng dạy…" />
      ) : dashboardQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(
            dashboardQuery.error,
            'Không thể tải dữ liệu tổ chức giảng dạy.'
          )}
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : (
        <div aria-busy={dashboardQuery.isFetching} className="space-y-4">
          {/* 4 KPI Cards on 1 Row */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ManagerKpiCard
              metric={totalClasses}
              fallbackTitle="Tổng lớp học phần"
              icon={<BookOpen className="size-4" />}
            />
            <ManagerKpiCard
              metric={totalEnrollments}
              fallbackTitle="Tổng lượt đăng ký học phần"
              icon={<ClipboardList className="size-4" />}
            />
            <ManagerKpiCard
              metric={enrolledStudents}
              fallbackTitle="Sinh viên đăng ký duy nhất"
              icon={<Users className="size-4" />}
            />
            <ManagerKpiCard
              metric={avgClassSizeMetric}
              fallbackTitle="Sĩ số trung bình mỗi lớp"
              icon={<BarChart3 className="size-4" />}
            />
          </div>

          {/* Analytics Workspace Tabs */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap gap-6 border-b border-slate-200 px-4">
              {[
                { id: 'scale' as const, label: 'Quy mô giảng dạy' },
                { id: 'sections' as const, label: 'Lớp học phần' },
                { id: 'lecturers' as const, label: 'Phân bổ giảng viên' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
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

            {tab === 'scale' && (
              <div className="space-y-4 p-4">
                {/* So sánh quy mô giữa các học kỳ: compact info nếu chỉ có 1 học kỳ, chart nếu >= 2 học kỳ */}
                {semesterItems.length === 1 && semesterItems[0] ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Học kỳ hiện hành trong phạm vi lọc
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[#172033]">
                        {semesterItems[0].cleanLabel}
                      </p>
                    </div>
                    <p className="text-lg font-bold tabular-nums text-[#BE123C]">
                      {formatNumber(semesterItems[0].value)} lớp học phần
                    </p>
                  </div>
                ) : semesterItems.length > 1 && classesBySemester ? (
                  <CompactBarChart
                    title="So sánh số lớp học phần theo học kỳ"
                    chart={{
                      ...classesBySemester,
                      items: semesterItems.map((i) => ({
                        ...i,
                        label: i.cleanLabel,
                      })),
                    }}
                  />
                ) : null}

                {/* Hàng 1: Lớp học phần theo khoa & Phân bố sĩ số lớp học phần */}
                {(sectionsByFaculty?.items.length || classSizeDistribution?.items.length) ? (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {sectionsByFaculty && sectionsByFaculty.items.length > 0 && (
                      <CompactBarChart
                        title="Lớp học phần theo khoa"
                        chart={sectionsByFaculty}
                        horizontal
                        onBarClick={(key) => {
                          if (key) drillDownToSections({ facultyCode: key })
                        }}
                      />
                    )}
                    {classSizeDistribution && classSizeDistribution.items.length > 0 && (
                      <CompactBarChart
                        title="Phân bố sĩ số lớp học phần"
                        chart={classSizeDistribution}
                      />
                    )}
                  </div>
                ) : null}

                {/* Hàng 2: Lượt đăng ký theo học phần & Sĩ số trung bình theo khoa */}
                {(enrollmentsByCourse?.items.length || avgClassSizeByFaculty?.items.length) ? (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {enrollmentsByCourse && enrollmentsByCourse.items.length > 0 && (
                      <CompactBarChart
                        title="Lượt đăng ký theo học phần"
                        chart={enrollmentsByCourse}
                        horizontal
                        onBarClick={(key) => {
                          if (key) drillDownToSections({ courseCode: key })
                        }}
                      />
                    )}
                    {avgClassSizeByFaculty && avgClassSizeByFaculty.items.length > 0 && (
                      <CompactBarChart
                        title="Sĩ số trung bình theo khoa"
                        chart={avgClassSizeByFaculty}
                        horizontal
                      />
                    )}
                  </div>
                ) : null}

                {/* Bảng tổng hợp theo học phần */}
                <Card title="Tổng hợp lượt đăng ký theo học phần">
                  {coursesQuery.isPending ? (
                    <LoadingState label="Đang tải danh sách học phần…" />
                  ) : coursesQuery.isError ? (
                    <ErrorState
                      message={getApiErrorMessage(
                        coursesQuery.error,
                        'Không thể tải thống kê theo học phần.'
                      )}
                      onRetry={() => void coursesQuery.refetch()}
                    />
                  ) : !coursesQuery.data?.items.length ? (
                    <div className="p-4">
                      <EmptyState title="Chưa có dữ liệu học phần trong phạm vi lọc" />
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                            <tr>
                              <th className="px-4 py-2.5">Mã học phần</th>
                              <th className="px-4 py-2.5">Tên học phần</th>
                              <th className="px-4 py-2.5 text-right">Số lớp</th>
                              <th className="px-4 py-2.5 text-right">Lượt đăng ký</th>
                              <th className="px-4 py-2.5 text-right">SV duy nhất</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {coursesQuery.data.items.map((row) => (
                              <tr
                                key={row.course_code}
                                onClick={() =>
                                  drillDownToSections({ courseCode: row.course_code })
                                }
                                className="cursor-pointer transition-colors hover:bg-rose-50/40"
                              >
                                <td className="px-4 py-2.5 font-medium text-[#BE123C]">
                                  {row.course_code}
                                </td>
                                <td className="px-4 py-2.5 text-[#172033]">{row.course_name}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatNumber(row.section_count)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatNumber(row.enrollment_count)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatNumber(row.unique_students)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <PaginationBar
                        total={coursesQuery.data.total}
                        limit={coursesQuery.data.limit}
                        offset={coursesQuery.data.offset}
                        onPageChange={setCoursesOffset}
                      />
                    </>
                  )}
                </Card>
              </div>
            )}

            {tab === 'sections' && (
              <div className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={sectionSearch}
                        onChange={(e) => {
                          setSectionSearch(e.target.value)
                          setSectionsOffset(0)
                        }}
                        placeholder="Tìm mã lớp, học phần, giảng viên…"
                        className={cn(filterControlClassName, 'w-64 pl-8')}
                      />
                    </div>
                    <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={unassignedOnly}
                        onChange={(e) => {
                          setUnassignedOnly(e.target.checked)
                          setSectionsOffset(0)
                        }}
                        className="accent-[#BE123C]"
                      />
                      Chưa phân công giảng viên
                    </label>
                    {sectionCourseCode && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSectionCourseCode('')
                          setSectionsOffset(0)
                        }}
                      >
                        Học phần: {sectionCourseCode} ×
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Sắp xếp theo"
                      className={filterControlClassName}
                      value={sortBy}
                      onChange={(e) => {
                        setSortBy(e.target.value as TeachingSectionsFilters['sort_by'])
                        setSectionsOffset(0)
                      }}
                    >
                      <option value="class_code">Sắp xếp: Mã lớp</option>
                      <option value="course_name">Sắp xếp: Tên học phần</option>
                      <option value="enrolled_count">Sắp xếp: Lượt đăng ký</option>
                      <option value="max_capacity">Sắp xếp: Sĩ số tối đa</option>
                      <option value="semester_label">Sắp xếp: Học kỳ</option>
                    </select>
                    <select
                      aria-label="Thứ tự sắp xếp"
                      className={filterControlClassName}
                      value={sortDir}
                      onChange={(e) => {
                        setSortDir(e.target.value as 'asc' | 'desc')
                        setSectionsOffset(0)
                      }}
                    >
                      <option value="asc">Tăng dần</option>
                      <option value="desc">Giảm dần</option>
                    </select>
                  </div>
                </div>

                {sectionsQuery.isPending ? (
                  <LoadingState label="Đang tải danh sách lớp học phần…" />
                ) : sectionsQuery.isError ? (
                  <ErrorState
                    message={getApiErrorMessage(
                      sectionsQuery.error,
                      'Không thể tải danh sách lớp học phần.'
                    )}
                    onRetry={() => void sectionsQuery.refetch()}
                  />
                ) : !sectionsQuery.data?.items.length ? (
                  <EmptyState title="Không có lớp học phần phù hợp" />
                ) : (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-4 py-2.5">Mã lớp học phần</th>
                            <th className="px-4 py-2.5">Học phần</th>
                            <th className="px-4 py-2.5">Khoa quản lý</th>
                            <th className="px-4 py-2.5">Giảng viên phụ trách</th>
                            <th className="px-4 py-2.5 text-right">Lượt đăng ký</th>
                            <th className="px-4 py-2.5">Học kỳ</th>
                            <th className="px-4 py-2.5">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sectionsQuery.data.items.map((sec) => (
                            <tr key={sec.class_id} className="hover:bg-slate-50/60">
                              <td className="px-4 py-2.5 font-medium text-[#172033]">
                                {sec.class_code}
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="font-medium text-[#172033]">{sec.course_name}</span>
                                <span className="ml-1.5 text-xs text-slate-500">
                                  ({sec.course_code})
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-slate-600">
                                {sec.faculty_name ?? '—'}
                              </td>
                              <td className="px-4 py-2.5">
                                {sec.lecturer_name ? (
                                  <span className="text-[#172033]">{sec.lecturer_name}</span>
                                ) : (
                                  <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                                    Chưa phân công
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums">
                                {formatNumber(sec.enrolled_count)}
                                {sec.max_capacity != null ? (
                                  <span className="text-xs text-slate-400">
                                    {' '}
                                    / {formatNumber(sec.max_capacity)}
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600">
                                {formatSemesterLabel(
                                  sec.semester_label,
                                  sec.semester_label,
                                  sec.academic_year
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-xs font-medium text-slate-700">
                                {formatClassStatus(sec.class_status)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <PaginationBar
                      total={sectionsQuery.data.total}
                      limit={sectionsQuery.data.limit}
                      offset={sectionsQuery.data.offset}
                      onPageChange={setSectionsOffset}
                    />
                  </div>
                )}
              </div>
            )}

            {tab === 'lecturers' && (
              <div className="space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Giảng viên duy nhất được phân công
                      </p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-[#172033]">
                        {assignedLecturers?.value != null
                          ? `${formatNumber(assignedLecturers.value)} giảng viên`
                          : lecturersQuery.data
                            ? `${formatNumber(lecturersQuery.data.assigned_lecturers_count)} giảng viên`
                            : 'Chưa đánh giá'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Lớp học phần chưa phân công giảng viên
                      </p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-[#BE123C]">
                        {unassignedSections?.value != null
                          ? `${formatNumber(unassignedSections.value)} lớp`
                          : 'Chưa đánh giá'}
                      </p>
                    </div>
                    {unassignedSections?.value != null && unassignedSections.value > 0 && (
                      <Button
                        variant="outline"
                        onClick={() => drillDownToSections({ unassigned: true })}
                      >
                        Xem danh sách lớp
                      </Button>
                    )}
                  </div>
                </div>

                {lecturerDistribution && lecturerDistribution.items.length > 0 && (
                  <CompactBarChart
                    title="Số lớp học phần theo giảng viên"
                    chart={lecturerDistribution}
                    horizontal
                  />
                )}

                <Card title="Phân bổ lớp học phần theo giảng viên">
                  {lecturersQuery.isPending ? (
                    <LoadingState label="Đang tải danh sách phân bổ giảng viên…" />
                  ) : lecturersQuery.isError ? (
                    <ErrorState
                      message={getApiErrorMessage(
                        lecturersQuery.error,
                        'Không thể tải dữ liệu phân bổ giảng viên.'
                      )}
                      onRetry={() => void lecturersQuery.refetch()}
                    />
                  ) : !lecturersQuery.data?.items.length ? (
                    <div className="p-4">
                      <EmptyState title="Chưa có dữ liệu phân công giảng viên trong phạm vi lọc" />
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                            <tr>
                              <th className="px-4 py-2.5">Mã nhân sự</th>
                              <th className="px-4 py-2.5">Giảng viên</th>
                              <th className="px-4 py-2.5">Khoa</th>
                              <th className="px-4 py-2.5 text-right">Số lớp phụ trách</th>
                              <th className="px-4 py-2.5 text-right">Lượt đăng ký thuộc lớp</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {lecturersQuery.data.items.map((lec) => (
                              <tr key={lec.lecturer_id} className="hover:bg-slate-50/60">
                                <td className="px-4 py-2.5 text-slate-600">
                                  {lec.employee_code ?? '—'}
                                </td>
                                <td className="px-4 py-2.5 font-medium text-[#172033]">
                                  {lec.lecturer_name}
                                </td>
                                <td className="px-4 py-2.5 text-slate-600">
                                  {lec.faculties.length > 0 ? lec.faculties.join(', ') : '—'}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatNumber(lec.classes_count)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatNumber(lec.assigned_enrollments_count)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <PaginationBar
                        total={lecturersQuery.data.total}
                        limit={lecturersQuery.data.limit}
                        offset={lecturersQuery.data.offset}
                        onPageChange={setLecturersOffset}
                      />
                    </>
                  )}
                </Card>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function AcademicTeachingAnalyticsView() {
  return (
    <ManagerGate>
      {(context) => {
        const hasScope = context.domains.some((d) => d.domain === 'academic')
        if (!hasScope) {
          return <EmptyState title="Bạn không có quyền truy cập phân hệ Đào tạo" />
        }
        return <TeachingAnalyticsContent />
      }}
    </ManagerGate>
  )
}
