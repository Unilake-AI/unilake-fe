import { http } from '@/api/http'

export type AvailabilityStatus =
  | 'AVAILABLE'
  | 'NO_DATA'
  | 'NOT_EVALUATED'
  | 'UNSUPPORTED_API'
  | 'UNPUBLISHED'

export type DomainName = 'academic' | 'admissions' | 'hr'

export interface MetricDefinitionRead {
  metric_key: string
  domain: DomainName
  business_label: string
  business_definition: string
  counting_unit: string
  unit_label: string
  data_source: string
  aggregation_formula: string
  supported_filters: string[]
  required_permissions: string[]
  availability_status: AvailabilityStatus
  note?: string | null
}

export interface ManagerMetricValue {
  metric_key: string
  business_label: string
  business_definition: string
  counting_unit: string
  unit_label: string
  data_source: string
  aggregation_formula: string
  supported_filters: string[]
  required_permissions: string[]
  value: number | null
  availability_status: AvailabilityStatus
  data_freshness?: string | null
  note?: string | null
}

export interface BreakdownItem {
  key: string | null
  label: string
  value: number
  extra?: Record<string, number | string | null>
}

export interface ManagerChart {
  chart_id: string
  label: string
  counting_unit: string
  unit_label: string
  data_source: string
  items: BreakdownItem[]
}

export interface FilterOption {
  value: string
  label: string | null
}

export interface FilterGroup {
  key: string
  label: string
  options: FilterOption[]
}

export interface ManagerDashboardFilters {
  domain?: DomainName
  dataset_id?: number
  granularity?: 'day' | 'week' | 'month'
  department_code?: string
  position_code?: string
  employee_status?: string
  qualification_type?: string
  academic_year?: string
  semester_code?: string
  faculty_code?: string
  major_code?: string
  year_label?: string
  method_code?: string
  admission_status?: string
  application_from?: string
  application_through?: string
}

export interface ManagerDashboardResponse {
  domain: DomainName
  dataset_id: number | null
  data_freshness: string | null
  filters: FilterGroup[]
  metrics: ManagerMetricValue[]
  charts: ManagerChart[]
  note?: string | null
}

export interface DatasetQualitySummaryItem {
  dataset_id: number
  dataset_code: string
  dataset_name: string
  domain: DomainName
  evaluated_records: number | null
  valid_records: number | null
  invalid_records: number | null
  quarantined_records: number | null
  open_issues: number
  verified_issues: number
  last_evaluation_time: string | null
  publication_status: string
  gold_sync_status: string
  gold_updated: boolean
}

export interface DatasetQualitySupervisionResponse {
  items: DatasetQualitySummaryItem[]
  total: number
  note: string
}

export interface ManagerIngestionFilters {
  domain?: DomainName
  dataset_id?: number
  processing_status?: string
  search?: string
  limit?: number
  offset?: number
}

export interface IngestionQualitySummary {
  valid_rows?: number | null
  merged_rows?: number | null
  rows_to_fix?: number | null
}

export interface IngestionSyncSummary {
  gold_status?: string | null
  business_sync_status?: string | null
  synced_records?: number | null
}

export interface ManagerIngestionItem {
  job_id: number
  file_name: string
  dataset_id: number
  dataset_name: string
  domain: DomainName
  uploaded_by: string | null
  uploaded_at: string | null
  processing_status: string
  quality_summary: IngestionQualitySummary
  synchronization_status: IngestionSyncSummary
}

export interface ManagerIngestionPage {
  items: ManagerIngestionItem[]
  total: number
  limit: number
  offset: number
}

export interface ManagerAiCapabilities {
  configured: boolean
  max_rows: number
  data_layer: string
  note: string
}

export async function API_ManagerMetricsRegistry(domain?: DomainName) {
  return (
    await http.get<MetricDefinitionRead[]>('/manager/metrics/registry', {
      params: domain ? { domain } : undefined,
    })
  ).data
}

export async function API_ManagerDashboard(filters: ManagerDashboardFilters) {
  return (await http.get<ManagerDashboardResponse>('/manager/dashboard', { params: filters })).data
}

export async function API_ManagerQualityDatasets(params?: {
  domain?: DomainName
  dataset_id?: number
}) {
  return (
    await http.get<DatasetQualitySupervisionResponse>('/manager/quality/datasets', { params })
  ).data
}

export async function API_ManagerIngestion(filters: ManagerIngestionFilters) {
  return (await http.get<ManagerIngestionPage>('/manager/ingestion', { params: filters })).data
}

export interface TeachingBaseFilters {
  dataset_id?: number
  academic_year?: string
  semester_code?: string
  faculty_code?: string
  course_code?: string
  search?: string
  limit?: number
  offset?: number
}

export interface TeachingCourseItem {
  course_code: string
  course_name: string
  section_count: number
  enrollment_count: number
  unique_students: number
}

export interface TeachingCoursesResponse {
  items: TeachingCourseItem[]
  total: number
  limit: number
  offset: number
}

export interface TeachingLecturerItem {
  lecturer_id: number
  employee_code: string | null
  lecturer_name: string
  classes_count: number
  assigned_enrollments_count: number
  faculties: string[]
}

export interface TeachingLecturersResponse {
  assigned_lecturers_count: number
  items: TeachingLecturerItem[]
  total: number
  limit: number
  offset: number
}

export interface TeachingSectionsFilters extends TeachingBaseFilters {
  class_status?: string
  unassigned_only?: boolean
  sort_by?: 'class_code' | 'course_name' | 'enrolled_count' | 'max_capacity' | 'semester_label'
  sort_dir?: 'asc' | 'desc'
}

export interface TeachingSectionItem {
  class_id: number
  class_code: string
  course_code: string
  course_name: string
  faculty_code: string | null
  faculty_name: string | null
  lecturer_name: string | null
  enrolled_count: number
  max_capacity: number | null
  semester_label: string
  academic_year: string
  class_status: string
}

export interface TeachingSectionsResponse {
  items: TeachingSectionItem[]
  total: number
  limit: number
  offset: number
}

export async function API_ManagerAiCapabilities() {
  return (await http.get<ManagerAiCapabilities>('/manager/ai-capabilities')).data
}

export async function API_ManagerTeachingCourses(filters: TeachingBaseFilters) {
  return (
    await http.get<TeachingCoursesResponse>('/manager/academic/teaching/courses', {
      params: filters,
    })
  ).data
}

export async function API_ManagerTeachingLecturers(filters: TeachingBaseFilters) {
  return (
    await http.get<TeachingLecturersResponse>('/manager/academic/teaching/lecturers', {
      params: filters,
    })
  ).data
}

export async function API_ManagerTeachingSections(filters: TeachingSectionsFilters) {
  return (
    await http.get<TeachingSectionsResponse>('/manager/academic/teaching/sections', {
      params: filters,
    })
  ).data
}
