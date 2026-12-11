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

/** Bảng chéo: mỗi hàng một nhóm, mỗi cột một nhóm của chiều thứ hai. */
export type HrTable = {
  table_id: string
  title: string
  description: string
  row_header: string
  unit_label: string
  availability_status: HrAvailability
  columns: { key: string; label: string }[]
  rows: {
    key: string
    label: string
    /** Cùng thứ tự với `columns`. */
    values: number[]
    total: number
    extra: Record<string, number | string | null>
  }[]
  /** Tên các số trong `rows[].extra`, theo thứ tự hiển thị. */
  extra_columns: { key: string; label: string }[]
  /** false khi cộng các cột không có nghĩa. */
  show_total: boolean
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
  tables: HrTable[]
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

export type HrLecturerRow = {
  employee_id: number
  employee_code: string
  full_name: string
  degree_label: string
  title_label: string
  research_field: string | null
  /** Số lớp học phần được phân công trong học kỳ `semester_code`. */
  classes: number
}

export type HrLecturerPage = {
  semester_code: string | null
  items: HrLecturerRow[]
  total: number
  limit: number
  offset: number
}

export type HrTeachingRow = {
  employee_id: number
  employee_code: string
  full_name: string
  degree_label: string
  classes: number
  credits: number
  students: number
}

export type HrTeachingLoad = HrDashboard & {
  semester_code: string | null
  items: HrTeachingRow[]
  total: number
  limit: number
  offset: number
}

export function findTable(dashboard: HrDashboard | undefined, tableId: string) {
  return dashboard?.tables.find((table) => table.table_id === tableId)
}

export function findKpi(dashboard: HrDashboard | undefined, key: string) {
  return dashboard?.kpis.find((kpi) => kpi.key === key)
}

export function findChart(dashboard: HrDashboard | undefined, chartId: string) {
  return dashboard?.charts.find((chart) => chart.chart_id === chartId)
}
