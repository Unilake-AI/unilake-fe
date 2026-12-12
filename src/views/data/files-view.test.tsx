import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { API_DataFileOverview } from '@/api/admindata/data-sources'
import type { FileRow } from '@/api/admindata/data-sources'

import { FilesView, failureReason } from './files-view'

vi.mock('@/api/admindata/data-sources', () => ({ API_DataFileOverview: vi.fn() }))

const overview = vi.mocked(API_DataFileOverview)

function file(over: Partial<FileRow>): FileRow {
  return {
    job_id: 1,
    filename: '01_Khoa.xlsx',
    uploader: 'duc',
    uploaded_at: '2026-12-08T08:31:00',
    processing_status: 'COMPLETED',
    error_code: null,
    error_message: null,
    dataset_id: 1,
    dataset_name: 'Khoa',
    domain: 'academic',
    department_name: 'Phòng Đào tạo',
    rows: 2,
    valid_rows: 2,
    rows_to_fix: 0,
    earlier: [],
    unresolved: false,
    ...over,
  }
}

const items = [
  file({
    job_id: 9,
    filename: '02_Nganh_moi.xlsx',
    dataset_name: 'Ngành đào tạo',
    uploaded_at: '2026-12-08T09:50:00',
    valid_rows: 3,
    earlier: [
      {
        job_id: 8,
        filename: '02_Nganh_moi.xlsx',
        uploader: 'duc',
        uploaded_at: '2026-12-08T09:45:00',
        processing_status: 'FAILED',
        error_code: 'IMPORT_REQUIRED_FIELD',
        error_message: null,
      },
      {
        job_id: 7,
        filename: '02_Nganh.xlsx',
        uploader: 'duc',
        uploaded_at: '2026-12-08T09:33:00',
        processing_status: 'FAILED',
        error_code: 'IMPORT_REFERENCE_MISSING',
        error_message: null,
      },
    ],
  }),
  file({
    job_id: 5,
    filename: '03_Giang_vien.xlsx',
    dataset_name: 'Hồ sơ giảng viên',
    department_name: 'Phòng Nhân sự',
    domain: 'hr',
    processing_status: 'FAILED',
    error_code: 'AUTO_PIPELINE_PROCESSING_FAILED',
    unresolved: true,
  }),
  file({}),
]

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <FilesView />
    </QueryClientProvider>
  )
}

describe('FilesView', () => {
  beforeEach(() => {
    overview.mockReset()
    overview.mockResolvedValue({
      items,
      days: 7,
      counts: { files: 5, failed: 3, needs_fix: 0, unresolved: 1 },
    })
  })

  it('gộp lần thất bại trước, hiện lý do và kết quả', async () => {
    const user = userEvent.setup()
    renderView()

    const summary = await screen.findByRole('button', {
      name: /2 lần trước thất bại \(16:33 08-12 – 16:45 08-12\), đã thành công ở lần này/,
    })
    expect(screen.getAllByText('3 dòng, 0 cần sửa')).toHaveLength(1)
    expect(screen.getByText(/Bước xử lý tự động gặp lỗi hệ thống/)).toBeInTheDocument()
    expect(screen.getByText('Chưa nạp lại', { selector: 'span span' })).toBeInTheDocument()
    expect(overview).toHaveBeenCalledWith(7)

    expect(screen.queryByText('02_Nganh.xlsx')).not.toBeInTheDocument()
    await user.click(summary)
    expect(screen.getByText('02_Nganh.xlsx')).toBeInTheDocument()
    expect(screen.getByText('Mã tham chiếu chưa có trong danh mục')).toBeInTheDocument()
  })

  it('lọc bằng thẻ chưa nạp lại, theo phòng và đổi khoảng thời gian', async () => {
    const user = userEvent.setup()
    renderView()
    await screen.findByText('01_Khoa.xlsx')

    await user.click(screen.getByRole('button', { name: /bộ chưa nạp lại/ }))
    expect(screen.queryByText('01_Khoa.xlsx')).not.toBeInTheDocument()
    expect(screen.getByText('03_Giang_vien.xlsx')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Xóa lọc' }))
    await user.selectOptions(screen.getByLabelText('Phòng sở hữu'), 'Phòng Đào tạo')
    expect(screen.queryByText('03_Giang_vien.xlsx')).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Khoảng thời gian'), '30')
    await waitFor(() => expect(overview).toHaveBeenCalledWith(30))
  })

  it('dịch mã lỗi sang tiếng Việt', () => {
    const base = {
      job_id: 1,
      filename: 'a',
      uploader: null,
      uploaded_at: '',
      processing_status: 'FAILED',
    }
    expect(
      failureReason({ ...base, error_code: 'IMPORT_REQUIRED_FIELD', error_message: null })
    ).toBe('Thiếu giá trị bắt buộc')
    expect(
      failureReason({ ...base, error_code: null, error_message: 'INGESTION_VALIDATING_FAILED' })
    ).toBe('Tệp không qua được bước kiểm tra khi tiếp nhận.')
  })
})
