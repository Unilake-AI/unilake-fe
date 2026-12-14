import { isAxiosError } from 'axios'

import { http } from '@/api/http'
import type { IngestionJob } from '@/types/ingestion'
import type {
  MappingRevision,
  MappingSourceType,
  WorkbookDiscovery,
  WorkbookSelection,
  WorkbookPlan,
  WorkbookBatch,
  StaffImportLayout,
  StaffImportOptions,
  StaffImportReport,
  StaffImportType,
  UploadDomain,
  UploadFileLayout,
  UploadIngestionParams,
  ValueMappingRequest,
} from '@/types/staff-upload'

export async function API_ListImportFaculties(
  datasetId: number,
  workflow: string,
  query: string,
  offset: number
) {
  const response = await http.get<{ code: string; name: string; status: string }[]>(
    '/ingestion/imports/faculties',
    { params: { dataset_id: datasetId, workflow, q: query, offset } }
  )
  return response.data
}

export function buildIngestionUploadFormData(params: UploadIngestionParams): FormData {
  const form = new FormData()
  form.append('file', params.file)

  if (params.mode === 'existing') {
    form.append('dataset_id', String(params.datasetId))
  } else {
    form.append('dataset_name', params.datasetName.trim())
    const trimmedDescription = params.description?.trim()
    if (trimmedDescription) {
      form.append('description', trimmedDescription)
    }
    if (params.domain) {
      form.append('domain', params.domain)
    }
  }

  if (params.parserOptions && Object.keys(params.parserOptions).length > 0) {
    form.append('parser_options', JSON.stringify(params.parserOptions))
  }
  if (params.importOptions) {
    form.append('import_options', JSON.stringify(params.importOptions))
  }

  return form
}

export async function API_ListStaffImportTypes(): Promise<StaffImportType[]> {
  return (await http.get<StaffImportType[]>('/ingestion/import-types')).data
}

export async function API_DiscoverWorkbook(
  file: File,
  parserOptions: Record<string, unknown>,
  datasetId?: number
) {
  const form = new FormData()
  form.append('file', file)
  form.append('parser_options', JSON.stringify(parserOptions))
  if (datasetId) form.append('dataset_id', String(datasetId))
  return (await http.post<WorkbookDiscovery>('/ingestion/imports/workbook-plan', form)).data
}

function workbookPlanForm(
  file: File,
  parserOptions: Record<string, unknown>,
  selections: WorkbookSelection[]
) {
  const form = new FormData()
  form.append('file', file)
  form.append('parser_options', JSON.stringify(parserOptions))
  form.append('selections', JSON.stringify(selections))
  return form
}

export async function API_PrepareWorkbook(
  file: File,
  parserOptions: Record<string, unknown>,
  selections: WorkbookSelection[]
) {
  const form = workbookPlanForm(file, parserOptions, selections)
  return (await http.post<WorkbookPlan>('/ingestion/imports/workbook-plan', form)).data
}

export async function API_ConfirmWorkbook(
  file: File,
  parserOptions: Record<string, unknown>,
  selections: WorkbookSelection[],
  batchId: string,
  planDigest: string
) {
  const form = workbookPlanForm(file, parserOptions, selections)
  form.append('batch_id', batchId)
  form.append('plan_digest', planDigest)
  return (await http.post<WorkbookBatch>('/ingestion/imports/workbook-plan', form)).data
}

export async function API_GetWorkbookBatch(batchId: string) {
  return (
    await http.get<WorkbookBatch>(
      `/ingestion/imports/workbook-batches/${encodeURIComponent(batchId)}`
    )
  ).data
}

export async function API_ReadUploadFileLayout(
  file: File,
  domain: UploadDomain,
  parserOptions?: Record<string, unknown>,
  mapping?: { options: StaffImportOptions; datasetId: number }
): Promise<UploadFileLayout> {
  const form = new FormData()
  form.append('file', file)
  form.append('domain', domain)
  if (parserOptions) form.append('parser_options', JSON.stringify(parserOptions))
  if (mapping) {
    form.append('import_options', JSON.stringify(mapping.options))
    form.append('dataset_id', String(mapping.datasetId))
  }
  return (await http.post<UploadFileLayout>('/ingestion/imports/file-layout', form)).data
}

