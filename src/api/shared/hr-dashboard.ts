/**
 * Hợp đồng dashboard phòng Nhân sự (BE: app/shared/hr_dashboard.py).
 * Nhãn đã là tiếng Việt; `description` nói rõ cách tính để hiện khi rê chuột.
 * `value: null` kèm `NOT_EVALUATED` nghĩa là chưa đủ dữ liệu để kết luận, không phải 0.
 */
export type HrAvailability = 'AVAILABLE' | 'NO_DATA' | 'NOT_EVALUATED'

export type HrKpi = {
  key: string
  label: string
  value: number | null
  unit_label: string
  availability_status: HrAvailability
  numerator: number | null
  denominator: number | null
  description: string
  note: string | null
}

export type HrChartItem = {
  key: string
  label: string
  value: number
  share_pct: number | null
  extra: Record<string, number | string | null>
}

export type HrChart = {
  chart_id: string
  title: string
  chart_type: 'bar' | 'donut' | 'line'
  unit_label: string
  description: string
  availability_status: HrAvailability
  items: HrChartItem[]
  note: string | null
}

export type HrDashboard = {
  meta: {
    audience: 'manager' | 'staff'
    report: string
    as_of: string
    data_freshness: string | null
    source_datasets: number
    scope_note: string
    applied_filters: Record<string, number | string>
  }
  kpis: HrKpi[]
  charts: HrChart[]
  warnings: string[]
}

export type HrProfileGap = {
  employee_id: number
  employee_code: string
  full_name: string
  status_label: string
  is_lecturer: boolean
  missing_fields: string[]
  missing_labels: string[]
}

export type HrProfileQuality = HrDashboard & {
  items: HrProfileGap[]
  total: number
  limit: number
  offset: number
}

export type HrAssignmentAlert = {
  reason_code: 'DEPARTED_ACTIVE' | 'OVERDUE_ACTIVE' | 'EXPIRING_SOON' | 'UNASSIGNED'
  reason_label: string
  employee_id: number
  employee_code: string
  full_name: string
  status_label: string
  assignment_id: number | null
  department_name: string | null
  position_name: string | null
  start_date: string | null
  end_date: string | null
  days_remaining: number | null
}

export type HrAssignmentAlerts = HrDashboard & {
  horizon_days: number
  items: HrAssignmentAlert[]
  total: number
  limit: number
  offset: number
}

export function findKpi(dashboard: HrDashboard | undefined, key: string) {
  return dashboard?.kpis.find((kpi) => kpi.key === key)
}

export function findChart(dashboard: HrDashboard | undefined, chartId: string) {
  return dashboard?.charts.find((chart) => chart.chart_id === chartId)
}
