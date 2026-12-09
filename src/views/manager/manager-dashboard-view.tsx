'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  BookOpen,
  Building2,
  ClipboardCheck,
  Copy,
  GraduationCap,
  LayoutDashboard,
  Percent,
  UserCheck,
  Users,
} from 'lucide-react'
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
import {
  API_ManagerDashboard,
  API_ManagerQualityDatasets,
} from '@/api/manager/analytics'
import type {
  DomainName,
  ManagerChart,
  ManagerDashboardFilters,
  ManagerMetricValue,
} from '@/api/manager/analytics'
import { API_ManagerIssueStats } from '@/api/manager/reports'
import type { ManagerContext } from '@/api/manager/reports'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { Skeleton } from '@/components/ui/skeleton'

import { ManagerKpiCard, formatMetricDisplay } from './metric-value'
import { ManagerGate } from './report-parts'

const DONUT_PALETTE = ['#BE123C', '#2563EB', '#16A34A', '#D97706', '#64748B']

const DOMAIN_HEADER: Record<DomainName, { title: string; subtitle: string }> = {
  academic: {
    title: 'Tổng quan đào tạo',
    subtitle: 'Giám sát quy mô, tổ chức giảng dạy và kết quả học tập',
  },
  admissions: {
    title: 'Tổng quan tuyển sinh',
    subtitle: 'Giám sát thí sinh, hồ sơ xét tuyển và xác nhận nhập học',
  },
  hr: {
    title: 'Tổng quan nhân sự',
    subtitle: 'Giám sát cơ cấu nhân sự, đội ngũ giảng viên và phân công',
  },
}

function getMetric(metrics: ManagerMetricValue[], key: string) {
  return metrics.find((m) => m.metric_key === key)
}

function getChart(charts: ManagerChart[], ...ids: string[]) {
  for (const id of ids) {
    const found = charts.find((c) => c.chart_id === id)
    if (found) return found
  }
  return undefined
}

