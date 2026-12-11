'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { CalendarClock, ClipboardList, Layers, UserCheck, Workflow } from 'lucide-react'

import {
  API_ManagerHrAssignmentAlerts,
  API_ManagerHrOrganization,
  API_ManagerHrOrganizationMatrix,
  API_ManagerHrOrganizationTimeline,
} from '@/api/manager/hr-dashboard'
import { findChart, findKpi, findTable } from '@/api/shared/hr-dashboard'
import { HrChartCard } from '@/components/charts/hr-chart-card'
import { HrKpiItem } from '@/components/charts/hr-kpi-item'
import { HrTableCard } from '@/components/charts/hr-table-card'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiStrip } from '@/components/page/kpi-strip'
import { Card, EmptyState, ErrorState, LoadingState, Tag } from '@/components/page/page-parts'
import { HR_ALERT_TONE, formatAlertTiming, formatDateDDMMYYYY } from '@/views/staff/hr-helpers'

import {
  HrManagerPage,
  HrPageHeader,
  HrPagination,
  HrTabs,
  KpiRow,
  chartState,
} from './hr-page-parts'

const PAGE_SIZE = 20
const HORIZONS = [30, 60, 90, 180]

function AlertTable() {
  const [horizon, setHorizon] = useState(60)
  const [offset, setOffset] = useState(0)
  const alerts = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'assignment-alerts', horizon, offset],
    queryFn: () =>
      API_ManagerHrAssignmentAlerts({ horizon_days: horizon, limit: PAGE_SIZE, offset }),
    placeholderData: (previous) => previous,
  })
  const page = alerts.data

  return (
    <Card
      title="Phân công cần rà soát"
      subtitle="Chỉ xem. Nhân viên phòng Nhân sự cập nhật dữ liệu phân công; danh sách xếp theo mức khẩn cấp."
      right={
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          Sắp hết hạn trong
          <select
            className={filterControlClassName}
            value={horizon}
            onChange={(event) => {
              setHorizon(Number(event.target.value))
              setOffset(0)
            }}
          >
            {HORIZONS.map((days) => (
              <option key={days} value={days}>
                {days} ngày
              </option>
            ))}
          </select>
        </label>
      }
      bodyClassName="p-0"
    >
      {alerts.isPending ? (
        <LoadingState label="Đang tải danh sách phân công…" />
      ) : alerts.isError ? (
        <ErrorState
          message="Không tải được danh sách phân công."
          onRetry={() => void alerts.refetch()}
        />
      ) : !page?.items.length ? (
        <EmptyState title="Không có phân công cần rà soát" />
      ) : (
        <div aria-busy={alerts.isFetching}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-2.5">
                    Nhân sự
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Vấn đề
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Đơn vị · chức vụ
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Ngày kết thúc
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Thời hạn
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {page.items.map((alert) => (
                  <tr
                    key={`${alert.reason_code}-${alert.assignment_id ?? alert.employee_id}`}
                    className="hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-[#172033]">{alert.full_name}</p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{alert.employee_code}</span> ·{' '}
                        {alert.status_label}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <Tag tone={HR_ALERT_TONE[alert.reason_code]}>{alert.reason_label}</Tag>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {[alert.department_name, alert.position_name].filter(Boolean).join(' · ') ||
                        '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {alert.end_date ? formatDateDDMMYYYY(alert.end_date) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-700">
                      {alert.days_remaining == null ? '—' : formatAlertTiming(alert)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <HrPagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            unit="mục cần rà soát"
            onChange={setOffset}
          />
        </div>
      )}
    </Card>
  )
}

function MatrixTab() {
  const query = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'organization-matrix'],
    queryFn: () => API_ManagerHrOrganizationMatrix(),
  })
  const data = query.data
  return (
    <>
      {query.isError ? (
        <ErrorState
          message="Không tải được ma trận đơn vị."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <KpiRow
          label="Chỉ số theo đơn vị"
          data={data}
          loading={query.isPending}
          keys={['units', 'assigned_people', 'female_leaders', 'average_leader_age']}
        />
      )}
      <HrTableCard
        table={findTable(data, 'unit_by_position_level')}
        chart="stacked"
        {...chartState(query)}
      />
      {data?.warnings.map((warning) => (
        <p key={warning} className="text-xs text-muted-foreground">
          {warning}
        </p>
      ))}
    </>
  )
}

const TIMELINE_MONTHS = [6, 12, 24]

function TimelineTab() {
  const [months, setMonths] = useState(12)
  const query = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'organization-timeline', months],
    queryFn: () => API_ManagerHrOrganizationTimeline({ months }),
    placeholderData: (previous) => previous,
  })
  const data = query.data
  const state = chartState(query)
  return (
    <>
      <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
        Khoảng thời gian
        <select
          className={filterControlClassName}
          value={months}
          onChange={(event) => setMonths(Number(event.target.value))}
        >
          {TIMELINE_MONTHS.map((value) => (
            <option key={value} value={value}>
              {value} tháng
            </option>
          ))}
        </select>
      </label>
      {query.isError ? (
        <ErrorState
          message="Không tải được biến động phân công."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <KpiRow
          label="Chỉ số biến động phân công"
          data={data}
          loading={query.isPending}
          keys={['started', 'ended', 'net_change', 'expiring']}
        />
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <HrTableCard table={findTable(data, 'assignments_by_month')} {...state} />
        <HrChartCard chart={findChart(data, 'expiring_by_month')} {...state} />
      </div>
    </>
  )
}

function AssignmentsContent() {
  const organization = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'organization'],
    queryFn: () => API_ManagerHrOrganization(),
  })
  const data = organization.data
  const state = chartState(organization)

  return (
    <>
      <HrPageHeader
        icon={<ClipboardList />}
        title="Phân bổ nhân sự"
        description="Nhân sự đang đảm nhiệm vị trí nào, ở đơn vị nào, và các phân công cần quyết định gia hạn."
        dashboard={data}
      />

      <HrTabs
        tabs={[
          {
            value: 'overview',
            label: 'Tổng quan',
            content: (
              <>
                {organization.isError ? (
                  <ErrorState
                    message="Không tải được số liệu phân bổ nhân sự."
                    onRetry={() => void organization.refetch()}
                    retrying={organization.isFetching}
                  />
                ) : (
                  <KpiStrip columns={4} label="Chỉ số phân bổ nhân sự">
                    <HrKpiItem
                      kpi={findKpi(data, 'current_assignments')}
                      loading={organization.isPending}
                      icon={<Workflow className="size-4" />}
                    />
                    <HrKpiItem
                      kpi={findKpi(data, 'assigned_rate')}
                      loading={organization.isPending}
                      icon={<UserCheck className="size-4" />}
                    />
                    <HrKpiItem
                      kpi={findKpi(data, 'concurrent_employees')}
                      loading={organization.isPending}
                      icon={<Layers className="size-4" />}
                    />
                    <HrKpiItem
                      kpi={findKpi(data, 'expiring_60d')}
                      loading={organization.isPending}
                      icon={<CalendarClock className="size-4" />}
                      tone="warning"
                    />
                  </KpiStrip>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                  <HrChartCard
                    chart={findChart(data, 'people_by_department')}
                    variant="horizontal"
                    {...state}
                  />
                  <HrChartCard
                    chart={findChart(data, 'people_by_position_level')}
                    centerLabel="Người"
                    {...state}
                  />
                  <HrChartCard
                    chart={findChart(data, 'top_positions')}
                    variant="horizontal"
                    className="lg:col-span-2"
                    {...state}
                  />
                </div>

                {data?.warnings.map((warning) => (
                  <p key={warning} className="text-xs text-muted-foreground">
                    {warning}
                  </p>
                ))}

                <AlertTable />
              </>
            ),
          },
          { value: 'matrix', label: 'Ma trận đơn vị', content: <MatrixTab /> },
          { value: 'timeline', label: 'Biến động theo tháng', content: <TimelineTab /> },
        ]}
      />
    </>
  )
}

/** Phân bổ nhân sự của HR_MANAGER, đọc `/manager/hr/dashboard/organization` và cảnh báo phân công. */
export function HrAssignmentsView() {
  return (
    <HrManagerPage>
      <AssignmentsContent />
    </HrManagerPage>
  )
}
