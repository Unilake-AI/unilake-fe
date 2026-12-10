'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerDashboard } from '@/api/manager/analytics'
import type { DomainName, ManagerChart, ManagerMetricValue } from '@/api/manager/analytics'
import { ChartCard } from '@/components/charts/chart-card'
import { chartValue, orderedPeriods } from '@/components/charts/chart-format'
import {
  ComparisonChart,
  DistributionChart,
  TrendChart,
} from '@/components/charts/dashboard-charts'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiStrip } from '@/components/page/kpi-strip'
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { ManagerKpiCard } from './metric-value'
import { ManagerGate } from './report-parts'
import { semesterSeries } from './semester-series'

export type AnalyticsPageKey =
  | 'academic_scale'
  | 'academic_curriculum'
  | 'academic_teaching'
  | 'academic_grades'
  | 'admissions_analytics'
  | 'admissions_results'
  | 'admissions_enrollment'
  | 'hr_structure'
  | 'hr_lecturers'
  | 'hr_qualifications'
  | 'hr_assignments'

type PageSpec = {
  domain: DomainName
  title: string
  subtitle: string
  metricKeys: string[]
  chartIds: string[]
  gapNote?: string
}

const PAGE_SPECS: Record<AnalyticsPageKey, PageSpec> = {
  academic_scale: {
    domain: 'academic',
    title: 'Quy mô đào tạo',
    subtitle: 'Phân tích số lượng sinh viên duy nhất, đang học và phân bổ theo khoa, ngành, khóa.',
    metricKeys: ['unique_students', 'active_students', 'enrolled_students_in_period'],
    chartIds: ['students_by_faculty', 'students_by_major', 'students_by_cohort'],
  },
  academic_curriculum: {
    domain: 'academic',
    title: 'Chương trình đào tạo',
    subtitle: 'Phân bổ sinh viên theo ngành, khóa đào tạo và phạm vi áp dụng.',
    metricKeys: ['unique_students', 'active_students'],
    chartIds: ['students_by_major', 'students_by_cohort'],
    gapNote:
      'Thống kê tổng hợp số khung chương trình, số học phần và cơ cấu tín chỉ theo ngành hiện chưa có trong Manager Analytics API.',
  },
  academic_teaching: {
    domain: 'academic',
    title: 'Tổ chức giảng dạy',
    subtitle: 'Theo dõi quy mô lớp học phần và lượt đăng ký theo học kỳ.',
    metricKeys: ['total_classes', 'total_enrollments', 'enrolled_students_in_period'],
    chartIds: ['classes_by_semester'],
  },
  academic_grades: {
    domain: 'academic',
    title: 'Kết quả học tập',
    subtitle: 'Phân tích tiến độ cập nhật điểm, lượt đạt và không đạt (chưa tính GPA).',
    metricKeys: [
      'total_enrollments',
      'graded_enrollments',
      'ungraded_enrollments',
      'passed_enrollments',
      'failed_enrollments',
      'pass_rate',
      'grade_completion_rate',
      'gpa',
    ],
    chartIds: ['classes_by_semester'],
  },
  admissions_analytics: {
    domain: 'admissions',
    title: 'Phân tích tuyển sinh',
    subtitle: 'Phân bổ hồ sơ theo ngành, phương thức xét tuyển và xu hướng đăng ký.',
    metricKeys: ['unique_applicants', 'total_applications', 'pending_count'],
    chartIds: ['breakdown_by_major', 'breakdown_by_method', 'registration_trend'],
  },
  admissions_results: {
    domain: 'admissions',
    title: 'Kết quả xét tuyển',
    subtitle: 'Theo dõi kết quả xét tuyển, tỷ lệ trúng tuyển và hồ sơ đang chờ kết quả.',
    metricKeys: [
      'total_applications',
      'decided_count',
      'admitted_count',
      'rejected_count',
      'pending_count',
      'acceptance_rate',
    ],
    chartIds: ['breakdown_by_major', 'breakdown_by_method'],
  },
  admissions_enrollment: {
    domain: 'admissions',
    title: 'Phân tích nhập học',
    subtitle: 'Theo dõi tỷ lệ xác nhận nhập học trên tập hồ sơ trúng tuyển đủ điều kiện.',
    metricKeys: ['admitted_count', 'confirmed_count', 'confirmation_rate', 'admission_quota'],
    chartIds: ['breakdown_by_major'],
  },
  hr_structure: {
    domain: 'hr',
    title: 'Cơ cấu nhân sự',
    subtitle: 'Phân tích tổng nhân sự duy nhất và phân bổ theo đơn vị công tác.',
    metricKeys: ['unique_employees', 'active_employees', 'total_departments'],
    chartIds: ['employees_by_department'],
  },
  hr_lecturers: {
    domain: 'hr',
    title: 'Đội ngũ giảng viên',
    subtitle: 'Phân bổ giảng viên theo khoa quản lý, học hàm và học vị.',
    metricKeys: ['total_lecturers', 'unique_employees'],
    chartIds: [
      'lecturers_by_faculty',
      'lecturers_by_academic_title',
      'lecturers_by_academic_degree',
    ],
  },
  hr_qualifications: {
    domain: 'hr',
    title: 'Trình độ chuyên môn',
    subtitle: 'Phân tích số lượng văn bằng/chứng chỉ và phân bố học vị giảng viên.',
    metricKeys: ['total_qualifications', 'unique_employees', 'total_lecturers'],
    chartIds: ['lecturers_by_academic_degree', 'lecturers_by_academic_title'],
  },
  hr_assignments: {
    domain: 'hr',
    title: 'Phân bổ nhân sự',
    subtitle: 'Theo dõi số lượt phân công hiện hành và phân bổ theo đơn vị.',
    metricKeys: ['active_assignments', 'total_departments', 'unique_employees'],
    chartIds: ['assignments_by_department', 'employees_by_department'],
  },
}

