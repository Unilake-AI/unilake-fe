'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  GraduationCap,
  LayoutDashboard,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react'

import {
  API_ManagerHrLecturers,
  API_ManagerHrOrganization,
  API_ManagerHrWorkforceOverview,
} from '@/api/manager/hr-stats'
import { API_ManagerIssueStats } from '@/api/manager/reports'
import { findStatChart, findStatKpi } from '@/api/shared/stats'
import type { StatKpiCard } from '@/api/shared/stats'
import { StatChartCard } from '@/components/charts/stat-chart-card'
import { StatKpiItem } from '@/components/charts/stat-kpi-item'
import { KpiStrip } from '@/components/page/kpi-strip'
import {
  Card,
  ErrorState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { formatAcademicDegree, formatAgeBracket, formatGender } from '@/views/staff/hr-helpers'

function kpiText(kpi: StatKpiCard | undefined) {
  if (!kpi) return '—'
  if (kpi.availability_status !== 'AVAILABLE' || kpi.value == null) return 'Chưa đánh giá'
  return `${formatNumber(kpi.value)} ${kpi.unit_label}`
}

/** Tổng quan nhân sự của HR_MANAGER, đọc các API `/manager/hr/stats/*`. */
export function HrManagerOverview() {
  const workforce = useQuery({
    queryKey: ['manager', 'hr-stats', 'workforce-overview'],
    queryFn: () => API_ManagerHrWorkforceOverview(),
  })
  const organization = useQuery({
    queryKey: ['manager', 'hr-stats', 'organization-and-assignments'],
    queryFn: () => API_ManagerHrOrganization(),
  })
  const lecturers = useQuery({
    queryKey: ['manager', 'hr-stats', 'lecturers-and-qualifications'],
    queryFn: () => API_ManagerHrLecturers(),
  })
  const issueStats = useQuery({
    queryKey: ['manager', 'issues', 'stats', 'hr'],
    queryFn: () => API_ManagerIssueStats({ domain: 'hr' }),
    retry: false,
  })

  const chartState = (query: typeof workforce) => ({
    loading: query.isPending,
    onRetry: query.isError ? () => void query.refetch() : undefined,
    retrying: query.isFetching,
  })

  const freshness = workforce.data?.data_freshness
  const expiring = findStatKpi(organization.data, 'expiring_assignments_60d')
  const multiAssigned = findStatKpi(organization.data, 'multi_assignment_employees')
  const openIssues = issueStats.data?.assigned

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<LayoutDashboard />}
        title="Tổng quan nhân sự"
        description="Giám sát cơ cấu nhân sự, đội ngũ giảng viên và phân công"
        actions={
          freshness ? (
            <span className="text-xs text-muted-foreground">
              Cập nhật gần nhất: {formatDateTime(freshness)}
            </span>
          ) : undefined
        }
      />

      {workforce.isError ? (
        <ErrorState
          message="Không tải được chỉ số nhân sự."
          onRetry={() => void workforce.refetch()}
          retrying={workforce.isFetching}
        />
      ) : (
        <KpiStrip columns={5} label="Chỉ số nhân sự">
          <StatKpiItem
            label="Tổng nhân sự"
            kpi={findStatKpi(workforce.data, 'unique_employees')}
            loading={workforce.isPending}
            icon={<Users className="size-4" />}
            href="/manager/hr/structure"
          />
          <StatKpiItem
            label="Đang công tác"
            kpi={findStatKpi(workforce.data, 'active_employees')}
            loading={workforce.isPending}
            icon={<UserCheck className="size-4" />}
            tone="success"
          />
          <StatKpiItem
            label="Giảng viên"
            kpi={findStatKpi(workforce.data, 'total_lecturers')}
            loading={workforce.isPending}
            icon={<GraduationCap className="size-4" />}
            href="/manager/hr/lecturers"
          />
          <StatKpiItem
            label="Đã nghỉ việc / nghỉ hưu"
            kpi={findStatKpi(workforce.data, 'departed_employees')}
            loading={workforce.isPending}
            icon={<UserMinus className="size-4" />}
          />
          <StatKpiItem
            label="Giảng viên trình độ Tiến sĩ"
            kpi={findStatKpi(lecturers.data, 'phd_rate')}
            loading={lecturers.isPending}
            href="/manager/hr/qualifications"
          />
        </KpiStrip>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <StatChartCard
          title="Nhân sự theo đơn vị"
          chart={findStatChart(organization.data, 'employees_by_department')}
          variant="horizontal"
          limit={8}
          detailOf={(point) =>
            typeof point.extra?.assignments === 'number'
              ? `${formatNumber(point.extra.assignments)} lượt phân công hiện hành`
              : undefined
          }
          {...chartState(organization)}
        />
        <StatChartCard
          title="Cơ cấu giới tính"
          chart={findStatChart(workforce.data, 'workforce_gender')}
          labelOf={(point) => formatGender(point.label)}
          centerLabel="Nhân sự"
          {...chartState(workforce)}
        />
        <StatChartCard
          title="Phân bố độ tuổi"
          chart={findStatChart(workforce.data, 'workforce_age_brackets')}
          labelOf={(point) => formatAgeBracket(point.label)}
          {...chartState(workforce)}
        />
        <StatChartCard
          title="Thâm niên công tác (đang làm việc)"
          chart={findStatChart(workforce.data, 'active_tenure_brackets')}
          {...chartState(workforce)}
        />
        <StatChartCard
          title="Tuyển dụng mới theo năm vào làm"
          chart={findStatChart(workforce.data, 'hiring_trend_by_year')}
          variant="trend"
          {...chartState(workforce)}
        />
        <StatChartCard
          title="Học vị giảng viên"
          chart={findStatChart(lecturers.data, 'lecturers_by_degree')}
          labelOf={(point) => formatAcademicDegree(point.label)}
          centerLabel="Giảng viên"
          {...chartState(lecturers)}
        />
      </div>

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
        bodyClassName="p-0"
      >
        <ul className="divide-y divide-slate-100 px-4">
          {[
            {
              label: 'Phân công sắp hết hạn (≤60 ngày)',
              value: organization.isPending ? '…' : kpiText(expiring),
              href: '/manager/hr/assignments',
            },
            {
              label: 'Nhân sự kiêm nhiệm (≥2 phân công)',
              value: organization.isPending ? '…' : kpiText(multiAssigned),
              href: '/manager/hr/structure',
            },
            {
              label: 'Yêu cầu hiệu chỉnh dữ liệu đang mở',
              value: openIssues != null ? formatNumber(openIssues) : '—',
              href: '/manager/issues',
            },
          ].map((item) => (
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
    </div>
  )
}
