'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { BarChart3, BookOpen, Calendar, ClipboardList, Search, UserX, Users } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ManagerDashboard,
  API_ManagerTeachingCourses,
  API_ManagerTeachingLecturers,
  API_ManagerTeachingSections,
} from '@/api/manager/analytics'
import type {
  BreakdownItem,
  FillBand,
  ManagerChart,
  ManagerMetricValue,
  TeachingSectionsFilters,
} from '@/api/manager/analytics'
import { DecisionChartView } from '@/components/ai/decision-chart'
import { ChartCard } from '@/components/charts/chart-card'
import { ComparisonChart, TrendChart } from '@/components/charts/dashboard-charts'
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
import { ClassFillBlock, FILL_BAND_LABELS, fillTone } from './class-fill-block'
import { ManagerGate } from './report-parts'
import { semesterSeries } from './semester-series'

type TeachingTab = 'scale' | 'sections' | 'lecturers'

// Lớp học phần chỉ lọc được theo học kỳ và khoa; Ngành, Khóa là thuộc tính của sinh viên nên
// lọc theo đó không làm thay đổi danh sách lớp (đã bỏ để tránh hiểu nhầm).
const DASHBOARD_FILTER_KEYS = ['academic_year', 'semester_code', 'faculty_code']

const PAGE_SIZE = 15

function formatSemesterLabel(
  key: string | null,
  rawLabel: string,
  academicYear?: string | number | null
) {
  const code = (key || rawLabel).trim()
  if (!academicYear) return code
  const ayStr = String(academicYear).trim()
  // "HK1-2026-2027" + "2026-2027" -> "HK1 · 2026-2027" (giống nhãn học kỳ ở backend).
  const short = code.endsWith(`-${ayStr}`) ? code.slice(0, -(ayStr.length + 1)) : code
  if (short.includes(ayStr)) return short
  return `${short} · ${ayStr}`
}

