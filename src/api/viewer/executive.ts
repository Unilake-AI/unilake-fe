import { http } from '@/api/http'
import type { HrChart, HrKpi, HrTable } from '@/api/shared/hr-dashboard'

/** Hợp đồng dashboard điều hành của VIEWER (BE: app/shared/executive_dashboard.py). */
export type ExecutiveDomain = 'academic' | 'admissions' | 'hr' | 'university' | 'data'

export type ExecutiveKpi = HrKpi & {
  domain: ExecutiveDomain
  /** Tab có phân tích chi tiết của chỉ số. */
  href: string | null
}

export type ExecutiveMeta = {
  report: string
  as_of: string
  /** Thời điểm dữ liệu được đồng bộ gần nhất của từng phòng. */
  data_freshness: Record<string, string | null>
  scope_note: string
  applied_filters: Record<string, number | string>
}

export type ExecutiveDashboard = {
  meta: ExecutiveMeta
  kpis: ExecutiveKpi[]
  charts: HrChart[]
  tables: HrTable[]
  warnings: string[]
}

export type ExecutiveAlert = {
  key: string
  severity: 'high' | 'medium' | 'low'
  domain: ExecutiveDomain
  title: string
  detail: string
  value: number | null
  unit_label: string
  /** Luật sinh cảnh báo, viết bằng lời. */
  rule: string
  href: string | null
}

export type ExecutiveAlerts = {
  meta: ExecutiveMeta
  items: ExecutiveAlert[]
  counts: Record<string, number>
}

/** KPI toàn trường gộp Đào tạo, Tuyển sinh, Nhân sự và mức công bố dữ liệu. */
export async function API_ViewerExecutiveOverview() {
  return (await http.get<ExecutiveDashboard>('/viewer/executive/overview')).data
}

/** Cảnh báo điều hành gộp 3 phòng, kèm luật sinh cảnh báo. */
export async function API_ViewerExecutiveAlerts() {
  return (await http.get<ExecutiveAlerts>('/viewer/executive/alerts')).data
}

/** Tuyển sinh toàn trường: phễu đến sinh viên, phương thức, ngành, tỉnh, các năm. */
export async function API_ViewerExecutiveAdmissions() {
  return (await http.get<ExecutiveDashboard>('/viewer/executive/admissions')).data
}

/** Đào tạo toàn trường: quy mô, trạng thái, kết quả theo khoa, điểm chữ. */
export async function API_ViewerExecutiveAcademic() {
  return (await http.get<ExecutiveDashboard>('/viewer/executive/academic')).data
}

/** Nhân sự toàn trường: đội ngũ, trình độ, độ tuổi, tỷ lệ sinh viên/giảng viên. */
export async function API_ViewerExecutiveWorkforce() {
  return (await http.get<ExecutiveDashboard>('/viewer/executive/workforce')).data
}

export function findExecutiveChart(dashboard: ExecutiveDashboard | undefined, chartId: string) {
  return dashboard?.charts.find((chart) => chart.chart_id === chartId)
}

export function findExecutiveTable(dashboard: ExecutiveDashboard | undefined, tableId: string) {
  return dashboard?.tables.find((table) => table.table_id === tableId)
}
