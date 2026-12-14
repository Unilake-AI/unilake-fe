import type { QualityEvidenceData } from '@/components/page/quality-evidence'
export type UploadDomain = 'hr' | 'academic' | 'admissions'

export type MappingSourceType = 'CSV' | 'EXCEL'

export type StaffImportDateFormat = '%Y-%m-%d' | '%d/%m/%Y' | '%m/%d/%Y'

export interface StaffImportOptions {
  import_type: string
  version: string
  field_mapping?: Record<string, string>
  ignored_columns?: string[]
  date_format?: StaffImportDateFormat
  mapping_revision?: number
  workbook_step?: boolean
  processing_mode?: 'business' | 'bronze_only' | 'quality_review'
  unmapped_policy?: 'review' | 'bronze'
}

export interface StaffImportType {
  import_type: string
  version: string
  domain: UploadDomain
  label: string
  enabled: boolean
  default_write_mode?: WorkbookWriteMode
  allowed_write_modes?: WorkbookWriteMode[]
  fields: {
    name: string
    aliases: string[]
    kind: string
    accepted_values?: Record<string, string>
  }[]
}

export interface UploadFileLayout {
  quality_evidence?: QualityEvidenceData
  columns: string[]
  sheet_names: string[]
  sheet_name: string | null
  sheet_groups?: string[][]
  column_kinds?: Record<string, string>
  reference_issues?: StaffImportIssue[]
  value_issues?: StaffImportIssue[]
  value_issue_groups?: ValueIssueGroup[]
  value_issue_groups_truncated?: boolean
}

export interface StaffImportIssue {
  code: string
  field?: string | null
  field_label?: string | null
  column?: string | null
  columns?: string[] | Record<string, string>
  locator?: string
  value?: string
  catalog?: string
  sheet?: string | null
  row_number?: number
  message?: string
  /** Lỗi trùng khóa trong cùng tệp (IMPORT_CONFLICTING_ROWS): dòng gốc và khóa bị trùng. */
  key_label?: string
  previous_value?: string
  previous_row_number?: number | null
  previous_sheet?: string | null
}

export interface StaffImportLayout {
  status: 'MAPPED' | 'NEEDS_MAPPING'
  field_mapping: Record<string, string>
  issues?: StaffImportIssue[]
  suggested_workflow?: string | null
  suggestions?: Record<string, { field: string; score: number }[]>
  extensions?: string[]
  bronze_only?: string[]
  mapping_revision?: number | null
}

export interface StaffImportReport {
  /** Giải thích lỗi của bước xử lý tự động khi không có lỗi theo dòng/cột. */
  failure_explanation?: {
    stage?: string | null
    stage_label?: string | null
    reason: string
    action: string
    system_fault: boolean
    similar_failures: number
    recovered: boolean
  } | null
  quality_review?: boolean
  quality_evidence?: QualityEvidenceData
  workbook_batch?: { batch_id: string; step_id: number }
  bronze_status?: string | null
  bronze_only?: boolean
  silver_status?: string | null
  silver_error?: string | null
  gold_status?: string | null
  gold_error?: string | null
  database_status?: string | null
  database_error?: string | null
  database_committed: boolean
  error_report?: {
    code: string
    issue_count?: number
    issues?: StaffImportIssue[]
    issue_groups?: { code: string; field: string | null; count: number }[]
  } | null
}

export type UploadIngestionParams = {
  file: File
  parserOptions?: Record<string, unknown>
  importOptions?: StaffImportOptions
  onUploadProgress?: (percent: number) => void
} & (
  | { mode: 'existing'; datasetId: number }
  | { mode: 'new'; datasetName: string; description?: string; domain?: UploadDomain }
)

export type MappingConfiguration = {
  value_aliases?: Record<string, Record<string, string>>
  aliases?: Record<string, string>
  synonyms?: Record<string, string>
  extensions?: string[]
  profiles?: Record<
    string,
    { columns: string[]; fields: Record<string, string>; ignored: string[] }
  >
}

export type MappingRevision = {
  revision: number
  configuration: MappingConfiguration
  changed_by: string
  change_reason: string
  changed_at: string
}

export type WorkbookDiscovery = {
  kind: 'single' | 'same' | 'mixed' | 'needs_review' | 'none'
  summary?: { recognized: number; skipped: number; requires_confirmation: number }
  sheets: {
    name: string
    status: 'recognized' | 'confirm' | 'unsupported' | 'forbidden_domain' | 'skipped' | 'manual'
    reason?: string
    candidates: string[]
    unsupported_workflows: string[]
    mapping_issues?: Record<string, { code: string; field?: string; columns?: string[] }[]>
    /** Tệp khớp công việc của bộ dữ liệu khác (lý do incompatible_destination). */
    matching_workflows?: string[]
    /** Phân hệ mà tệp thuộc về khi tài khoản không có quyền (lý do forbidden_domain). */
    foreign_domains?: string[]
  }[]
  groups: string[][]
  legacy_relational: boolean
}

export type WorkbookWriteMode = 'INSERT' | 'UPDATE' | 'UPSERT'

export type WorkbookSelection = {
  sheet: string
  dataset_id: number
  import_type: string
  write_mode?: WorkbookWriteMode
}

export type WorkbookStep = {
  step_id: number
  import_type: string
  dataset_id: number
  sheets: string[]
  mapping_revision: number
  write_mode: WorkbookWriteMode
  depends_on: number[]
  issue_count: number
  issues: StaffImportIssue[]
  blocked_by?: number[]
  missing_reference_rows?: number
  reference_problems?: WorkbookReferenceProblem[]
  value_issue_groups?: ValueIssueGroup[]
  value_issue_groups_truncated?: boolean
  reference_counts: { existing: number; planned: number; missing: number; ambiguous: number }
}

export type WorkbookReferenceProblem = {
  catalog: string
  code: string
  unique_values: number
  occurrences: number
  affected_rows: number
  values: {
    value: string
    occurrences: number
    affected_rows: number
    locations: { locator: string; sheet?: string | null; row_number?: number | null }[]
  }[]
}

export type WorkbookPlan = {
  kind?: 'single' | 'same' | 'mixed'
  steps: WorkbookStep[]
  plan_digest: string
  can_confirm: boolean
}

export type WorkbookBatch = {
  batch_id: string
  source_filename: string
  status: 'RUNNING' | 'SYNCED' | 'BLOCKED'
  steps: (WorkbookStep & {
    job_id: number
    status: 'QUEUED' | 'PROCESSING' | 'WAITING' | 'BLOCKED' | 'FAILED' | 'SYNCED'
    error_code: string | null
  })[]
}

export type ValueIssueGroup = {
  field: string
  label: string
  code: string
  kind: string
  value?: string | null
  normalized_value?: string | null
  required: boolean
  minimum?: number | null
  maximum?: number | null
  max_length?: number | null
  choices: { value: string; label: string }[]
  can_propose: boolean
  affected_rows: number
  locations: { locator: string; sheet?: string | null; row_number?: number | null }[]
}

export type ValueMappingRequest = {
  kind?: 'VALUE' | 'HEADER'
  request_id: number
  field: string
  source_value: string
  target_value: string
  requested_by: string
  created_at: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  revision?: number | null
}
