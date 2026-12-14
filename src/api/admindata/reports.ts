import { http } from '@/api/http'

export type ReportCell = string | number | null
export type GovernanceReport = { code: string; title: string; chart: boolean }
export type GovernanceDocument = {
  report: GovernanceReport
  created_at: string
  columns: string[]
  rows: ReportCell[][]
  chart_rows: ReportCell[][]
  summary: [string, ReportCell][]
  status: 'READY' | 'NO_DATA'
  note: string | null
  total: number
  offset: number
}
export type GovernanceReportFilters = {
  domain?: string
  dataset_id?: number
  start?: string
  end?: string
  offset?: number
}

const reportsPath = '/governance/reports'
export const listGovernanceReports = async () =>
  (await http.get<GovernanceReport[]>(reportsPath)).data

export const getGovernanceReport = async (code: string, params?: GovernanceReportFilters) =>
  (await http.get<GovernanceDocument>(`${reportsPath}/${encodeURIComponent(code)}`, { params }))
    .data

export const exportGovernanceReport = async (
  code: string,
  params: GovernanceReportFilters,
  format: 'xlsx' | 'pdf'
) =>
  (
    await http.get<Blob>(`${reportsPath}/${encodeURIComponent(code)}`, {
      params: { ...params, format },
      responseType: 'blob',
    })
  ).data
