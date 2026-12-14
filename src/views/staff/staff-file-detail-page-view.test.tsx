import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { StaffFileDetailPageView } from './staff-file-detail-page-view'

import type { InternalAxiosRequestConfig } from 'axios'

let tabParam: string | null = 'errors'
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(tabParam ? { tab: tabParam } : {}),
  usePathname: () => '/staff/files/94',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ isLoading: false, user: { id: '4', fullName: 'Đức' } }),
}))

const CONTEXT = {
  user_id: 4,
  username: 'duc',
  roles: ['ACADEMIC_STAFF'],
  domains: [{ domain: 'academic', name: 'Đào tạo' }],
  default_domain: 'academic',
  departments: [],
  can_upload: true,
  can_resolve_issues: true,
  can_manage_silver: false,
  needs_department_assignment: false,
  accepted_extensions: ['.xlsx'],
  max_file_bytes: 52428800,
  max_records: 1000000,
  note: '',
}

const FILE = {
  job_id: 94,
  filename: '11_Dang_ky.xlsx',
  dataset: 'Đăng ký học phần',
  uploader: 'duc',
  uploaded_at: '2026-12-08T03:11:14Z',
  rows: 300,
  source_type: 'EXCEL',
  size_bytes: 1000,
  sheets: [],
  sheet_count: 1,
  status: 'SUCCESS',
  processing_status: 'FAILED',
  review_status: 'FAILED',
  summary_status: null,
  update_status: null,
  valid_rows: null,
  merged_rows: null,
  rows_to_fix: null,
  processing_error: null,
  can_download: true,
}

const JOB = {
  ingestion_job_id: 94,
  dataset_id: 20,
  status: 'SUCCESS',
  import_type: 'academic_enrollment',
  rows_read: 300,
  rows_written: 300,
  rows_rejected: 0,
  created_at: '2026-12-08T03:11:14Z',
}

const REPORT = {
  ingestion_job_id: 94,
  bronze_status: 'SUCCESS',
  silver_status: 'FAILED',
  silver_error: 'AUTO_PIPELINE_PROCESSING_FAILED',
  gold_status: null,
  database_status: null,
  error_report: null,
  failure_explanation: {
    stage: 'profile',
    stage_label: 'dựng cấu hình đọc tệp',
    reason: 'Hệ thống gặp lỗi chưa xác định.',
    action: 'Các lần nạp sau đó đã chạy bình thường, nạp lại tệp này là được.',
    system_fault: true,
    similar_failures: 4,
    recovered: true,
  },
  bronze_only: false,
  database_committed: false,
}

const BOARD = {
  domain: 'academic',
  conclusion: [],
  open_failures: [],
  issues: [],
  issues_assigned: 0,
  issues_waiting: 0,
  gaps: [],
  checks_total: 0,
  stale_datasets: 0,
  datasets: [
    {
      dataset_id: 20,
      dataset_name: 'Đăng ký học phần',
      last_success_at: null,
      last_success_file: null,
      last_success_by: null,
      last_success_rows: null,
      latest_attempt_at: null,
      latest_status: 'FAILED',
      has_open_failure: true,
      stale_after_days: 30,
      days_since_success: null,
      is_stale: false,
    },
  ],
}

const respond = (config: InternalAxiosRequestConfig, data: unknown) =>
  Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })

const original = http.defaults.adapter
afterEach(() => {
  http.defaults.adapter = original
  tabParam = 'errors'
  errors = NO_ERRORS
})

const NO_ERRORS = {
  failure: null,
  total_rows: 0,
  groups: [],
  rows: [],
  rows_truncated: false,
  groups_partial: false,
}
let errors: unknown = NO_ERRORS

function renderPage() {
  http.defaults.adapter = (config) => {
    const url = config.url ?? ''
    if (url === '/staff/context') return respond(config, CONTEXT)
    if (url === '/staff/files/academic/94') return respond(config, { file: FILE })
    if (url === '/ingestion/jobs/94') return respond(config, JOB)
    if (url === '/ingestion/jobs/94/business-import') return respond(config, REPORT)
    if (url === '/staff/workboard/academic') return respond(config, BOARD)
    if (url === '/staff/files/academic/94/errors') return respond(config, errors)
    return Promise.reject(new Error(`Unexpected ${url}`))
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <StaffFileDetailPageView jobId="94" />
    </QueryClientProvider>
  )
  return client
}

it('tệp lỗi hệ thống: mở thẳng phần lỗi, nói rõ không cần sửa tệp, không còn nút nạp lại', async () => {
  const client = renderPage()
  expect(await screen.findByText(/Tệp không có lỗi dữ liệu/)).toBeVisible()
  expect(screen.getByText(/ở bước Kiểm tra dữ liệu nên 300 dòng chưa được lưu/)).toBeVisible()
  const why = screen.getByTestId('failure-explanation')
  expect(why).toHaveTextContent('Bước Kiểm tra dữ liệu, lúc dựng cấu hình đọc tệp')
  expect(why).toHaveTextContent('4 lần nạp khác trong 7 ngày gặp cùng lỗi')
  expect(why).toHaveTextContent('nạp lại tệp này là được')
  expect(screen.queryByRole('link', { name: /Nạp lại/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Tải tệp gốc để sửa/ })).toBeVisible()
  expect(await screen.findByTestId('file-impact')).toHaveTextContent(
    'chưa có lần nạp thành công nào'
  )
  expect(screen.queryByText(/API xem trước/)).not.toBeInTheDocument()
  client.clear()
})

it('tệp thất bại mở phần lỗi kể cả khi không có ?tab=errors', async () => {
  tabParam = null
  const client = renderPage()
  expect(await screen.findByText(/Tệp không có lỗi dữ liệu/)).toBeVisible()
  client.clear()
})

it('dòng bị giữ lại: hiện lỗi theo cột, từng dòng và đề xuất sửa', async () => {
  const problem = {
    code: 'REQUIRED_VALUE_MISSING',
    column: 'Mã học phần',
    label: 'Thiếu giá trị bắt buộc',
    reason: 'Ô ở cột “Mã học phần” đang để trống nhưng đây là thông tin bắt buộc.',
    suggestion: 'Điền giá trị cho cột “Mã học phần” ở các dòng được liệt kê.',
  }
  errors = {
    ...NO_ERRORS,
    total_rows: 2,
    groups: [{ ...problem, count: 2, sample_rows: [4, 9] }],
    rows: [
      { row: 4, sheet: 'DangKy', locator: 'sheet:DangKy:row:4', problems: [problem] },
      { row: 9, sheet: 'DangKy', locator: 'sheet:DangKy:row:9', problems: [problem] },
    ],
  }
  const client = renderPage()
  const details = await screen.findByTestId('file-error-details')
  const groups = within(details).getByRole('list', { name: 'Lỗi theo loại' })
  expect(groups).toHaveTextContent('Thiếu giá trị bắt buộc')
  expect(groups).toHaveTextContent('Cột Mã học phần')
  expect(groups).toHaveTextContent('Đề xuất sửa: Điền giá trị cho cột “Mã học phần”')
  expect(groups).toHaveTextContent('Dòng trong tệp: 4, 9')
  const table = within(details).getByRole('region', { name: 'Bảng dòng lỗi' })
  expect(within(table).getByText('Dòng 4')).toBeInTheDocument()
  expect(within(table).getAllByText('Trang DangKy')).toHaveLength(2)
  expect(within(details).getByRole('link', { name: 'Mở yêu cầu sửa dữ liệu' })).toHaveAttribute(
    'href',
    '/staff/quality-issues'
  )
  client.clear()
})