export async function API_AnalyzeStaffImport(
  domain: UploadDomain,
  columns: string[],
  options: StaffImportOptions,
  datasetId?: number,
  sourceType?: MappingSourceType,
  columnKinds?: Record<string, string>
): Promise<StaffImportLayout> {
  try {
    return (
      await http.post<StaffImportLayout>('/ingestion/imports/analyze', {
        domain,
        columns,
        options,
        dataset_id: datasetId,
        source_type: sourceType,
        column_kinds: columnKinds,
      })
    ).data
  } catch (error) {
    if (isAxiosError<{ error?: { details?: Omit<StaffImportLayout, 'status'> } }>(error)) {
      const details = error.response?.data?.error?.details
      if (
        error.response?.status === 422 &&
        details?.field_mapping &&
        Array.isArray(details.issues)
      ) {
        return { ...details, status: 'NEEDS_MAPPING' }
      }
    }
    throw error
  }
}

export async function API_SearchImportReference(
  datasetId: number,
  sourceType: MappingSourceType,
  workflow: string,
  field: string,
  query: string
): Promise<{ code: string; name?: string }[]> {
  const response = await http.get<{ code: string; name?: string }[]>(
    '/ingestion/imports/references',
    {
      params: { dataset_id: datasetId, source_type: sourceType, workflow, field, q: query },
    }
  )
  return response.data
}

export function importMappingPath(
  datasetId: number,
  sourceType: MappingSourceType,
  workflow: string
) {
  return `/ingestion/mapping/${datasetId}/${sourceType}/${encodeURIComponent(workflow)}`
}

export async function API_ConfirmImportProfile(
  datasetId: number,
  sourceType: MappingSourceType,
  columns: string[],
  options: StaffImportOptions,
  revision: number
): Promise<{ revision: number }> {
  return (
    await http.post<{ revision: number }>(
      `${importMappingPath(datasetId, sourceType, options.import_type)}/profiles`,
      { columns, options, revision }
    )
  ).data
}

export async function API_ListMappingRevisions(path: string, offset: number) {
  return (await http.get<MappingRevision[]>(path, { params: { offset } })).data
}

export async function API_UpdateMapping(
  path: string,
  settings: {
    aliases: Record<string, string>
    synonyms: Record<string, string>
    extensions: string[]
    revision: number
    reason: string
    value_aliases?: Record<string, Record<string, string>>
    remove_profile?: string
    edit_profile?: { key: string; fields: Record<string, string>; ignored: string[] }
  }
) {
  return (await http.put<{ revision: number }>(path, settings)).data
}

type AcademicWorkbookStep = { import_type: string; label: string; sheet: string; rows: number }
type AcademicCatalogEntry = { label: string; code: string; location: string }
type AcademicCatalogPlan = {
  to_create: AcademicCatalogEntry[]
  unchanged: AcademicCatalogEntry[]
  created: AcademicCatalogEntry[]
  conflicts: string[]
}
export interface AcademicWorkbookPlan {
  steps: AcademicWorkbookStep[]
  catalog: AcademicCatalogPlan
}
interface ConfirmedAcademicWorkbook extends Omit<AcademicWorkbookPlan, 'steps'> {
  steps: (AcademicWorkbookStep & { csv: string; dataset_id: number })[]
}

async function requestAcademicWorkbook<T>(path: string, form: FormData): Promise<T> {
  try {
    return (await http.post<T>(path, form)).data
  } catch (error) {
    if (
      isAxiosError<{
        error?: { code?: string; message?: string; details?: { issues?: string[] } }
      }>(error)
    ) {
      const detail = error.response?.data?.error
      if (detail?.code === 'ACADEMIC_WORKBOOK_CATALOG_CONFLICT' && detail.details?.issues?.length) {
        throw new AcademicCatalogConflict(detail.details.issues)
      }
      if (detail?.code === 'ACADEMIC_WORKBOOK_INVALID' && typeof detail.message === 'string') {
        throw new Error(detail.message)
      }
    }
    throw error
  }
}

export class AcademicCatalogConflict extends Error {
  constructor(readonly issues: string[]) {
    super('Danh mục đã thay đổi. Chưa ghi mục nào trong lượt này.')
  }
}

