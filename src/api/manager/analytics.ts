import { http } from '@/api/http'

export type AvailabilityStatus =
  'AVAILABLE' | 'NO_DATA' | 'NOT_EVALUATED' | 'UNSUPPORTED_API' | 'UNPUBLISHED'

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
  /** Đào tạo: số sinh viên (khoa, ngành, khóa) hoặc số lớp (học kỳ) khi chọn lựa chọn này. */
  count?: number | null
  /** Khoa: số lớp học phần xác định được thuộc khoa (0: chưa lọc lớp theo khoa được). */
  class_count?: number | null
  /** Ngành: mã khoa chứa ngành. */
  parent?: string | null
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
  /** Tuyển sinh: năm đang xem (mặc định năm mới nhất). */
  selected_year?: string | null
  /** Tuyển sinh: các năm, cũ trước mới sau, cùng bộ lọc trừ năm. */
  admission_years?: AdmissionYearSummary[] | null
  admission_season?: AdmissionSeasonSeries[] | null
}

export interface AdmissionYearSummary {
  year_label: string
  first_application: string | null
  applications: number
  decided: number
  admitted: number
  confirmed: number
  /** Trúng tuyển nhưng từ chối nhập học. */
  declined?: number
}

export interface AdmissionSeasonSeries {
  year_label: string
  points: { day: number; applied_on: string; cumulative: number }[]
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
  /** Mốc thử nghiệm "lâu chưa cập nhật" (ngày) cho bộ dữ liệu này. */
  stale_after_days?: number
  days_since_evaluation?: number | null
  is_stale?: boolean
}

export interface DatasetQualitySupervisionResponse {
  items: DatasetQualitySummaryItem[]
  total: number
  note: string
}

/** Một phép kiểm tra độ đầy đủ (completeness) hoặc độ khớp giữa các bộ dữ liệu (consistency). */
export interface DataCheckItem {
  check_id: string
  category: 'completeness' | 'consistency'
  title: string
  problem_label: string
  unit: string
  /** null: chưa kiểm tra được. */
  affected: number | null
  total: number | null
  samples: string[]
  impact: string[]
  fix_hint: string
  /** Bộ dữ liệu cần nạp lại để sửa. */
  fix_dataset?: string | null
}

export interface DataChecksResponse {
  domain: DomainName
  supported: boolean
  checked_at: string
  items: DataCheckItem[]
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
  /** Mã lỗi pipeline khi thất bại. */
  processing_error?: string | null
  /** Lý do lỗi bằng lời, viết cho trưởng phòng. */
  error_text?: string | null
  /** Lần lỗi đã được khắc phục bởi lần nhập thành công lúc này (cùng bộ dữ liệu). */
  resolved_at?: string | null
}

/** Lần nhập lỗi mà sau đó chưa có lần nhập thành công cho cùng bộ dữ liệu. */
export interface IngestionFailureItem {
  job_id: number
  file_name: string
  dataset_id: number
  dataset_name: string
  uploaded_by: string | null
  uploaded_at: string | null
  error_code: string | null
  error_text: string
  action: string
  /** Hệ thống vẫn đang dùng dữ liệu của lần thành công này; null: chưa từng có. */
  fallback_at: string | null
}

