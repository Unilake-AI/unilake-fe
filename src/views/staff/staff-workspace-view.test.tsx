import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { StaffWorkspaceView } from './staff-workspace-view'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/api/http', () => ({ http: { get } }))
vi.mock('./staff-context-gate', () => ({
  StaffContextGate: ({ children }: { children: (context: unknown) => React.ReactNode }) =>
    children({ default_domain: 'academic', domains: [{ domain: 'academic', name: 'Đào tạo' }] }),
}))

describe('Staff Workspace business records', () => {
  it('uses the current domain, searches on the server and opens Program by code', async () => {
    get.mockImplementation((path: string) => {
      if (path.endsWith('/academic')) return { data: { programs: 1 } }
      if (path.endsWith('/QA-CT1')) {
        return {
          data: {
            item: { program_code: 'QA-CT1', program_name: 'Chương trình A' },
            relations: ['curricula'],
          },
        }
      }
      return {
        data: { items: [{ program_code: 'QA-CT1', program_name: 'Chương trình A' }], total: 1 },
      }
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <StaffWorkspaceView mode="business" />
      </QueryClientProvider>
    )
    expect(await screen.findByRole('navigation', { name: 'Nghiệp vụ' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nhân viên' })).toBeNull()
    fireEvent.click(screen.getAllByRole('button', { name: 'Chương trình đào tạo' })[0]!)
    await screen.findByText('Chương trình A')
    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm kiếm' }), {
      target: { value: 'QA-CT1' },
    })
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        '/staff/business/academic/programs',
        expect.objectContaining({
          params: expect.objectContaining({ search: 'QA-CT1', offset: 0 }),
        })
      )
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Xem' }))
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        '/staff/business/academic/programs/QA-CT1',
        expect.anything()
      )
    )
  })
})

describe('Staff file management', () => {
  const first = {
    job_id: 91,
    filename: 'one.xlsx',
    dataset: 'Học phần',
    uploader: 'duc',
    uploaded_at: '2026-12-05T12:33:37',
    rows: 13,
    status: 'SUCCESS',
    processing_status: 'COMPLETED',
    review_status: 'PUBLISHED',
    summary_status: 'SUCCEEDED',
    update_status: 'SYNCED',
    sheets: ['Học phần'],
    sheet_count: 1,
    valid_rows: 13,
    merged_rows: 0,
    rows_to_fix: 0,
    can_download: true,
  }
  const second = {
    ...first,
    job_id: 92,
    filename: 'two.xlsx',
    uploader: 'staff2',
    uploaded_at: '2026-12-06T13:01:00Z',
    rows: 0,
    processing_status: 'FAILED',
    review_status: 'FAILED',
    summary_status: null,
    update_status: null,
    sheets: ['Nhóm A', 'Nhóm B'],
    sheet_count: 2,
    valid_rows: null,
    merged_rows: null,
    rows_to_fix: null,
    can_download: false,
    processing_error: 'IMPORT_REFERENCE_MISSING',
  }

  function openPage() {
    get.mockClear()
    get.mockImplementation((path: string) => {
      if (path.endsWith('/91')) return { data: { file: first } }
      if (path.endsWith('/92')) {
        return { data: { file: { ...second, uploader: null, uploaded_at: null, rows: null } } }
      }
      return {
        data: {
          items: [
            first,
            second,
            { ...first, job_id: 93, filename: 'waiting.xlsx', processing_status: 'PROCESSING' },
            { ...first, job_id: 94, filename: 'fix.xlsx', processing_status: 'NEEDS_FIX' },
          ],
          total: 4,
        },
      }
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <StaffWorkspaceView mode="files" />
      </QueryClientProvider>
    )
  }

  it('opens consecutive drawers with each file’s own metadata, quality counts and permissions', async () => {
    openPage()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Xem' }))[0]!)
    const drawer = within(await screen.findByRole('dialog'))
    await drawer.findByText('19:33 05-12')
    expect(drawer.getByText('duc')).toBeInTheDocument()
    expect(drawer.getByText('1')).toBeInTheDocument()
    expect(drawer.getByText('Số dòng trùng được gộp')).toBeInTheDocument()
    expect(drawer.getByRole('button', { name: 'Tải tệp gốc' })).toBeInTheDocument()
    expect(drawer.getByRole('link', { name: 'Xem chi tiết xử lý' })).toHaveAttribute(
      'href',
      '/staff/ingestion?jobId=91'
    )
    fireEvent.click(drawer.getByRole('button', { name: 'Đóng' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Xem' })[1]!)
    const next = within(await screen.findByRole('dialog'))
    await next.findByText('Nhóm A, Nhóm B')
    expect(next.getByText('staff2')).toBeInTheDocument()
    expect(next.getByText('20:01 06-12')).toBeInTheDocument()
    expect(next.getByText('0')).toBeInTheDocument()
    expect(next.getByText('Mã tham chiếu chưa có trong danh mục')).toBeInTheDocument()
    expect(next.queryByText('duc')).not.toBeInTheDocument()
    expect(next.queryByText('Số dòng hợp lệ')).not.toBeInTheDocument()
    expect(next.queryByRole('button', { name: 'Tải tệp gốc' })).not.toBeInTheDocument()
  })

  it('uses processing outcomes for the list and sends the selected status to the API', async () => {
    openPage()
    await screen.findByText('one.xlsx')
    expect(screen.getByRole('columnheader', { name: 'Số dòng dữ liệu nguồn' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Hợp đồng nhập liệu' })).toBeNull()
    expect(screen.getByRole('cell', { name: 'Đang xử lý' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Có dữ liệu cần sửa' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Thất bại' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Đã cập nhật vào hệ thống' })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Trạng thái xử lý' }), {
      target: { value: 'NEEDS_FIX' },
    })
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        '/staff/files/academic',
        expect.objectContaining({
          params: expect.objectContaining({ processing_status: 'NEEDS_FIX' }),
        })
      )
    )
  })
})
