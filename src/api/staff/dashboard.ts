import { http } from '@/api/http'
import type { DataCheckItem } from '@/api/manager/analytics'

export type StaffDrilldown = {
  entity: string
  params: Record<string, string | number>
}

export type StaffDashboard = {
  domain: string
  dataset_id: number | null
  sources: { value: number; label: string }[]
  filters: { key: string; label: string; options: { value: string; label: string | null }[] }[]
  metrics: {
    key: string
    label: string
    unit: string
    definition: string
    value: number | null
    state: 'AVAILABLE' | 'NO_SOURCE' | 'NO_DATA' | 'NOT_APPLICABLE'
    updated_at: string | null
    drilldown: StaffDrilldown
  }[]
  charts: {
    key?: string
    id?: string
    label: string
    unit: string
    points: { label: string | null; value: number; drilldown: StaffDrilldown }[]
  }[]
  checks: {
    label: string
    action: string
    value: number
    unit: string
    drilldown: StaffDrilldown
  }[]
}

export async function API_GetStaffDashboard(domain: string, filters: Record<string, string>) {
  return (await http.get<StaffDashboard>('/staff/dashboard', { params: { ...filters, domain } }))
    .data
}

export function staffBusinessHref(domain: string, { entity, params }: StaffDrilldown) {
  const query = new URLSearchParams({ domain, entity })
  Object.entries(params).forEach(([key, value]) => query.set(key, String(value)))
  return `/staff/business?${query.toString()}`
}

// --- Trang Tổng quan của nhân viên: việc cần làm (GET /staff/workboard/{domain}) ---------------

export type WorkboardFailure = {
  job_id: number
  file_name: string
  dataset_id: number
  dataset_name: string
  uploaded_by: string | null
  uploaded_at: string | null
  error_code: string | null
  error_text: string
  action: string
  fallback_at: string | null
}

export type WorkboardIssue = {
  issue_id: string
  title: string
  dataset_name: string | null
  status: 'ASSIGNED' | 'PENDING_VERIFICATION'
  created_at: string | null
}

export type WorkboardGap = {
  check_id: string
  problem_label: string
  affected: number
  total: number
  unit: string
  fix_hint: string
  impact: string[]
}

export type WorkboardDataset = {
  dataset_id: number
  dataset_name: string
  last_success_at: string | null
  last_success_file: string | null
  last_success_by: string | null
  last_success_rows: number | null
  latest_attempt_at: string | null
  latest_status: string | null
  has_open_failure: boolean
  stale_after_days: number
  days_since_success: number | null
  is_stale: boolean
}

export type StaffWorkboard = {
  domain: string
  conclusion: string[]
  open_failures: WorkboardFailure[]
  issues: WorkboardIssue[]
  issues_assigned: number
  issues_waiting: number
  gaps: WorkboardGap[]
  checks_total: number
  /** Mọi phép kiểm tra, cả phép đạt. */
  checks?: DataCheckItem[]
  datasets: WorkboardDataset[]
  stale_datasets: number
}

export async function API_GetStaffWorkboard(domain: string) {
  return (await http.get<StaffWorkboard>(`/staff/workboard/${domain}`)).data
}

// --- Trang Sinh viên: tóm tắt (GET /staff/academic/students/summary) --------------------------

export type StudentFacet = { value: string; label: string; count: number; parent: string | null }

export type StudentSummary = {
  total: number
  active: number
  without_cohort: number
  faculties: StudentFacet[]
  majors: StudentFacet[]
  years: StudentFacet[]
  cohorts: StudentFacet[]
  statuses: StudentFacet[]
  gaps: { key: string; text: string; action: string; count: number }[]
  students_dataset_id: number | null
}

export async function API_StaffStudentSummary() {
  return (await http.get<StudentSummary>('/staff/academic/students/summary')).data
}
