import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { API_DataSourceOverview, API_UpdateDataSource } from '@/api/admindata/data-sources'
import type { DataSourceOverviewItem } from '@/api/admindata/data-sources'
import { API_CreateSourceSystem } from '@/api/admindata/datasets'

import { SourcesView, ago } from './sources-view'

vi.mock('@/api/admindata/data-sources', () => ({
  API_DataSourceOverview: vi.fn(),
  API_UpdateDataSource: vi.fn(),
}))
vi.mock('@/api/admindata/datasets', () => ({ API_CreateSourceSystem: vi.fn() }))

const overview = vi.mocked(API_DataSourceOverview)
const updateSource = vi.mocked(API_UpdateDataSource)

function source(over: Partial<DataSourceOverviewItem>): DataSourceOverviewItem {
  return {
    data_source_id: 1,
    source_name: 'UPLOAD_21_EXCEL',
    source_type: 'EXCEL',
    connection_type: 'UPLOAD',
    location: null,
    is_active: true,
    ingestion_count: 3,
    created_at: '2026-11-01T00:00:00Z',
    source_system_id: 1,
    system_name: 'Tệp tải lên - Đào tạo',
    kind: 'upload',
    dataset_id: 21,
    dataset_name: 'Học phần',
    dataset_code: 'PDT_COURSE',
    domain: 'academic',
    department_name: 'Phòng Đào tạo',
    recent_statuses: ['SUCCESS', 'SUCCESS', 'FAILED'],
    last_run_at: '2026-12-06T03:00:00Z',
    last_error: null,
    failing: false,
    ...over,
  }
}

const items = [
  source({
    data_source_id: 2,
    source_name: 'UPLOAD_42_EXCEL',
    dataset_name: 'Hồ sơ xét tuyển',
    department_name: 'Phòng Tuyển sinh',
    domain: 'admissions',
    recent_statuses: ['FAILED', 'SUCCESS'],
    failing: true,
    last_error: 'Thiếu cột CCCD',
  }),
  source({}),
]

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <SourcesView />
    </QueryClientProvider>
  )
}

describe('SourcesView', () => {
  beforeEach(() => {
    vi.mocked(API_CreateSourceSystem).mockReset()
    updateSource.mockReset()
    overview.mockReset()
    overview.mockResolvedValue({
      items,
      counts: {
        systems: 2,
        total: 2,
        active: 2,
        inactive: 0,
        failing: 1,
        connection: 0,
        upload: 2,
      },
    })
  })

  it('chia hai nhóm, gọi nguồn theo bộ dữ liệu và báo số lần lỗi gần đây', async () => {
    renderView()

    expect(await screen.findByText('Hồ sơ xét tuyển')).toBeInTheDocument()
    expect(screen.getByText('Chưa có kết nối tự động nào')).toBeInTheDocument()
    expect(screen.getByText('Tệp tải lên (2)')).toBeInTheDocument()
    // Nhãn trong bảng, ngoài ô chọn tình trạng.
    expect(screen.getAllByText('Lỗi lần gần nhất')).toHaveLength(2)
    expect(screen.getByText('1/3 lần gần nhất lỗi')).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: '5 lần gần nhất' })).not.toBeInTheDocument()
  })

  it('lọc theo thẻ lỗi và theo phòng', async () => {
    const user = userEvent.setup()
    renderView()
    await screen.findByText('Học phần')

    await user.click(screen.getByRole('button', { name: /nguồn lỗi lần gần nhất/ }))
    expect(screen.queryByText('Học phần')).not.toBeInTheDocument()
    expect(screen.getByText('Hồ sơ xét tuyển')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Xóa lọc' }))
    await user.selectOptions(screen.getByLabelText('Phòng sở hữu'), 'Phòng Đào tạo')
    expect(screen.getByText('Học phần')).toBeInTheDocument()
    expect(screen.queryByText('Hồ sơ xét tuyển')).not.toBeInTheDocument()
  })

  it('bấm tên mở chi tiết kèm lỗi lần gần nhất', async () => {
    const user = userEvent.setup()
    renderView()
    await user.click(await screen.findByRole('button', { name: 'Hồ sơ xét tuyển' }))
    expect(screen.getByText('Thiếu cột CCCD')).toBeInTheDocument()
  })

  it('tắt nguồn tệp tải lên phải xác nhận, nói rõ phòng ban không nạp được nữa', async () => {
    const user = userEvent.setup()
    updateSource.mockResolvedValue({ source_name: 'UPLOAD_21_EXCEL', is_active: false } as never)
    renderView()

    await user.click(await screen.findByRole('button', { name: 'Tắt nguồn Học phần' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Phòng Đào tạo sẽ không nạp được tệp/)).toBeInTheDocument()
    expect(updateSource).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Tắt nguồn' }))
    await waitFor(() => expect(updateSource).toHaveBeenCalledWith(1, { is_active: false }))
  })

  it('đăng ký hệ thống nguồn', async () => {
    const create = vi.mocked(API_CreateSourceSystem)
    create.mockResolvedValue({
      source_system_id: 19,
      source_name: 'Cổng đào tạo',
      source_code: 'SIS',
      source_type: 'DATABASE',
      is_active: true,
      created_at: '2026-11-18T10:00:00Z',
    })
    const user = userEvent.setup()
    renderView()
    await user.click(screen.getByRole('button', { name: 'Đăng ký hệ thống nguồn' }))
    await user.type(screen.getByLabelText('Mã hệ thống'), 'SIS')
    await user.type(screen.getByLabelText('Tên hệ thống'), 'Cổng đào tạo')
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }))
    await waitFor(() =>
      expect(create.mock.calls[0]?.[0]).toEqual({
        source_code: 'SIS',
        source_name: 'Cổng đào tạo',
        source_type: 'DATABASE',
        description: undefined,
      })
    )
  })

  it('hiện lỗi và nút thử lại khi API lỗi', async () => {
    overview.mockRejectedValue(new Error('network'))
    renderView()
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })

  it('ghi thời gian theo ngày', () => {
    const now = new Date(2026, 11, 12, 9)
    expect(ago(null, now)).toBe('Chưa chạy lần nào')
    expect(ago(new Date(2026, 11, 12, 1).toISOString(), now)).toBe('Hôm nay')
    expect(ago(new Date(2026, 11, 11, 23).toISOString(), now)).toBe('Hôm qua')
    expect(ago(new Date(2026, 11, 6, 8).toISOString(), now)).toBe('6 ngày trước')
  })
})