function ChartTableCard({ chart }: { chart: ManagerChart }) {
  const isRegistration = chart.chart_id === 'registration_trend'
  const semesters = chart.chart_id === 'classes_by_semester' ? semesterSeries(chart.items) : null
  const periods = isRegistration
    ? (orderedPeriods(chart.items, (item) => item.key ?? item.label) ??
      orderedPeriods(chart.items, (item) => item.label))
    : semesters?.chronological
      ? semesters.points
      : null
  const items = periods ?? semesters?.points ?? chart.items
  const distribution = chart.chart_id === 'breakdown_by_method'
  const total =
    distribution && items.every((item) => Number.isFinite(item.value) && item.value >= 0)
      ? items.reduce((sum, item) => sum + item.value, 0)
      : 0

  return (
    <ChartCard
      title={chart.label}
      subtitle={chart.unit_label}
      empty={!items.length ? 'Chưa có dữ liệu phân bổ phù hợp' : undefined}
    >
      <div className="space-y-4">
        {periods && periods.length > 1 ? (
          <TrendChart points={periods} unit={chart.unit_label} />
        ) : distribution ? (
          <DistributionChart points={items} unit={chart.unit_label} />
        ) : !isRegistration && !periods ? (
          <ComparisonChart
            points={items}
            unit={chart.unit_label}
            orientation={
              chart.chart_id === 'breakdown_by_major' || chart.chart_id === 'students_by_major'
                ? 'horizontal'
                : 'column'
            }
          />
        ) : null}

        <div className="overflow-x-auto border-t border-slate-100 pt-3">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-2 pr-4">Nhóm</th>
                <th className="px-3 py-2 text-right">Số lượng ({chart.unit_label})</th>
                {distribution && <th className="py-2 pl-3 text-right">Tỷ trọng</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={`${item.key ?? ''}-${item.label}`}>
                  <td className="py-2 pr-4 font-medium text-[#172033]">{item.label}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#172033]">
                    {chartValue(item.value, '')}
                  </td>
                  {distribution && (
                    <td className="py-2 pl-3 text-right tabular-nums text-slate-600">
                      {total > 0 ? chartValue((item.value / total) * 100, '%') : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ChartCard>
  )
}

function ManagerAnalyticsContent({ pageKey }: { pageKey: AnalyticsPageKey }) {
  const spec = PAGE_SPECS[pageKey]
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [admissionsTab, setAdmissionsTab] = useState('breakdown_by_major')

  const dashboardQuery = useQuery({
    queryKey: ['manager', 'dashboard', spec.domain, filters],
    queryFn: () =>
      API_ManagerDashboard({
        domain: spec.domain,
        ...filters,
        ...(filters.dataset_id ? { dataset_id: Number(filters.dataset_id) } : {}),
      }),
    placeholderData: (prev) => prev,
  })

  const dashboard = dashboardQuery.data
  const metrics = dashboard?.metrics ?? []
  const charts = dashboard?.charts ?? []

  const selectedMetrics: ManagerMetricValue[] = spec.metricKeys
    .map((key) => metrics.find((m) => m.metric_key === key))
    .filter((m): m is ManagerMetricValue => Boolean(m))

  const selectedCharts =
    pageKey === 'admissions_analytics'
      ? charts.filter((c) => c.chart_id === admissionsTab)
      : spec.chartIds
          .map((id) => charts.find((c) => c.chart_id === id))
          .filter((c): c is ManagerChart => Boolean(c))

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
      <PageHeader icon={<BarChart3 />} title={spec.title} description={spec.subtitle} />

      {dashboard && dashboard.filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
          {dashboard.filters.map((group) => (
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
          {Object.keys(filters).length > 0 && (
            <Button variant="outline" onClick={() => setFilters({})}>
              Xóa bộ lọc
            </Button>
          )}
        </div>
      )}

      {dashboardQuery.isPending ? (
        <LoadingState label="Đang tải dữ liệu phân tích…" />
      ) : dashboardQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(dashboardQuery.error, 'Không thể tải dữ liệu phân tích.')}
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : (
        <>
          {selectedMetrics.length > 0 && (
            <KpiStrip>
              {selectedMetrics.map((m) => (
                <ManagerKpiCard key={m.metric_key} metric={m} fallbackTitle={m.business_label} />
              ))}
            </KpiStrip>
          )}

          {pageKey === 'admissions_analytics' && (
            <div className="flex flex-wrap gap-6 border-b border-slate-200 px-1">
              {[
                { id: 'breakdown_by_major', label: 'Theo ngành' },
                { id: 'breakdown_by_method', label: 'Theo phương thức' },
                { id: 'registration_trend', label: 'Xu hướng đăng ký' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdmissionsTab(t.id)}
                  className={cn(
                    '-mb-px border-b-2 py-2.5 text-sm font-semibold transition-colors',
                    admissionsTab === t.id
                      ? 'border-[#BE123C] text-[#BE123C]'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {selectedCharts.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-1">
              {selectedCharts.map((chart) => (
                <ChartTableCard key={chart.chart_id} chart={chart} />
              ))}
            </div>
          ) : (
            <EmptyState title="Chưa có dữ liệu biểu đồ cho chiều phân tích này" />
          )}

          {spec.gapNote && <p className="text-xs text-slate-500">{spec.gapNote}</p>}
        </>
      )}
    </div>
  )
}

export function ManagerAnalyticsWorkspace({ pageKey }: { pageKey: AnalyticsPageKey }) {
  const targetDomain = PAGE_SPECS[pageKey].domain
  return (
    <ManagerGate>
      {(context) => {
        const hasScope = context.domains.some((d) => d.domain === targetDomain)
        if (!hasScope) {
          return <EmptyState title="Bạn không có quyền truy cập phân hệ phòng ban này" />
        }
        return <ManagerAnalyticsContent pageKey={pageKey} />
      }}
    </ManagerGate>
  )
}