export function API_PreviewAcademicWorkbook(file: File): Promise<AcademicWorkbookPlan> {
  const form = new FormData()
  form.append('file', file)
  return requestAcademicWorkbook('/ingestion/imports/academic-workbook', form)
}

export function API_ConfirmAcademicWorkbook(
  file: File,
  destinations: Record<string, number>
): Promise<ConfirmedAcademicWorkbook> {
  const form = new FormData()
  form.append('file', file)
  form.append('destinations', JSON.stringify(destinations))
  return requestAcademicWorkbook('/ingestion/imports/academic-workbook/confirm', form)
}

export async function API_GetStaffImportReport(jobId: number): Promise<StaffImportReport> {
  return (await http.get<StaffImportReport>(`/ingestion/jobs/${jobId}/business-import`)).data
}

export async function API_DownloadAdmissionsUpdate(
  datasetId: number,
  workflow: 'results' | 'enrollment',
  offset: number,
  filters?: {
    search?: string
    status?: string
    enrollment_status?: string
    descending?: boolean
  }
): Promise<{ blob: Blob; nextOffset: number | null }> {
  const response = await http.get<Blob>('/admissions/registrations/export', {
    params: { ...filters, dataset_id: datasetId, workflow, offset },
    responseType: 'blob',
  })
  const next = Number(response.headers['x-next-offset'])
  return {
    blob: response.data,
    nextOffset: Number.isSafeInteger(next) && next > offset ? next : null,
  }
}

export async function API_UploadIngestion(params: UploadIngestionParams): Promise<IngestionJob> {
  const form = buildIngestionUploadFormData(params)
  const res = await http.post<IngestionJob>('/ingestion/uploads', form, {
    onUploadProgress: (event) => {
      if (!params.onUploadProgress || !event.total) return
      const percent = Math.min(100, Math.round((event.loaded * 100) / event.total))
      params.onUploadProgress(percent)
    },
  })
  return res.data
}

export async function API_UploadIngestionFile(
  file: File,
  datasetId: number,
  parserOptions?: Record<string, unknown>
): Promise<IngestionJob> {
  return API_UploadIngestion({
    mode: 'existing',
    file,
    datasetId,
    parserOptions,
  })
}

export async function API_UploadQualityIssueFile(
  issueId: string,
  file: File,
  parserOptions?: Record<string, unknown>,
  onUploadProgress?: (percent: number) => void
): Promise<IngestionJob> {
  const form = new FormData()
  form.append('file', file)
  if (parserOptions && Object.keys(parserOptions).length > 0) {
    form.append('parser_options', JSON.stringify(parserOptions))
  }

  const res = await http.post<IngestionJob>(
    `/data-quality-issues/${encodeURIComponent(issueId)}/uploads`,
    form,
    {
      onUploadProgress: (event) => {
        if (!onUploadProgress || !event.total) return
        const percent = Math.min(100, Math.round((event.loaded * 100) / event.total))
        onUploadProgress(percent)
      },
    }
  )
  return res.data
}

export async function API_ListValueMappingRequests(path: string) {
  return (await http.get<ValueMappingRequest[]>(`${path}/value-requests`)).data
}

export async function API_ProposeValueMapping(
  path: string,
  proposal: {
    field: string
    source_value: string
    target_value: string
    kind?: 'VALUE' | 'HEADER'
  }
) {
  return (await http.post<ValueMappingRequest>(`${path}/value-requests`, proposal)).data
}

export async function API_ReviewValueMapping(
  path: string,
  requestId: number,
  review: {
    decision: 'APPROVED' | 'REJECTED'
    reason: string
  }
) {
  return (await http.patch<ValueMappingRequest>(`${path}/value-requests/${requestId}`, review)).data
}

export async function API_ListPendingValueMappingScopes(offset: number) {
  return (
    await http.get<
      {
        dataset_id: number
        dataset_name: string
        source_type: MappingSourceType
        workflow: string
        pending_count: number
      }[]
    >('/ingestion/mapping/value-requests', { params: { offset } })
  ).data
}

export async function API_GetQualityReviewAvailability(datasetId: number, workflow: string) {
  const res = await http.get<{ eligible: boolean; isolatable_fields?: string[] }>(
    `/ingestion/imports/quality-review/${datasetId}`,
    { params: { workflow } }
  )
  return res.data
}
