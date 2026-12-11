'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  GraduationCap,
  LayoutDashboard,
  UserCheck,
  Users,
  Workflow,
} from 'lucide-react'

import {
  API_ManagerHrLecturers,
  API_ManagerHrOrganization,
  API_ManagerHrWorkforce,
} from '@/api/manager/hr-dashboard'
import { API_ManagerIssueStats } from '@/api/manager/reports'
import { findChart, findKpi } from '@/api/shared/hr-dashboard'
import type { HrKpi } from '@/api/shared/hr-dashboard'
import { HrChartCard } from '@/components/charts/hr-chart-card'
import { HrKpiItem } from '@/components/charts/hr-kpi-item'
import { KpiStrip } from '@/components/page/kpi-strip'
import {
  Card,
  ErrorState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'

function kpiText(kpi: HrKpi | undefined) {
  if (!kpi) return '—'
  if (kpi.availability_status !== 'AVAILABLE' || kpi.value == null) return 'Chưa đánh giá'
  return `${formatNumber(kpi.value)} ${kpi.unit_label}`
}

/** Tổng quan nhân sự của HR_MANAGER, đọc `/manager/hr/dashboard/*`. */
export function HrManagerOverview() {
  const workforce = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'workforce'],
    queryFn: () => API_ManagerHrWorkforce(),
  })
  const organization = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'organization'],
    queryFn: () => API_ManagerHrOrganization(),
  })
  const lecturers = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'lecturers'],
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

  const meta = workforce.data?.meta
  const openIssues = issueStats.data?.assigned

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<LayoutDashboard />}
        title="Tổng quan nhân sự"
        description={meta?.scope_note ?? 'Cơ cấu nhân sự, đội ngũ giảng viên và phân công'}
        actions={
          meta?.data_freshness ? (
            <span className="text-xs text-muted-foreground">
              Cập nhật gần nhất: {formatDateTime(meta.data_freshness)}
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
          <HrKpiItem
            kpi={findKpi(workforce.data, 'total_employees')}
            label="Tổng nhân sự"
            loading={workforce.isPending}
            icon={<Users className="size-4" />}
            href="/manager/hr/structure"
          />
          <HrKpiItem
            kpi={findKpi(workforce.data, 'active_employees')}
            label="Đang công tác"
            loading={workforce.isPending}
            icon={<UserCheck className="size-4" />}
          />
          <HrKpiItem
            kpi={findKpi(workforce.data, 'active_lecturers')}
            label="Giảng viên đang công tác"
            loading={workforce.isPending}
            icon={<GraduationCap className="size-4" />}
            href="/manager/hr/lecturers"
          />
          <HrKpiItem
            kpi={findKpi(lecturers.data, 'doctor_rate')}
            label="Giảng viên có học vị Tiến sĩ"
            loading={lecturers.isPending}
            href="/manager/hr/qualifications"
          />
          <HrKpiItem
            kpi={findKpi(organization.data, 'assigned_rate')}
            label="Nhân sự đang công tác có phân công"
            loading={organization.isPending}
            icon={<Workflow className="size-4" />}
            href="/manager/hr/assignments"
          />
        </KpiStrip>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <HrChartCard
          chart={findChart(organization.data, 'people_by_department')}
          variant="horizontal"
          {...chartState(organization)}
        />
        <HrChartCard
          chart={findChart(workforce.data, 'active_by_gender')}
          centerLabel="Người"
          {...chartState(workforce)}
        />
        <HrChartCard
          chart={findChart(workforce.data, 'active_by_age')}
          {...chartState(workforce)}
        />
        <HrChartCard
          chart={findChart(workforce.data, 'active_by_tenure')}
          {...chartState(workforce)}
        />
        <HrChartCard
          chart={findChart(workforce.data, 'hires_by_year')}
          {...chartState(workforce)}
        />
        <HrChartCard
          chart={findChart(lecturers.data, 'lecturers_by_degree')}
          centerLabel="Giảng viên"
          {...chartState(lecturers)}
        />
        <HrChartCard
          chart={findChart(organization.data, 'people_by_position_level')}
          centerLabel="Người"
          {...chartState(organization)}
        />
        <HrChartCard
          chart={findChart(lecturers.data, 'lecturers_by_research_field')}
          variant="horizontal"
          {...chartState(lecturers)}
        />
      </div>

      {organization.data?.warnings.map((warning) => (
        <p key={warning} className="text-xs text-muted-foreground">
          {warning}
        </p>
      ))}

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
              label: 'Phân công hết hạn trong 60 ngày',
              value: organization.isPending
                ? '…'
                : kpiText(findKpi(organization.data, 'expiring_60d')),
              href: '/manager/hr/assignments',
            },
            {
              label: 'Nhân sự kiêm nhiệm',
              value: organization.isPending
                ? '…'
                : kpiText(findKpi(organization.data, 'concurrent_employees')),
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