function fmtFill(value: number | null | undefined): string {
  if (value == null) return '—'
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

function metricText(metric: ManagerMetricValue | undefined): string {
  return metric?.availability_status === 'AVAILABLE' && metric.value != null
    ? formatNumber(metric.value)
    : '—'
}

const TOP_COURSES = 10

/** Top học phần đông nhất; nếu các học phần gần như bằng nhau thì nói thẳng ra. */
function buildCourseChart(items: BreakdownItem[]): DecisionChart | null {
  if (items.length === 0) return null
  const sorted = [...items].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
  const top = sorted.slice(0, TOP_COURSES)
  const rest = sorted.slice(TOP_COURSES)
  const values = sorted.map((i) => i.value)
  const max = Math.max(...values)
  const min = Math.min(...values)
  const avg = Math.round(values.reduce((n, v) => n + v, 0) / values.length)
  const first = sorted[0]!
  const restTotal = rest.reduce((n, i) => n + i.value, 0)
  return {
    title: 'Lượt đăng ký theo học phần',
    takeaway:
      max - min <= Math.max(2, max * 0.1)
        ? `${sorted.length} học phần đông tương đương nhau: từ ${formatNumber(min)} đến ${formatNumber(max)} lượt.`
        : `Đông nhất là ${first.label} với ${formatNumber(first.value)} lượt; trung bình ${formatNumber(avg)} lượt mỗi học phần.`,
    unit: '',
    bars: [
      ...top.map((i) => ({
        label: i.label,
        value: i.value,
        display: formatNumber(i.value),
        note: `${i.key ?? ''} · ${formatNumber(i.value)} lượt`,
        tone: 'focus' as const,
      })),
      ...(rest.length
        ? [
            {
              label: `Còn lại (${rest.length} HP)`,
              value: Math.round(restTotal / rest.length),
              display: `TB ${formatNumber(Math.round(restTotal / rest.length))}`,
              note: `${rest.length} học phần còn lại, tổng ${formatNumber(restTotal)} lượt`,
              tone: 'normal' as const,
            },
          ]
        : []),
    ],
    references: [{ label: `Trung bình ${formatNumber(avg)} lượt`, value: avg, tone: 'neutral' }],
  }
}

function buildStudentFacultyChart(
  enrollments: BreakdownItem[],
  sections: BreakdownItem[]
): DecisionChart | null {
  const rows = [...enrollments].sort((a, b) => b.value - a.value).slice(0, TOP_COURSES)
  if (rows.length === 0) return null
  const total = rows.reduce((n, r) => n + r.value, 0)
  const top = rows[0]!
  return {
    title: 'Lượt đăng ký theo khoa của sinh viên',
    takeaway: total
      ? `${top.label} chiếm ${fmtFill(Math.round((top.value * 1000) / total) / 10)} lượt đăng ký.`
      : 'Chưa có lượt đăng ký.',
    unit: '',
    bars: rows.map((r) => {
      const classes = sections.find((s) => s.key === r.key)?.value
      return {
        label: r.label,
        value: r.value,
        display: formatNumber(r.value),
        note: `${formatNumber(r.value)} lượt${classes != null ? ` · có mặt ở ${formatNumber(classes)} lớp` : ''}`,
        tone: 'focus' as const,
      }
    }),
  }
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
  return (
    <ChartCard title={title} subtitle={chart.unit_label}>
      <ComparisonChart
        points={chart.items}
        unit={chart.unit_label}
        orientation={horizontal ? 'horizontal' : 'column'}
        onSelect={onBarClick ? ({ key, label }) => onBarClick(key ?? null, label) : undefined}
      />
    </ChartCard>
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
  const [fillBand, setFillBand] = useState<FillBand | ''>('')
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
      fillBand,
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
        fill_band: fillBand || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        limit: PAGE_SIZE,
        offset: sectionsOffset,
      }),
    enabled: tab === 'sections',
    placeholderData: (prev) => prev,
  })

  // Tổng hợp lấp đầy trên toàn phạm vi lọc (backend tính trên mọi lớp, không phụ thuộc trang).
  const fillQuery = useQuery({
    queryKey: ['manager', 'academic', 'teaching', 'fill', sharedTeachingFilters],
    queryFn: () => API_ManagerTeachingSections({ ...sharedTeachingFilters, limit: 1, offset: 0 }),
    placeholderData: (prev) => prev,
    retry: false,
  })
  const fillSummary = fillQuery.data?.fill_summary ?? null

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
  // Khoa của lớp lấy qua khung chương trình; chưa lớp nào có khoa thì ẩn cột thay vì toàn "—"
  // (dòng ghi chú dưới bộ lọc đã giải thích vì sao).
  const showFaculty = (sectionsQuery.data?.items ?? []).some((sec) => sec.faculty_name)
  const sectionsByFaculty =
    charts.find((c) => c.chart_id === 'sections_by_faculty') ??
    charts.find((c) => c.chart_id === 'classes_by_faculty')
  const classSizeDistribution = charts.find((c) => c.chart_id === 'class_size_distribution')
  const enrollmentsByCourse = charts.find((c) => c.chart_id === 'enrollments_by_course')
  const lecturerDistribution = charts.find((c) => c.chart_id === 'classes_by_lecturer')
  const enrollmentsByFaculty = charts.find((c) => c.chart_id === 'enrollments_by_faculty')
  const courseChart = buildCourseChart(enrollmentsByCourse?.items ?? [])
  const facultyChart = buildStudentFacultyChart(
    enrollmentsByFaculty?.items ?? [],
    sectionsByFaculty?.items ?? []
  )

  const filterGroups = dashboard?.filters ?? []
  // Khoa xác định được lớp học phần (qua khung chương trình); chỉ những khoa này lọc lớp được.
  const classFaculties = new Set(
    (filterGroups.find((g) => g.key === 'faculty_code')?.options ?? [])
      .filter((o) => (o.class_count ?? 1) > 0)
      .map((o) => o.value)
  )

  function resetOffsets() {
    setCoursesOffset(0)
    setLecturersOffset(0)
    setSectionsOffset(0)
  }

  function drillDownToSections(opts: {
    facultyCode?: string
    courseCode?: string
    unassigned?: boolean
    fillBand?: FillBand | null
    search?: string
  }) {
    if (opts.fillBand !== undefined) {
      setFillBand(opts.fillBand ?? '')
      setSortBy('fill_rate')
      setSortDir(opts.fillBand === 'over' ? 'desc' : 'asc')
    }
    if (opts.search !== undefined) {
      setSectionSearch(opts.search)
    }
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

  const semesterTrend = semesterSeries(classesBySemester?.items ?? [])

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Calendar />}
        title="Tổ chức giảng dạy"
        description="Phân tích quy mô lớp học phần, lượt đăng ký và phân bổ nguồn lực giảng dạy."
      />

      <AcademicFilterBar
        groups={filterGroups}
        keys={DASHBOARD_FILTER_KEYS}
        mode="classes"
        values={filters}
        onChange={(next) => {
          setFilters(next)
          resetOffsets()
        }}
        onClear={() => {
          setFilters({})
          resetOffsets()
        }}
      />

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
          <KpiCardGrid label="Chỉ số giảng dạy">
            <KpiCard
              label="Lớp học phần"
              icon={<BookOpen className="size-4" />}
              accent="brand"
              value={metricText(totalClasses)}
              context={[
                coursesQuery.data ? `${formatNumber(coursesQuery.data.total)} học phần` : null,
                semesterItems.length === 1 && semesterItems[0]
                  ? semesterItems[0].cleanLabel
                  : semesterItems.length > 1
                    ? `${semesterItems.length} học kỳ`
                    : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            />
            <KpiCard
              label="Lượt đăng ký"
              icon={<ClipboardList className="size-4" />}
              accent="brand-dark"
              value={metricText(totalEnrollments)}
              context={
                enrolledStudents?.value != null
                  ? `${formatNumber(enrolledStudents.value)} sinh viên đăng ký`
                  : undefined
              }
            />
            <KpiCard
              label="Sĩ số trung bình"
              icon={<Users className="size-4" />}
              accent="green"
              value={
                avgClassSizeMetric.value != null
                  ? avgClassSizeMetric.value.toLocaleString('vi-VN')
                  : '—'
              }
              context="sinh viên mỗi lớp"
              title={avgClassSizeMetric.business_definition ?? undefined}
            />
            <KpiCard
              label="Lấp đầy lớp học phần"
              icon={<BarChart3 className="size-4" />}
              accent="amber"
              loading={fillQuery.isPending}
              value={fillSummary ? fmtFill(fillSummary.avg_fill_rate) : '—'}
              tone={
                fillSummary?.over_count
                  ? 'bad'
                  : fillSummary && (fillSummary.avg_fill_rate ?? 100) < fillSummary.low_threshold
                    ? 'warn'
                    : 'neutral'
              }
              context={
                fillSummary
                  ? `${formatNumber(fillSummary.enrolled_total)}/${formatNumber(fillSummary.capacity_total)} chỗ • ${formatNumber(fillSummary.low_count)} lớp vắng`
                  : undefined
              }
            />
            <KpiCard
              label="Chưa phân công giảng viên"
              icon={<UserX className="size-4" />}
              accent="rose"
              value={metricText(unassignedSections)}
              tone={(unassignedSections?.value ?? 0) > 0 ? 'bad' : 'neutral'}
              context={
                unassignedSections?.value == null
                  ? undefined
                  : unassignedSections.value > 0
                    ? 'lớp chưa có giảng viên'
                    : 'tất cả lớp đã có giảng viên'
              }
            />
          </KpiCardGrid>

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
                {/* So sánh giữa các học kỳ: chỉ vẽ khi có từ 2 học kỳ (1 học kỳ đã ghi ở thẻ chỉ số) */}
                {semesterItems.length > 1 && classesBySemester ? (
                  <ChartCard
                    title="Số lớp học phần theo học kỳ"
                    subtitle={classesBySemester.unit_label}
                  >
                    {semesterTrend.chronological ? (
                      <TrendChart
                        points={semesterTrend.points}
                        unit={classesBySemester.unit_label}
                      />
                    ) : (
                      <ComparisonChart
                        points={semesterTrend.points}
                        unit={classesBySemester.unit_label}
                      />
                    )}
                  </ChartCard>
                ) : null}

                {fillSummary && fillSummary.class_count > 0 && (
                  <ClassFillBlock
                    summary={fillSummary}
                    onSelectBand={(band) => drillDownToSections({ fillBand: band })}
                    onSelectClass={(code) => drillDownToSections({ search: code })}
                  />
                )}

                {!fillSummary &&
                  classSizeDistribution &&
                  classSizeDistribution.items.length > 0 && (
                    <CompactBarChart
                      title="Phân bố sĩ số lớp học phần"
                      chart={classSizeDistribution}
                    />
                  )}

                <div className="grid gap-4 lg:grid-cols-2">
                  <Card
                    title="Học phần có nhiều lượt đăng ký nhất"
                    subtitle="Lượt đăng ký theo học phần. Bấm vào một học phần để xem các lớp."
                  >
                    {courseChart ? (
                      <DecisionChartView
                        variant="columns"
                        chart={courseChart}
                        showCaption={false}
                        minBars={1}
                        onBarClick={(label) => {
                          const code = (enrollmentsByCourse?.items ?? []).find(
                            (i) => i.label === label
                          )?.key
                          if (code) drillDownToSections({ courseCode: code })
                        }}
                      />
                    ) : (
                      <EmptyState title="Chưa có lượt đăng ký trong phạm vi lọc" />
                    )}
                  </Card>
                  <Card
                    title="Lượt đăng ký học phần theo khoa"
                    subtitle="Theo khoa của sinh viên; một lớp có thể có sinh viên nhiều khoa"
                  >
                    {facultyChart ? (
                      <>
                        <DecisionChartView
                          variant="columns"
                          chart={facultyChart}
                          showCaption={false}
                          minBars={1}
                        />
                        {/* Chỉ cho bấm lọc khoa đã xác định được lớp (học phần gắn khung chương
                            trình); khoa khác bấm vào sẽ ra 0 lớp. */}
                        {classFaculties.size > 0 && (
                          <ul aria-label="Lọc theo nhóm" className="mt-2 flex flex-wrap gap-1.5">
                            {(enrollmentsByFaculty?.items ?? [])
                              .filter((i) => i.key && classFaculties.has(i.key))
                              .slice(0, 10)
                              .map((i) => (
                                <li key={i.key ?? i.label}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      i.key && drillDownToSections({ facultyCode: i.key })
                                    }
                                    className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:border-[#BE123C] hover:text-[#BE123C]"
                                  >
                                    {i.label}
                                  </button>
                                </li>
                              ))}
                          </ul>
                        )}
                      </>
                    ) : (
                      <EmptyState title="Chưa có số liệu theo khoa" />
                    )}
                  </Card>
                </div>

                {/* Bảng tổng hợp theo học phần */}
                <Card
                  title="Tất cả học phần"
                  subtitle="Bấm một học phần để xem các lớp của học phần đó"
                >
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
                              <th className="px-4 py-2.5">Học phần</th>
                              <th className="px-4 py-2.5 text-right">Số lớp</th>
                              <th className="px-4 py-2.5 text-right">Lượt đăng ký</th>
                              <th className="px-4 py-2.5 text-right">TB mỗi lớp</th>
                              <th className="px-4 py-2.5 text-right">Số sinh viên</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {coursesQuery.data.items.map((row) => (
                              <tr
                                key={row.course_code}
                                onClick={() => drillDownToSections({ courseCode: row.course_code })}
                                className="cursor-pointer transition-colors hover:bg-rose-50/40"
                              >
                                <td className="px-4 py-2.5">
                                  <span className="font-medium text-[#172033]">
                                    {row.course_name}
                                  </span>
                                  <span className="ml-1.5 text-xs text-slate-500">
                                    {row.course_code}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatNumber(row.section_count)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatNumber(row.enrollment_count)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                                  {row.section_count
                                    ? (
                                        Math.round(
                                          (row.enrollment_count * 10) / row.section_count
                                        ) / 10
                                      ).toLocaleString('vi-VN')
                                    : '—'}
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
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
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
                    {fillSummary && (
                      <select
                        aria-label="Mức lấp đầy"
                        className={filterControlClassName}
                        value={fillBand}
                        onChange={(e) => {
                          setFillBand(e.target.value as FillBand | '')
                          setSectionsOffset(0)
                        }}
                      >
                        <option value="">Mức lấp đầy: Tất cả</option>
                        {(['low', 'mid', 'full', 'over', 'no_capacity'] as const).map((band) => (
                          <option key={band} value={band}>
                            {FILL_BAND_LABELS(fillSummary)[band]}
                          </option>
                        ))}
                      </select>
                    )}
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
                      <option value="fill_rate">Sắp xếp: Tỷ lệ lấp đầy</option>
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
                            {showFaculty && <th className="px-4 py-2.5">Khoa quản lý</th>}
                            <th className="px-4 py-2.5">Giảng viên phụ trách</th>
                            <th className="px-4 py-2.5 text-right">Lượt đăng ký</th>
                            <th className="px-4 py-2.5 text-right">Lấp đầy</th>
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
                                <span className="font-medium text-[#172033]">
                                  {sec.course_name}
                                </span>
                                <span className="ml-1.5 text-xs text-slate-500">
                                  ({sec.course_code})
                                </span>
                              </td>
                              {showFaculty && (
                                <td className="px-4 py-2.5 text-slate-600">
                                  {sec.faculty_name ?? '—'}
                                </td>
                              )}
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
                              <td
                                className={cn(
                                  'px-4 py-2.5 text-right tabular-nums',
                                  fillSummary
                                    ? fillTone(sec.fill_rate, fillSummary)
                                    : 'text-slate-700'
                                )}
                              >
                                {fmtFill(sec.fill_rate)}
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
