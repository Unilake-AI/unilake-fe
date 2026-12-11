'use client'

import type { ReactNode } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { CalendarClock, LayoutDashboard, Upload, UserCheck, UserX, Users } from 'lucide-react'

import { findStatChart, findStatKpi } from '@/api/shared/stats'
import {
  API_StaffHrAssignmentMonitoring,
  API_StaffHrOverview,
  API_StaffHrProfileCompleteness,
} from '@/api/staff/hr-stats'
import { StatChartCard } from '@/components/charts/stat-chart-card'
import { StatKpiItem } from '@/components/charts/stat-kpi-item'
import { KpiStrip } from '@/components/page/kpi-strip'
import { ErrorState, PageHeader } from '@/components/page/page-parts'

import { getHrStatusMeta } from './hr-helpers'

/**
 * Tổng quan phòng nhân sự của HR_STAFF, đọc các API `/staff/stats/hr/*`.
 * `actionWork` và `recentImports` là các khối dùng chung với trang tổng quan của phòng khác.
 */
export function HrStaffOverview({
  name,
  actionWork,
  recentImports,
}: {
  name: string
  actionWork: ReactNode
  recentImports: ReactNode
}) {
  const overview = useQuery({
    queryKey: ['staff', 'hr-stats', 'overview'],
    queryFn: () => API_StaffHrOverview(),
  })
  const profiles = useQuery({
    queryKey: ['staff', 'hr-stats', 'profile-completeness'],
    queryFn: () => API_StaffHrProfileCompleteness(),
  })
  const assignments = useQuery({
    queryKey: ['staff', 'hr-stats', 'assignment-monitoring'],
    queryFn: () => API_StaffHrAssignmentMonitoring(),
  })

  const chartState = (query: typeof overview) => ({
    loading: query.isPending,
    onRetry: query.isError ? () => void query.refetch() : undefined,
    retrying: query.isFetching,
  })

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<LayoutDashboard />}
        title={`Tổng quan ${name.toLocaleLowerCase('vi-VN')}`}
        actions={
          <Link
            className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
            href="/staff/upload"
          >
            <Upload className="size-4" aria-hidden="true" />
            Nạp dữ liệu
          </Link>
        }
      />

      {overview.isError ? (
        <ErrorState
          message="Không tải được chỉ số nhân sự."
          onRetry={() => void overview.refetch()}
          retrying={overview.isFetching}
        />
      ) : (
        <KpiStrip columns={5} label="Chỉ số nhân sự">
          <StatKpiItem
            label="Tổng nhân sự quản lý"
            kpi={findStatKpi(overview.data, 'total_employees')}
            loading={overview.isPending}
            icon={<Users className="size-4" />}
            href="/staff/hr/employees"
          />
          <StatKpiItem
            label="Đang công tác"
            kpi={findStatKpi(overview.data, 'active_employees')}
            loading={overview.isPending}
            icon={<UserCheck className="size-4" />}
            tone="success"
          />
          <StatKpiItem
            label="Đang công tác chưa có phân công"
            kpi={findStatKpi(overview.data, 'active_without_assignment')}
            loading={overview.isPending}
            icon={<UserX className="size-4" />}
            href="/staff/hr/assignments"
            tone="warning"
          />
          <StatKpiItem
            label="Phân công sắp hết hạn (≤60 ngày)"
            kpi={findStatKpi(overview.data, 'expiring_assignments')}
            loading={overview.isPending}
            icon={<CalendarClock className="size-4" />}
            href="/staff/hr/assignments"
            tone="warning"
          />
          <StatKpiItem
            label="Hồ sơ thiếu email/SĐT/ngày sinh"
            kpi={findStatKpi(overview.data, 'incomplete_hr_profiles')}
            loading={overview.isPending}
            href="/staff/hr/employees"
            tone="warning"
          />
        </KpiStrip>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <StatChartCard
          title="Nhân sự theo trạng thái công tác"
          chart={findStatChart(overview.data, 'employees_by_status')}
          labelOf={(point) => getHrStatusMeta(point.key ?? point.label)?.label ?? point.label}
          centerLabel="Nhân sự"
          {...chartState(overview)}
        />
        <StatChartCard
          title="Đầu việc cần rà soát"
          chart={findStatChart(overview.data, 'hr_staff_action_backlog')}
          variant="horizontal"
          {...chartState(overview)}
        />
        <StatChartCard
          title="Bất thường phân công"
          chart={findStatChart(assignments.data, 'assignment_anomalies')}
          variant="horizontal"
          {...chartState(assignments)}
        />
        <StatChartCard
          title="Hồ sơ thiếu thông tin theo trường"
          chart={findStatChart(profiles.data, 'hr_missing_fields_breakdown')}
          variant="horizontal"
          {...chartState(profiles)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section aria-label="Công việc cần xử lý" className="min-w-0 xl:col-span-5">
          {actionWork}
        </section>
        <section aria-label="Dữ liệu cập nhật gần đây" className="min-w-0 xl:col-span-7">
          {recentImports}
        </section>
      </div>
    </div>
  )
}