function HorizontalBarCard({
  title,
  chart,
  emptyLabel,
}: {
  title: string
  chart?: ManagerChart
  emptyLabel: string
}) {
  const items = (chart?.items ?? []).slice(0, 6).map((item) => ({
    label: item.label.length > 22 ? `${item.label.slice(0, 21)}…` : item.label,
    fullLabel: item.label,
    value: item.value,
  }))

  return (
    <Card title={title}>
      <div className="p-3.5">
        {items.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{emptyLabel}</p>
        ) : (
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={items}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={145}
                  tick={{ fontSize: 11, fill: '#172033' }}
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatNumber(Number(value ?? 0))} ${chart?.unit_label ?? ''}`.trim(),
                    'Số lượng',
                  ]}
                  labelFormatter={(_, payload) => {
                    const p = payload?.[0]?.payload as { fullLabel?: string } | undefined
                    return p?.fullLabel ?? ''
                  }}
                />
                <Bar dataKey="value" fill="#BE123C" radius={[0, 4, 4, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  )
}

function DonutBreakdownCard({
  title,
  segments,
  centerValue,
  centerLabel,
  emptyLabel,
}: {
  title: string
  segments: { label: string; value: number; color?: string }[]
  centerValue?: string
  centerLabel?: string
  emptyLabel: string
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0)

  return (
    <Card title={title}>
      <div className="p-3.5">
        {segments.length === 0 || total === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{emptyLabel}</p>
        ) : (
          <div className="grid items-center gap-3 sm:grid-cols-12">
            <div className="relative h-[190px] w-full sm:col-span-6">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={segments}
                    dataKey="value"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={segments.length > 1 ? 2 : 0}
                  >
                    {segments.map((s, idx) => (
                      <Cell
                        key={s.label}
                        fill={s.color ?? DONUT_PALETTE[idx % DONUT_PALETTE.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => {
                      const num = Number(value ?? 0)
                      const pct = total > 0 ? Math.round((num / total) * 100) : 0
                      return [`${formatNumber(num)} (${pct}%)`, 'Số lượng']
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              {centerValue && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-base font-bold tabular-nums text-[#172033]">
                    {centerValue}
                  </span>
                  {centerLabel && <span className="text-[10px] text-slate-500">{centerLabel}</span>}
                </div>
              )}
            </div>
            <ul className="space-y-2 text-xs sm:col-span-6">
              {segments.map((s, idx) => {
                const pct = total > 0 ? Math.round((s.value / total) * 100) : 0
                return (
                  <li key={s.label} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: s.color ?? DONUT_PALETTE[idx % DONUT_PALETTE.length],
                        }}
                      />
                      <span className="truncate text-slate-700">{s.label}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#172033]">
                      {formatNumber(s.value)} ({pct}%)
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </Card>
  )
}

function DomainDashboardContent({ domain }: { domain: DomainName }) {
  const [filters, setFilters] = useState<Record<string, string>>({})

  const queryParams: ManagerDashboardFilters = {
    domain,
    ...filters,
    ...(filters.dataset_id ? { dataset_id: Number(filters.dataset_id) } : {}),
  }

  const dashboardQuery = useQuery({
    queryKey: ['manager', 'dashboard', domain, filters],
    queryFn: () => API_ManagerDashboard(queryParams),
    placeholderData: (prev) => prev,
  })

  const qualityQuery = useQuery({
    queryKey: ['manager', 'quality', 'datasets', domain],
    queryFn: () => API_ManagerQualityDatasets({ domain }),
    retry: false,
  })

  const issueStatsQuery = useQuery({
    queryKey: ['manager', 'issues', 'stats', domain],
    queryFn: () => API_ManagerIssueStats({ domain }),
    retry: false,
  })

  const dashboard = dashboardQuery.data
  const header = DOMAIN_HEADER[domain]
  const hasActiveFilters = Object.keys(filters).length > 0

  function changeFilter(key: string, value: string) {
    setFilters((prev) => {
      const next = { ...prev }
      if (value) next[key] = value
      else delete next[key]
      return next
    })
  }

  const metrics = dashboard?.metrics ?? []
  const charts = dashboard?.charts ?? []
  const qualityItems = qualityQuery.data?.items ?? []
  const datasetsWithIssues = qualityItems.filter((item) => item.open_issues > 0).length
  const totalOpenIssues = issueStatsQuery.data?.assigned ?? null
  const anyGoldUpdated = qualityItems.some((item) => item.gold_updated)
  const allGoldUpdated = qualityItems.length > 0 && qualityItems.every((item) => item.gold_updated)

  const dataStatusLabel =
    qualityItems.length === 0
      ? 'Chưa có dữ liệu'
      : allGoldUpdated
        ? 'Đã cập nhật'
        : anyGoldUpdated
          ? 'Cập nhật một phần'
          : 'Chờ đồng bộ Gold'

  // Build domain-specific KPIs, charts, and attention items using stable metric_key / chart_id
  let kpis: { metric?: ManagerMetricValue; fallbackTitle: string; icon: React.ReactNode }[] = []
  let leftChart: React.ReactNode = null
  let rightChart: React.ReactNode = null
  let attentionItems: { label: string; value: string; href: string }[] = []

  if (domain === 'academic') {
    const activeStudents = getMetric(metrics, 'active_students')
    const totalClasses = getMetric(metrics, 'total_classes')
    const passRate = getMetric(metrics, 'pass_rate')
    const completionRate = getMetric(metrics, 'grade_completion_rate')
    const passed = getMetric(metrics, 'passed_enrollments')
    const failed = getMetric(metrics, 'failed_enrollments')
    const ungraded = getMetric(metrics, 'ungraded_enrollments')

    kpis = [
      { metric: activeStudents, fallbackTitle: 'Sinh viên đang học', icon: <Users className="size-4" /> },
      { metric: totalClasses, fallbackTitle: 'Lớp học phần', icon: <BookOpen className="size-4" /> },
      { metric: passRate, fallbackTitle: 'Tỷ lệ học phần đạt', icon: <GraduationCap className="size-4" /> },
      { metric: completionRate, fallbackTitle: 'Tiến độ có kết quả', icon: <ClipboardCheck className="size-4" /> },
    ]

    leftChart = (
      <HorizontalBarCard
        title="Sinh viên theo khoa"
        chart={getChart(charts, 'students_by_faculty')}
        emptyLabel="Chưa có số liệu phân bổ sinh viên theo khoa."
      />
    )

    const gradeSegments =
      passed?.availability_status === 'AVAILABLE' &&
      failed?.availability_status === 'AVAILABLE' &&
      passed.value != null &&
      failed.value != null
        ? [
            { label: 'Đạt', value: passed.value, color: '#16A34A' },
            { label: 'Không đạt', value: failed.value, color: '#BE123C' },
          ]
        : []

    rightChart = (
      <DonutBreakdownCard
        title="Kết quả học tập"
        segments={gradeSegments}
        centerValue={
          passRate?.availability_status === 'AVAILABLE' && passRate.value != null
            ? `${formatNumber(passRate.value)}%`
            : undefined
        }
        centerLabel="Tỷ lệ đạt"
        emptyLabel="Chưa có dữ liệu điểm tổng kết để thống kê."
      />
    )

    attentionItems = [
      {
        label: 'Lượt đăng ký chưa cập nhật điểm',
        value: formatMetricDisplay(ungraded),
        href: '/manager/academic/grades',
      },
      {
        label: 'Yêu cầu hiệu chỉnh dữ liệu đang mở',
        value: totalOpenIssues != null ? formatNumber(totalOpenIssues) : '—',
        href: '/manager/issues',
      },
      {
        label: 'Bộ dữ liệu có vấn đề chất lượng',
        value: qualityItems.length > 0 ? `${formatNumber(datasetsWithIssues)} bộ` : '—',
        href: '/manager/supervision',
      },
    ]
  } else if (domain === 'admissions') {
    const uniqueApplicants = getMetric(metrics, 'unique_applicants')
    const totalApplications = getMetric(metrics, 'total_applications')
    const acceptanceRate = getMetric(metrics, 'acceptance_rate')
    const confirmationRate = getMetric(metrics, 'confirmation_rate')
    const pendingCount = getMetric(metrics, 'pending_count')
    const admittedCount = getMetric(metrics, 'admitted_count')
    const confirmedCount = getMetric(metrics, 'confirmed_count')

    kpis = [
      { metric: uniqueApplicants, fallbackTitle: 'Thí sinh duy nhất', icon: <Users className="size-4" /> },
      { metric: totalApplications, fallbackTitle: 'Tổng hồ sơ xét tuyển', icon: <Copy className="size-4" /> },
      { metric: acceptanceRate, fallbackTitle: 'Tỷ lệ trúng tuyển', icon: <Percent className="size-4" /> },
      { metric: confirmationRate, fallbackTitle: 'Tỷ lệ xác nhận nhập học', icon: <UserCheck className="size-4" /> },
    ]

    leftChart = (
      <HorizontalBarCard
        title="Hồ sơ theo ngành"
        chart={getChart(charts, 'breakdown_by_major')}
        emptyLabel="Chưa có số liệu hồ sơ theo ngành."
      />
    )

    const methodChart = getChart(charts, 'breakdown_by_method')
    rightChart = (
      <DonutBreakdownCard
        title="Phương thức xét tuyển"
        segments={(methodChart?.items ?? []).map((item) => ({
          label: item.label,
          value: item.value,
        }))}
        emptyLabel="Chưa có số liệu phân bổ theo phương thức."
      />
    )

    const unconfirmedAdmitted =
      admittedCount?.availability_status === 'AVAILABLE' &&
      confirmedCount?.availability_status === 'AVAILABLE' &&
      admittedCount.value != null &&
      confirmedCount.value != null
        ? `${formatNumber(Math.max(0, admittedCount.value - confirmedCount.value))} hồ sơ`
        : '—'

    attentionItems = [
      {
        label: 'Hồ sơ chưa có kết quả cuối',
        value: formatMetricDisplay(pendingCount),
        href: '/manager/admissions/results',
      },
      {
        label: 'Hồ sơ trúng tuyển chưa xác nhận',
        value: unconfirmedAdmitted,
        href: '/manager/admissions/enrollment',
      },
      {
        label: 'Yêu cầu hiệu chỉnh dữ liệu đang mở',
        value: totalOpenIssues != null ? formatNumber(totalOpenIssues) : '—',
        href: '/manager/issues',
      },
    ]
  } else {
    const uniqueEmployees = getMetric(metrics, 'unique_employees')
    const activeEmployees = getMetric(metrics, 'active_employees')
    const totalLecturers = getMetric(metrics, 'total_lecturers')
    const totalDepartments = getMetric(metrics, 'total_departments')
    const activeAssignments = getMetric(metrics, 'active_assignments')

    kpis = [
      { metric: uniqueEmployees, fallbackTitle: 'Tổng nhân sự duy nhất', icon: <Users className="size-4" /> },
      { metric: activeEmployees, fallbackTitle: 'Nhân sự đang công tác', icon: <UserCheck className="size-4" /> },
      { metric: totalLecturers, fallbackTitle: 'Số giảng viên', icon: <GraduationCap className="size-4" /> },
      { metric: totalDepartments, fallbackTitle: 'Đơn vị công tác', icon: <Building2 className="size-4" /> },
    ]

    leftChart = (
      <HorizontalBarCard
        title="Nhân sự theo đơn vị"
        chart={getChart(charts, 'employees_by_department')}
        emptyLabel="Chưa có số liệu phân bổ nhân sự theo đơn vị."
      />
    )

    const degreeChart = getChart(
      charts,
      'lecturers_by_academic_degree',
      'lecturers_by_academic_title'
    )
    rightChart = (
      <DonutBreakdownCard
        title="Trình độ giảng viên"
        segments={(degreeChart?.items ?? []).map((item) => ({
          label: item.label,
          value: item.value,
        }))}
        emptyLabel="Chưa có số liệu trình độ / học vị giảng viên."
      />
    )

    attentionItems = [
      {
        label: 'Phân công nhân sự hiện hành',
        value: formatMetricDisplay(activeAssignments),
        href: '/manager/hr/assignments',
      },
      {
        label: 'Yêu cầu hiệu chỉnh dữ liệu đang mở',
        value: totalOpenIssues != null ? formatNumber(totalOpenIssues) : '—',
        href: '/manager/issues',
      },
      {
        label: 'Bộ dữ liệu có vấn đề chất lượng',
        value: qualityItems.length > 0 ? `${formatNumber(datasetsWithIssues)} bộ` : '—',
        href: '/manager/supervision',
      },
    ]
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          icon={<LayoutDashboard />}
          title={header.title}
          subtitle={header.subtitle}
        />

        {dashboard && dashboard.filters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {dashboard.filters.slice(0, 3).map((group) => (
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
            {hasActiveFilters && (
              <Button variant="outline" onClick={() => setFilters({})}>
                Xóa lọc
              </Button>
            )}
          </div>
        )}
      </div>

      {dashboardQuery.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : dashboardQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(
            dashboardQuery.error,
            'Không thể tải dữ liệu tổng quan phòng ban.'
          )}
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : (
        dashboard && (
          <div aria-busy={dashboardQuery.isFetching} className="space-y-4">
            {/* 4 Primary KPI Cards */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {kpis.map((item) => (
                <ManagerKpiCard
                  key={item.metric?.metric_key ?? item.fallbackTitle}
                  metric={item.metric}
                  fallbackTitle={item.fallbackTitle}
                  icon={item.icon}
                />
              ))}
            </div>

            {/* 2 Primary Business Charts */}
            <div className="grid gap-4 lg:grid-cols-2">
              {leftChart}
              {rightChart}
            </div>

            {/* Vấn đề cần quan tâm */}
            <Card
              title="Vấn đề cần quan tâm"
              right={
                <Link
                  href="/manager/issues"
                  className="text-xs font-semibold text-[#BE123C] hover:underline"
                >
                  Xem chi tiết
                </Link>
              }
            >
              <ul className="divide-y divide-slate-100 px-4">
                {attentionItems.map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <Link
                      href={item.href}
                      className="flex items-center gap-2 text-slate-700 hover:text-[#BE123C]"
                    >
                      <AlertCircle className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                    <span className="shrink-0 font-semibold tabular-nums text-[#BE123C]">
                      {item.value}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>

            {/* Tình trạng dữ liệu phòng ban */}
            <Card
              title="Tình trạng dữ liệu phòng ban"
              right={
                <Link
                  href="/manager/supervision"
                  className="text-xs font-semibold text-[#BE123C] hover:underline"
                >
                  Giám sát dữ liệu
                </Link>
              }
            >
              <dl className="grid gap-4 p-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-slate-500">Cập nhật gần nhất</dt>
                  <dd className="mt-1 text-sm font-semibold text-[#172033]">
                    {dashboard.data_freshness
                      ? formatDateTime(dashboard.data_freshness)
                      : 'Chưa có dữ liệu'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Vấn đề chưa xử lý</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-[#172033]">
                    {totalOpenIssues != null ? formatNumber(totalOpenIssues) : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Trạng thái dữ liệu</dt>
                  <dd className="mt-1 text-sm font-semibold text-[#172033]">{dataStatusLabel}</dd>
                </div>
              </dl>
            </Card>
          </div>
        )
      )}
    </div>
  )
}

function ManagerDashboardGateContent({ context }: { context: ManagerContext }) {
  const [chosen, setChosen] = useState('')
  const domain = (
    context.domains.find((d) => d.domain === chosen)?.domain ??
    context.default_domain ??
    context.domains[0]?.domain
  ) as DomainName | undefined

  if (!domain) {
    return <EmptyState title="Chưa có phòng ban được phân công" />
  }

  return (
    <div className="space-y-4">
      {context.domains.length > 1 && (
        <div className="flex justify-end">
          <select
            aria-label="Phòng ban quản lý"
            className={filterControlClassName}
            value={domain}
            onChange={(e) => setChosen(e.target.value)}
          >
            {context.domains.map((d) => (
              <option key={d.domain} value={d.domain}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <DomainDashboardContent key={domain} domain={domain} />
    </div>
  )
}

export function ManagerDashboardView() {
  return <ManagerGate>{(context) => <ManagerDashboardGateContent context={context} />}</ManagerGate>
}
