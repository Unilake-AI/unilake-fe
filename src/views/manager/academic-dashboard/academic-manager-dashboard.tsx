'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { BookOpen, ClipboardCheck, GraduationCap, Layers, Users } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ManagerDashboard,
  API_ManagerMetricsRegistry,
  API_ManagerQualityDatasets,
  API_ManagerTeachingSections,
} from '@/api/manager/analytics'
import type {
  ManagerChart,
  ManagerDashboardFilters,
  ManagerMetricValue,
  MetricDefinitionRead,
} from '@/api/manager/analytics'
import { API_ManagerIssueStats } from '@/api/manager/reports'
import { ErrorState, formatDateTime, formatNumber } from '@/components/page/page-parts'
import { Skeleton } from '@/components/ui/skeleton'

import { DashboardFilters, DashboardHeader } from './dashboard-header'
import { ManagerMetricCard } from './manager-metric-card'
import {
  KeyMetricsProgress,
  StudentDistributionChart,
  StudentScaleTrendChart,
} from './row2-core-analytics'
import { AcademicAlertList, PassRateByMajorChart } from './row3-performance-alerts'
import { FacultyPerformanceTable, TeachingOperationSummary } from './row4-comparison-teaching'

function findMetric(metrics: ManagerMetricValue[], ...keys: string[]) {
  for (const key of keys) {
    const found = metrics.find((m) => m.metric_key === key)
    if (found) return found
  }
  return undefined
}

function findDefinition(defs: MetricDefinitionRead[], ...keys: string[]) {
  for (const key of keys) {
    const found = defs.find((d) => d.metric_key === key)
    if (found) return found
  }
  return undefined
}

function findChart(charts: ManagerChart[], ...ids: string[]) {
  for (const id of ids) {
    const found = charts.find((c) => c.chart_id === id)
    if (found) return found
  }
  return undefined
}

