import { http } from '@/api/http'
import type { components } from '@/api/schema'
import { API_GetDataset, API_ListDatasets } from '@/api/shared/datasets'
import type { DatasetCreatePayload, DatasetItem, SourceSystemRead } from '@/types/datasets'

export { API_GetDataset, API_ListDatasets }

export async function API_ListSourceSystems(): Promise<SourceSystemRead[]> {
  const res = await http.get<SourceSystemRead[]>('/source-systems')
  return res.data
}

export async function API_CreateDataset(payload: DatasetCreatePayload): Promise<DatasetItem> {
  const res = await http.post<DatasetItem>('/datasets', payload)
  return res.data
}

export async function API_CreateSourceSystem(
  payload: components['schemas']['SourceSystemCreate']
): Promise<SourceSystemRead> {
  return (await http.post<SourceSystemRead>('/source-systems', payload)).data
}

export interface OwnerDepartment {
  department_id: number
  department_code: string
  department_name: string
}

export async function API_OwnerDepartments(): Promise<OwnerDepartment[]> {
  return (await http.get<OwnerDepartment[]>('/dataset-owner-departments')).data
}

export async function API_ListDatasetOwnerDepartments(): Promise<OwnerDepartment[]> {
  return API_OwnerDepartments()
}

export async function API_SetDatasetOwner(
  id: number,
  owner: number,
  expected: number | null
): Promise<DatasetItem> {
  return (
    await http.patch<DatasetItem>(`/datasets/${id}/ownership`, {
      owner_department_id: owner,
      expected_owner_department_id: expected,
    })
  ).data
}

export const API_GetDatasetStats = async () =>
  (await http.get<{ active: number }>('/datasets/stats')).data

export async function API_UpdateDataset(
  id: number,
  payload: {
    dataset_name: string
    description: string | null
    expected_dataset_name: string
    expected_description: string | null
    upload_import_types?: string[] | null
    expected_upload_import_types?: string[] | null
  }
) {
  return (await http.patch<DatasetItem>(`/datasets/${id}`, payload)).data
}

export type DatasetHealthState = 'issues' | 'stale' | 'never' | 'ok' | 'inactive'

export interface DatasetHealthItem {
  dataset_id: number
  dataset_code: string
  dataset_name: string
  domain: string
  status: string
  description: string | null
  created_at: string
  department_name: string | null
  last_success_at: string | null
  last_job_status: string | null
  last_job_at: string | null
  last_job_error: string | null
  /** Số dòng của lần kiểm tra gần nhất. */
  records: number | null
  valid_rate: number | null
  open_issues: number
  stale_after_days: number
  days_since_success: number | null
  /** Bộ cần chú ý đứng trước: issues, stale, never, ok, inactive. */
  health: DatasetHealthState
}

export interface DatasetHealthResponse {
  items: DatasetHealthItem[]
  counts: Record<'total' | DatasetHealthState, number>
}

/** Tình trạng mọi bộ dữ liệu (chỉ Data Admin). */
export async function API_DatasetHealth() {
  return (await http.get<DatasetHealthResponse>('/datasets/health')).data
}
