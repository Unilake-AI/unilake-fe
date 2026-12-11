'use client'

import type { ReactNode } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { CalendarClock, LayoutDashboard, Upload, UserCheck, UserX, Users } from 'lucide-react'

import { findChart, findKpi } from '@/api/shared/hr-dashboard'
import type { HrAssignmentAlert } from '@/api/shared/hr-dashboard'
import {
  API_StaffHrAssignmentAlerts,
  API_StaffHrOverview,
  API_StaffHrProfileQuality,
} from '@/api/staff/hr-dashboard'
import { HrChartCard } from '@/components/charts/hr-chart-card'
import { HrKpiItem } from '@/components/charts/hr-kpi-item'
import { KpiStrip } from '@/components/page/kpi-strip'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatDateTime,
} from '@/components/page/page-parts'

import { formatDateDDMMYYYY } from './hr-helpers'

const PREVIEW_ROWS = 5

const ALERT_TONE: Record<HrAssignmentAlert['reason_code'], 'rose' | 'amber' | 'slate'> = {
  DEPARTED_ACTIVE: 'rose',
  OVERDUE_ACTIVE: 'rose',
  EXPIRING_SOON: 'amber',
  UNASSIGNED: 'slate',
}

function alertTiming(alert: HrAssignmentAlert) {
  if (alert.days_remaining == null) return alert.end_date ? formatDateDDMMYYYY(alert.end_date) : '—'
  if (alert.days_remaining < 0) return `Quá ${-alert.days_remaining} ngày`
  if (alert.days_remaining === 0) return 'Hết hạn hôm nay'
  return `Còn ${alert.days_remaining} ngày`
}

function ListCard({
  title,
  href,
  total,
  children,
}: {
  title: string
  href: string
  total?: number
  children: ReactNode
}) {
  return (
    <Card
      title={total ? `${title} (${total})` : title}
      right={
        <Link className="text-xs font-semibold text-[#BE123C] hover:underline" href={href}>
          Xem tất cả
        </Link>
      }
      bodyClassName="p-0"
    >
      {children}
    </Card>
  )
}

/**
 * Tổng quan phòng nhân sự của HR_STAFF, đọc `/staff/hr/dashboard/*`.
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
    queryKey: ['staff', 'hr-dashboard', 'overview'],
    queryFn: () => API_StaffHrOverview(),
  })
  const profiles = useQuery({
    queryKey: ['staff', 'hr-dashboard', 'profile-quality'],
    queryFn: () => API_StaffHrProfileQuality({ limit: PREVIEW_ROWS }),
  })
  const alerts = useQuery({
    queryKey: ['staff', 'hr-dashboard', 'assignment-alerts'],
    queryFn: () => API_StaffHrAssignmentAlerts({ limit: PREVIEW_ROWS }),
  })

  const chartState = (query: typeof overview) => ({
    loading: query.isPending,
    onRetry: query.isError ? () => void query.refetch() : undefined,
    retrying: query.isFetching,
  })
  const meta = overview.data?.meta

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<LayoutDashboard />}
        title={`Tổng quan ${name.toLocaleLowerCase('vi-VN')}`}
        description={
          meta?.data_freshness
            ? `Dữ liệu cập nhật gần nhất: ${formatDateTime(meta.data_freshness)}`
            : undefined
        }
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
          <HrKpiItem
            kpi={findKpi(overview.data, 'total_employees')}
            loading={overview.isPending}
            icon={<Users className="size-4" />}
            href="/staff/hr/employees"
          />
          <HrKpiItem
            kpi={findKpi(overview.data, 'active_employees')}
            loading={overview.isPending}
            icon={<UserCheck className="size-4" />}
          />
          <HrKpiItem
            kpi={findKpi(overview.data, 'unassigned_active')}
            loading={overview.isPending}
            icon={<UserX className="size-4" />}
            href="/staff/hr/assignments"
            tone="warning"
          />
          <HrKpiItem
            kpi={findKpi(overview.data, 'assignments_to_review')}
            loading={overview.isPending}
            icon={<CalendarClock className="size-4" />}
            href="/staff/hr/assignments"
            tone="warning"
          />
          <HrKpiItem
            kpi={findKpi(overview.data, 'incomplete_profiles')}
            loading={overview.isPending}
            href="/staff/hr/employees"
            tone="warning"
          />
        </KpiStrip>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <HrChartCard
          chart={findChart(overview.data, 'employees_by_status')}
          centerLabel="Người"
          {...chartState(overview)}
        />
        <HrChartCard
          chart={findChart(overview.data, 'work_items')}
          variant="horizontal"
          {...chartState(overview)}
        />
        <HrChartCard
          chart={findChart(alerts.data, 'alerts_by_type')}
          variant="horizontal"
          {...chartState(alerts)}
        />
        <HrChartCard
          chart={findChart(profiles.data, 'missing_by_field')}
          variant="horizontal"
          {...chartState(profiles)}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ListCard
          title="Phân công cần rà soát"
          href="/staff/hr/assignments"
          total={alerts.data?.total}
        >
          {alerts.isPending ? (
            <LoadingState />
          ) : alerts.isError ? (
            <ErrorState
              message="Không tải được danh sách phân công."
              onRetry={() => void alerts.refetch()}
            />
          ) : alerts.data.items.length === 0 ? (
            <EmptyState title="Không có phân công cần rà soát" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {alerts.data.items.map((alert) => (
                <li
                  key={`${alert.reason_code}-${alert.assignment_id ?? alert.employee_id}`}
                  className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium text-[#172033]">
                      {alert.full_name}{' '}
                      <span className="font-normal text-slate-500">· {alert.employee_code}</span>
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {[alert.position_name, alert.department_name].filter(Boolean).join(' · ') ||
                        alert.status_label}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Tag tone={ALERT_TONE[alert.reason_code]}>{alert.reason_label}</Tag>
                    <span className="text-xs tabular-nums text-slate-600">
                      {alertTiming(alert)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ListCard>

        <ListCard title="Hồ sơ cần bổ sung" href="/staff/hr/employees" total={profiles.data?.total}>
          {profiles.isPending ? (
            <LoadingState />
          ) : profiles.isError ? (
            <ErrorState
              message="Không tải được danh sách hồ sơ."
              onRetry={() => void profiles.refetch()}
            />
          ) : profiles.data.items.length === 0 ? (
            <EmptyState title="Mọi hồ sơ đã đủ thông tin" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {profiles.data.items.map((gap) => (
                <li
                  key={gap.employee_id}
                  className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium text-[#172033]">
                      {gap.full_name}{' '}
                      <span className="font-normal text-slate-500">· {gap.employee_code}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {gap.is_lecturer ? 'Giảng viên' : 'Nhân viên'} · {gap.status_label}
                    </p>
                  </div>
                  <p className="max-w-[55%] text-right text-xs text-amber-700">
                    Thiếu: {gap.missing_labels.join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </ListCard>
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
