import { http } from '@/api/http'
import type { components } from '@/api/schema'
import type { DataSourceCreatePayload, DataSourceItem } from '@/types/data-sources'

// Tạo mới nguồn dữ liệu
export async function API_CreateDataSource(
  payload: DataSourceCreatePayload
): Promise<DataSourceItem> {
  const res = await http.post<DataSourceItem>('/datasources/create', payload)
  return res.data
}

// Cập nhật hoặc bật/tắt nguồn dữ liệu
export async function API_UpdateDataSource(
  id: number,
  payload: Partial<DataSourceCreatePayload>
): Promise<DataSourceItem> {
  const res = await http.patch<DataSourceItem>(`/datasources/${id}`, payload)
  return res.data
}

export async function API_TestSourceConnection(
  configuration: Record<string, unknown>
): Promise<components['schemas']['DataSourceConnectionResult']> {
  return (
    await http.post<components['schemas']['DataSourceConnectionResult']>(
      '/datasources/test-connection',
      { source_type: 'POSTGRESQL', configuration }
    )
  ).data
}

export interface DataSourceOverviewItem {
  data_source_id: number
  source_name: string
  source_type: string
  connection_type: string | null
  location: string | null
  is_active: boolean
  ingestion_count: number
  created_at: string
  source_system_id: number
  system_name: string
  /** connection: kết nối tự động (CSDL/API); upload: tự tạo khi phòng ban nạp tệp. */
  kind: 'connection' | 'upload'
  dataset_id: number | null
  dataset_name: string | null
  dataset_code: string | null
  domain: string | null
  department_name: string | null
  /** Tối đa 5 lần chạy gần nhất, mới nhất trước. */
  recent_statuses: string[]
  last_run_at: string | null
  last_error: string | null
  /** Lần chạy gần nhất thất bại. */
  failing: boolean
}

export interface DataSourceOverview {
  items: DataSourceOverviewItem[]
  counts: Record<
    'systems' | 'total' | 'active' | 'inactive' | 'failing' | 'connection' | 'upload',
    number
  >
}

/** Mọi nguồn kèm bộ dữ liệu, phòng và 5 lần chạy gần nhất (chỉ Data Admin). */
export async function API_DataSourceOverview(): Promise<DataSourceOverview> {
  return (await http.get<DataSourceOverview>('/datasources/overview')).data
}

export interface FileAttempt {
  job_id: number
  filename: string
  uploader: string | null
  /** Giờ UTC không kèm múi giờ. */
  uploaded_at: string
  processing_status: string
  error_code: string | null
  error_message: string | null
}

export interface FileRow extends FileAttempt {
  dataset_id: number
  dataset_name: string
  domain: 'hr' | 'academic' | 'admissions'
  department_name: string | null
  rows: number | null
  valid_rows: number | null
  rows_to_fix: number | null
  /** Các lần thất bại ngay trước lần này vào cùng bộ, mới nhất trước. */
  earlier: FileAttempt[]
  /** Lần nạp mới nhất của bộ này vẫn thất bại. */
  unresolved: boolean
}

export interface FileOverview {
  items: FileRow[]
  counts: Record<'files' | 'failed' | 'needs_fix' | 'unresolved', number>
  days: number
}

/** Tệp phòng ban đã nạp trong `days` ngày gần nhất, 0 = tất cả (chỉ Data Admin). */
export async function API_DataFileOverview(days: number): Promise<FileOverview> {
  return (await http.get<FileOverview>('/datasources/files', { params: { days } })).data
}

export interface DistributionSeries {
  key: string
  label: string
}

export interface DistributionChart {
  key: string
  title: string
  unit: string
  layout: 'horizontal' | 'vertical'
  series: DistributionSeries[]
  rows: { label: string; values: Record<string, number> }[]
  total: number
  /** Số bản ghi rơi vào nhóm "Chưa ghi". */
  missing: number
  /** Dấu hiệu dữ liệu cần kiểm tra: thiếu giá trị, phủ không đủ, dồn vào một nhóm. */
  warnings: string[]
}

export interface BusinessDistribution {
  domain: string
  charts: DistributionChart[]
}

/** Biểu đồ phân bố dữ liệu nghiệp vụ của một lĩnh vực (chỉ Data Admin). */
export async function API_BusinessDistribution(domain: string): Promise<BusinessDistribution> {
  return (await http.get<BusinessDistribution>(`/datasources/business-charts/${domain}`)).data
}