export interface IngestionDatasetStatus {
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

export interface IngestionSummaryResponse {
  window_days: number
  uploads_recent: number
  succeeded_recent: number
  failed_recent: number
  uploaders_recent: number
  open_failures: IngestionFailureItem[]
  datasets: IngestionDatasetStatus[]
  conclusion: string[]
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

export async function API_ManagerQualityChecks(domain: DomainName) {
  return (await http.get<DataChecksResponse>('/manager/quality/checks', { params: { domain } }))
    .data
}

export async function API_ManagerQualityDatasets(params?: {
  domain?: DomainName
  dataset_id?: number
}) {
  return (
    await http.get<DatasetQualitySupervisionResponse>('/manager/quality/datasets', { params })
  ).data
}

/** Nhập liệu nhìn theo việc cần làm: lỗi còn treo, lần cập nhật gần nhất của từng bộ dữ liệu. */
export async function API_ManagerIngestionSummary(domain?: DomainName) {
  return (
    await http.get<IngestionSummaryResponse>('/manager/ingestion/summary', {
      params: domain ? { domain } : undefined,
    })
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
  fill_band?: FillBand
  sort_by?:
    | 'class_code'
    | 'course_name'
    | 'enrolled_count'
    | 'max_capacity'
    | 'semester_label'
    | 'fill_rate'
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
  /** % sĩ số / sức chứa; null khi lớp chưa khai báo sức chứa. */
  fill_rate?: number | null
}

/** Mức lấp đầy: low (vắng) / mid / full (vừa đủ) / over (vượt sức chứa) / no_capacity. */
export type FillBand = 'low' | 'mid' | 'full' | 'over' | 'no_capacity'

export interface TeachingFillSummary {
  low_threshold: number
  full_threshold: number
  class_count: number
  no_capacity_count: number
  enrolled_total: number
  capacity_total: number
  avg_fill_rate: number | null
  low_count: number
  mid_count: number
  full_count: number
  over_count: number
  attention: TeachingSectionItem[]
  attention_total: number
}

export interface TeachingSectionsResponse {
  items: TeachingSectionItem[]
  total: number
  limit: number
  offset: number
  fill_summary?: TeachingFillSummary | null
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

// --- Kết quả học tập theo học phần (dữ liệu đã công bố, cùng nguồn với trợ lý AI) -----------

export interface AcademicPeriod {
  academic_year: string
  semester_code: string
  label: string
}

export interface CourseResultsSummary {
  course_count: number
  total_enrollments: number
  graded_count: number
  failed_count: number
  pending_count: number
  failure_rate: number | null
  grade_completion_rate: number | null
  courses_above_alert: number
  courses_below_completion_target: number
}

export interface CourseResultItem {
  course_code: string
  course_name?: string | null
  faculty_code?: string | null
  faculty_name?: string | null
  class_count: number
  total_enrollments: number
  graded_count: number
  passed_count: number
  failed_count: number
  pending_count: number
  failure_rate: number | null
  grade_completion_rate: number | null
  avg_midterm_score?: number | null
  avg_final_score?: number | null
  scored_count?: number
  avg_total_score?: number | null
}

export interface ScoreBandItem {
  key: 'A' | 'B' | 'C' | 'D' | 'F'
  label: string
  min_score: number
  count: number
}

export interface ClassResultItem {
  course_code: string
  class_code: string
  lecturer_code?: string | null
  lecturer_name?: string | null
  graded_count: number
  failed_count: number
  pending_count: number
  failure_rate: number | null
  grade_completion_rate: number | null
  avg_midterm_score?: number | null
  avg_final_score?: number | null
}

export interface FacultyResultItem {
  faculty_code: string
  faculty_name: string
  course_count: number
  total_enrollments: number
  graded_count: number
  failed_count: number
  failure_rate: number | null
  courses_above_alert: number
}

export interface CourseResultsResponse {
  periods: AcademicPeriod[]
  period: AcademicPeriod | null
  previous_period: AcademicPeriod | null
  alert_failure_rate: number
  completion_target: number
  published_at: string | null
  summary: CourseResultsSummary | null
  previous_summary: CourseResultsSummary | null
  courses: CourseResultItem[]
  classes: ClassResultItem[]
  faculties?: FacultyResultItem[]
  unmapped_course_count?: number
  /**
   * "course": khoa quản lý học phần (qua khung chương trình). "student": khoa của sinh viên, dùng khi
   * chưa học phần nào gắn được khoa; khi đó không lọc được học phần theo khoa.
   */
  faculty_basis?: 'course' | 'student'
  score_bands?: ScoreBandItem[]
  scored_count?: number
  avg_total_score?: number | null
}

export async function API_ManagerCourseResults(params: {
  academic_year?: string
  semester_code?: string
}) {
  return (await http.get<CourseResultsResponse>('/manager/academic/course-results', { params }))
    .data
}

// --- Báo cáo định kỳ Phòng Đào tạo ----------------------------------------------------------
// Một API cho 4 báo cáo: GET /manager/academic/reports/{kind}. Cùng một nội dung dùng cho phần
// xem trước (JSON) và file PDF, nên hai bên luôn khớp nhau.

/** results: Kết quả học tập · teaching: Tổ chức giảng dạy · scale: Quy mô · quality: Chất lượng dữ liệu */
export type PeriodicReportKind = 'results' | 'teaching' | 'scale' | 'quality'

export interface SemesterReportKpi {
  label: string
  value: string
  context: string
}

export interface SemesterReportTable {
  title: string
  columns: string[]
  rows: string[][]
  note?: string | null
  empty_text?: string | null
}

export interface SemesterReportBand {
  label: string
  count: number
  /** Đơn vị in sau con số, ví dụ "học phần", "lớp", "phiếu". */
  unit?: string
  /** "bad": mức có vấn đề, tô đỏ khi có ít nhất một mục. */
  tone?: 'normal' | 'bad'
}

export interface SemesterReportSection {
  key: string
  title: string
  takeaway: string
  bands: SemesterReportBand[]
  table?: SemesterReportTable | null
}

export interface SemesterReport {
  kind?: PeriodicReportKind
  title: string
  department: string
  period_label: string
  faculty_label: string | null
  published_at: string | null
  generated_at: string
  conclusion: string[]
  kpis: SemesterReportKpi[]
  sections: SemesterReportSection[]
  data_warnings: string[]
  thresholds_note: string
}

export interface SemesterReportParams {
  academic_year?: string
  semester_code?: string
  faculty_code?: string
}

export async function API_ManagerPeriodicReport(
  kind: PeriodicReportKind,
  params: SemesterReportParams
) {
  return (await http.get<SemesterReport>(`/manager/academic/reports/${kind}`, { params })).data
}

export async function API_ManagerPeriodicReportPdf(
  kind: PeriodicReportKind,
  params: SemesterReportParams
) {
  return (
    await http.get<Blob>(`/manager/academic/reports/${kind}`, {
      params: { ...params, format: 'pdf' },
      responseType: 'blob',
    })
  ).data
}

// --- Chương trình đào tạo -------------------------------------------------------------------

export interface CurriculumProgramItem {
  program_code: string
  program_name: string
  major_name?: string | null
  faculty_name?: string | null
  degree_level?: string | null
  duration_years?: number | null
  status: string
  curriculum_count: number
  current_curriculum?: string | null
  course_count: number
  required_course_count: number
  total_credits: number
  student_count: number
  active_student_count: number
}

export interface CurriculumSummary {
  program_count: number
  active_program_count: number
  programs_with_students: number
  curriculum_count: number
  curricula_without_courses: number
  course_count: number
  courses_without_curriculum: number
  student_count: number
}

export interface CurriculumResponse {
  summary: CurriculumSummary
  programs: CurriculumProgramItem[]
}

export async function API_ManagerCurriculum() {
  return (await http.get<CurriculumResponse>('/manager/academic/curriculum')).data
}