export function AcademicManagerDashboard() {
  const [filters, setFilters] = useState<Record<string, string>>({})

  const queryParams: ManagerDashboardFilters = {
    domain: 'academic',
    ...filters,
    ...(filters.dataset_id ? { dataset_id: Number(filters.dataset_id) } : {}),
  }

  const dashboardQuery = useQuery({
    queryKey: ['manager', 'dashboard', 'academic', filters],
    queryFn: () => API_ManagerDashboard(queryParams),
    placeholderData: (prev) => prev,
  })

  const registryQuery = useQuery({
    queryKey: ['manager', 'metrics', 'registry', 'academic'],
    queryFn: async () => (await API_ManagerMetricsRegistry('academic')) ?? [],
    retry: false,
  })

  const qualityQuery = useQuery({
    queryKey: ['manager', 'quality', 'datasets', 'academic'],
    queryFn: () => API_ManagerQualityDatasets({ domain: 'academic' }),
    retry: false,
  })

  const issueStatsQuery = useQuery({
    queryKey: ['manager', 'issues', 'stats', 'academic'],
    queryFn: () => API_ManagerIssueStats({ domain: 'academic' }),
    retry: false,
  })

  const unassignedSectionsQuery = useQuery({
    queryKey: [
      'manager',
      'academic',
      'teaching',
      'unassigned-count',
      filters.academic_year ?? '',
      filters.semester_code ?? '',
      filters.faculty_code ?? '',
    ],
    queryFn: async () =>
      (await API_ManagerTeachingSections({
        unassigned_only: true,
        limit: 1,
        ...(filters.academic_year ? { academic_year: filters.academic_year } : {}),
        ...(filters.semester_code ? { semester_code: filters.semester_code } : {}),
        ...(filters.faculty_code ? { faculty_code: filters.faculty_code } : {}),
      })) ?? null,
    retry: false,
  })

  function changeFilter(key: string, value: string) {
    setFilters((prev) => {
      const next = { ...prev }
      if (value) next[key] = value
      else delete next[key]
      return next
    })
  }

  function handleRefresh() {
    void dashboardQuery.refetch()
    void qualityQuery.refetch()
    void issueStatsQuery.refetch()
    void unassignedSectionsQuery.refetch()
  }

  const dashboard = dashboardQuery.data
  const metrics = dashboard?.metrics ?? []
  const defs = registryQuery.data ?? []
  const charts = dashboard?.charts ?? []

  // Row 1 — 5 KPIs
  const activeStudents = findMetric(metrics, 'active_students')
  const totalPrograms = findMetric(metrics, 'total_programs', 'programs_count')
  const totalClasses = findMetric(metrics, 'total_classes')
  const passRate = findMetric(metrics, 'pass_rate')
  const gradeCompletionRate = findMetric(metrics, 'grade_completion_rate')

  // Supporting metrics for Row 2, 3, 4
  const uniqueStudents = findMetric(metrics, 'unique_students')
  const enrolledStudents = findMetric(metrics, 'enrolled_students_in_period')
  const totalEnrollments = findMetric(metrics, 'total_enrollments')
  const passedEnrollments = findMetric(metrics, 'passed_enrollments')
  const failedEnrollments = findMetric(metrics, 'failed_enrollments')
  const gradedEnrollments = findMetric(metrics, 'graded_enrollments')
  const ungradedEnrollments = findMetric(metrics, 'ungraded_enrollments')
  const lecturerAssignmentRate = findMetric(metrics, 'lecturer_assignment_rate')
  const assignedClasses = findMetric(metrics, 'assigned_classes', 'assigned_sections')
  const studentsMissingInfo = findMetric(metrics, 'students_missing_required_info')

  const qualityItems = qualityQuery.data?.items ?? []
  const datasetsWithIssues = qualityItems.filter((item) => item.open_issues > 0).length
  const totalOpenIssues = issueStatsQuery.data?.assigned ?? null

  const unassignedSectionsCount =
    unassignedSectionsQuery.isSuccess && unassignedSectionsQuery.data
      ? unassignedSectionsQuery.data.total
      : null

  return (
    <div className="space-y-4">
      <DashboardHeader
        onRefresh={handleRefresh}
        isRefreshing={dashboardQuery.isFetching || qualityQuery.isFetching}
      />

      {dashboard && (
        <DashboardFilters
          filterGroups={dashboard.filters}
          filters={filters}
          onChangeFilter={changeFilter}
          onResetFilters={() => setFilters({})}
        />
      )}

      {dashboardQuery.isPending ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-[12px]" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-60 rounded-[12px] lg:col-span-4" />
            <Skeleton className="h-60 rounded-[12px] lg:col-span-4" />
            <Skeleton className="h-60 rounded-[12px] lg:col-span-4" />
          </div>
        </div>
      ) : dashboardQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(
            dashboardQuery.error,
            'Không thể tải dữ liệu tổng quan đào tạo.'
          )}
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : (
        dashboard && (
          <div aria-busy={dashboardQuery.isFetching} className="space-y-4">
            {/* Row 1: 5 Primary KPI Cards */}
            <section aria-label="Chỉ số trọng tâm" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <ManagerMetricCard
                label="Sinh viên đang học"
                unitFallback="sinh viên"
                metric={activeStudents}
                definitionMeta={findDefinition(defs, 'active_students')}
                icon={<Users className="size-4 text-[#2563EB]" />}
                supportingText={
                  uniqueStudents?.availability_status === 'AVAILABLE' &&
                  uniqueStudents.value != null
                    ? `Trên tổng ${formatNumber(uniqueStudents.value)} hồ sơ SV`
                    : undefined
                }
              />
              <ManagerMetricCard
                label="Chương trình đào tạo"
                unitFallback="chương trình"
                metric={totalPrograms}
                definitionMeta={findDefinition(defs, 'total_programs', 'programs_count')}
                icon={<Layers className="size-4 text-[#2563EB]" />}
              />
              <ManagerMetricCard
                label="Lớp học phần"
                unitFallback="lớp"
                metric={totalClasses}
                definitionMeta={findDefinition(defs, 'total_classes')}
                icon={<BookOpen className="size-4 text-[#2563EB]" />}
              />
              <ManagerMetricCard
                label="Tỷ lệ học phần đạt"
                unitFallback="%"
                metric={passRate}
                definitionMeta={findDefinition(defs, 'pass_rate')}
                icon={<GraduationCap className="size-4 text-[#059669]" />}
              />
              <ManagerMetricCard
                label="Tiến độ cập nhật kết quả"
                unitFallback="%"
                metric={gradeCompletionRate}
                definitionMeta={findDefinition(defs, 'grade_completion_rate')}
                icon={<ClipboardCheck className="size-4 text-[#2563EB]" />}
              />
            </section>

            {/* Row 2: Core Analytics (4 - 4 - 4) */}
            <section aria-label="Phân tích quy mô và chỉ số trọng tâm" className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <StudentDistributionChart
                  chart={findChart(charts, 'students_by_faculty')}
                />
              </div>
              <div className="lg:col-span-4">
                <StudentScaleTrendChart
                  chart={findChart(
                    charts,
                    'students_scale_history',
                    'students_by_academic_year',
                    'students_by_semester'
                  )}
                />
              </div>
              <div className="lg:col-span-4">
                <KeyMetricsProgress
                  activeStudents={activeStudents}
                  uniqueStudents={uniqueStudents}
                  passRate={passRate}
                  passedEnrollments={passedEnrollments}
                  failedEnrollments={failedEnrollments}
                  gradeCompletionRate={gradeCompletionRate}
                  gradedEnrollments={gradedEnrollments}
                  totalEnrollments={totalEnrollments}
                  lecturerAssignmentRate={lecturerAssignmentRate}
                  assignedClasses={assignedClasses}
                  totalClasses={totalClasses}
                />
              </div>
            </section>

            {/* Row 3: Performance and Alerts (7 - 5) */}
            <section aria-label="Kết quả theo ngành và cảnh báo" className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <PassRateByMajorChart
                  chart={findChart(charts, 'pass_rate_by_major')}
                />
              </div>
              <div className="lg:col-span-5">
                <AcademicAlertList
                  ungradedEnrollments={ungradedEnrollments}
                  unassignedSectionsCount={unassignedSectionsCount}
                  unassignedSectionsSupported={unassignedSectionsQuery.isSuccess}
                  studentsMissingInfo={studentsMissingInfo}
                  openIssuesCount={totalOpenIssues}
                  datasetsWithIssuesCount={qualityItems.length > 0 ? datasetsWithIssues : null}
                />
              </div>
            </section>

            {/* Row 4: Comparison and Teaching Operations (7 - 5) */}
            <section aria-label="So sánh theo khoa và tổ chức giảng dạy" className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <FacultyPerformanceTable
                  chart={findChart(charts, 'faculty_performance_comparison')}
                />
              </div>
              <div className="lg:col-span-5">
                <TeachingOperationSummary
                  totalClasses={totalClasses}
                  totalEnrollments={totalEnrollments}
                  enrolledStudents={enrolledStudents}
                  assignedClasses={assignedClasses}
                  unassignedClassesCount={unassignedSectionsCount}
                />
              </div>
            </section>

            {/* Footer data freshness */}
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#64748B]">
              <span>
                Cập nhật dữ liệu gần nhất:{' '}
                <strong className="font-medium text-slate-700">
                  {dashboard.data_freshness
                    ? formatDateTime(dashboard.data_freshness)
                    : 'Chưa có dữ liệu'}
                </strong>
              </span>
              <span>
                Phạm vi bộ lọc được áp dụng theo từng chỉ số hỗ trợ tại Phòng Đào tạo.
              </span>
            </footer>
          </div>
        )
      )}
    </div>
  )
}
