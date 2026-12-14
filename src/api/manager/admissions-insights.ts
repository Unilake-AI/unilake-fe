import { http } from '@/api/http'

import type { AdmissionSeasonSeries, SemesterReport } from './analytics'

export interface InsightTotals {
  applications: number
  applicants: number
  first_choice: number
  decided: number
  admitted: number
  rejected: number
  pending: number
  confirmed: number
  /** Trúng tuyển nhưng từ chối hoặc rút. */
  declined: number
  /** Trúng tuyển, chưa trả lời. */
  awaiting: number
}

export interface MajorInsight extends InsightTotals {
  major_code: string
  major_name: string
  /** Số hồ sơ cùng kỳ năm trước. */
  previous_applications: number | null
  min_admitted_score: number | null
  previous_min_admitted_score: number | null
  previous_confirmation_rate: number | null
}

export interface MethodInsight {
  method_code: string
  method_name: string
  applications: number
  decided: number
  admitted: number
}

/** Một khoảng điểm [score_from, score_to). */
export interface ScoreBin {
  score_from: number
  score_to: number
  admitted: number
  rejected: number
  confirmed: number
  declined: number
}

/** Phổ điểm của một phương thức: mỗi phương thức có thang điểm riêng (30, 100, 1200...). */
export interface MethodScores {
  method_code: string
  method_name: string
  max_score: number | null
  /** Độ rộng mỗi khoảng điểm, theo thang của phương thức. */
  bin_width: number
  decided: number
  admitted: number
  min_admitted_score: number | null
  score_missing: number
  bins: ScoreBin[]
}

export interface CaseItem {
  admission_id: number
  full_name: string | null
  major_name: string | null
  method_name: string | null
  application_date: string | null
  admission_score: number | null
  days_waiting: number | null
}

export interface MajorYear {
  year_label: string
  major_code: string
  major_name: string
  admitted: number
  confirmed: number
  declined: number
}

export interface AdmissionInsights {
  selected_year: string | null
  previous_year: string | null
  years: string[]
  data_freshness: string | null
  totals: InsightTotals
  previous_totals: InsightTotals | null
  /** So số hồ sơ với cùng kỳ năm trước, tới ngày/tháng này. */
  compare_until: string | null
  previous_same_period: number | null
  majors: MajorInsight[]
  methods: MethodInsight[]
  method_by_major: { major_code: string; method_code: string; applications: number }[]
  provinces: { province: string; applicants: number }[]
  province_missing: number
  /** Phổ điểm theo phương thức, phương thức nhiều hồ sơ có kết quả đứng trước. */
  score_methods: MethodScores[]
  score_missing: number
  confirmation_season: AdmissionSeasonSeries[]
  pending_cases: CaseItem[]
  awaiting_cases: CaseItem[]
  /** Trúng tuyển và xác nhận của từng ngành trong mọi năm. */
  major_years: MajorYear[]
}

export interface InsightFilters {
  year_label?: string
  major_code?: string
  method_code?: string
  /** Năm để so sánh; bỏ trống thì so với năm liền trước năm đang xem. */
  compare_year?: string
}

export async function API_AdmissionsInsights(filters: InsightFilters) {
  return (await http.get<AdmissionInsights>('/manager/admissions/insights', { params: filters }))
    .data
}

// --- Báo cáo tổng hợp và danh sách xuất ---------------------------------------------------------

export type AdmissionReportKind = 'season' | 'results' | 'enrollment'
export type AdmissionListKind = 'applications' | 'results' | 'enrollment' | 'pending' | 'awaiting'

type Cell = string | number | null

export interface AdmissionListPreview {
  report: { code: AdmissionListKind; title: string }
  department: string
  created_at: string
  filters: Record<string, string>
  status: 'READY' | 'NO_DATA'
  note: string | null
  columns: string[]
  rows: Cell[][]
  total: number
  offset: number
}

/** Cùng khuôn với báo cáo định kỳ của Phòng Đào tạo (dùng chung phần xem trước). */
export async function API_AdmissionsReport(kind: AdmissionReportKind, filters: InsightFilters) {
  return (
    await http.get<SemesterReport>(`/manager/admissions/reports/${kind}`, { params: filters })
  ).data
}

export async function API_AdmissionsReportPdf(kind: AdmissionReportKind, filters: InsightFilters) {
  return (
    await http.get<Blob>(`/manager/admissions/reports/${kind}`, {
      params: { ...filters, format: 'pdf' },
      responseType: 'blob',
    })
  ).data
}

export async function API_AdmissionsList(
  kind: AdmissionListKind,
  filters: InsightFilters & { limit?: number; offset?: number }
) {
  return (
    await http.get<AdmissionListPreview>(`/manager/admissions/lists/${kind}`, { params: filters })
  ).data
}

export async function API_AdmissionsListExcel(kind: AdmissionListKind, filters: InsightFilters) {
  return (
    await http.get<Blob>(`/manager/admissions/lists/${kind}`, {
      params: { ...filters, format: 'xlsx' },
      responseType: 'blob',
    })
  ).data
}

export interface ReportExportItem {
  export_id: number
  export_kind: 'report' | 'list'
  code: string
  title: string
  file_format: 'pdf' | 'xlsx'
  /** Bộ lọc đã dùng; gửi lại để tạo lại đúng tệp đó với số liệu hiện tại. */
  params: InsightFilters
  scope_label: string | null
  row_count: number | null
  created_at: string
  exported_by: string
  mine: boolean
}

export async function API_AdmissionsExports(limit = 10) {
  return (
    await http.get<{ items: ReportExportItem[] }>('/manager/admissions/exports', {
      params: { limit },
    })
  ).data
}
