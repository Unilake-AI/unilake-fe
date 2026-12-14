import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { ManagerReportCenter } from './report-center-view'

import type * as ReportParts from './report-parts'

const { get, catalog } = vi.hoisted(() => ({ get: vi.fn(), catalog: vi.fn() }))
vi.mock('@/api/http', () => ({ http: { get } }))
vi.mock('@/api/manager/catalog', () => ({ API_ManagerCatalog: catalog }))
vi.mock('./report-parts', async (importOriginal) => ({
  ...(await importOriginal<typeof ReportParts>()),
  ManagerGate: ({ children }: { children: (context: unknown) => React.ReactNode }) =>
    children({ user_id: 4, default_domain: 'hr', domains: [{ domain: 'hr', name: 'Nhân sự' }] }),
}))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('bắt buộc xem trước, giữ bộ lọc khi xuất và hiển thị số 0 thực tế', async () => {
  catalog.mockResolvedValue({ items: [{ dataset_id: 8, dataset_name: 'Nhân sự' }], total: 1 })
  get.mockImplementation((endpoint: string, options?: { responseType?: string }) => {
    if (endpoint.endsWith('/hr'))
      return {
        data: {
          reports: [
            {
              code: 'quality',
              title: 'Chất lượng dữ liệu',
              category: 'Giám sát và chất lượng',
              formats: ['pdf', 'xlsx'],
              date_label: 'Ngày nạp',
            },
          ],
        },
      }
    if (options?.responseType === 'blob') return { data: new Blob() }
    return {
      data: {
        department: 'Nhân sự',
        offset: 0,
        total: 1,
        created_at: '2026-12-07T10:00:00+07:00',
        rows: [['Nhân sự', 0]],
        columns: ['Bộ dữ liệu', 'Dòng cần sửa'],
        filters: {},
      },
    }
  })
  const DownloadURL = class extends URL {
    static override createObjectURL = vi.fn(() => 'blob:test-report')
    static override revokeObjectURL = vi.fn()
  }
  vi.stubGlobal('URL', DownloadURL)
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ManagerReportCenter />
    </QueryClientProvider>
  )
  fireEvent.change(await screen.findByLabelText('Danh sách'), { target: { value: 'quality' } })
  await screen.findByRole('option', { name: 'Nhân sự' })
  fireEvent.change(screen.getByLabelText('Đợt nhập dữ liệu'), { target: { value: '8' } })
  fireEvent.change(screen.getByLabelText('Ngày nạp · Từ ngày'), { target: { value: '2026-11-01' } })
  expect(screen.getByRole('button', { name: 'Tải Excel' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Xem trước báo cáo' }))
  expect(await screen.findByRole('cell', { name: '0' })).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Định dạng xuất'), { target: { value: 'xlsx' } })
  fireEvent.click(screen.getByRole('button', { name: 'Tải Excel' }))
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith('/manager/reports/hr/quality', {
      params: expect.objectContaining({ format: 'xlsx', start: '2026-11-01', dataset_id: '8' }),
      responseType: 'blob',
    })
  )
  fireEvent.change(screen.getByLabelText('Ngày nạp · Từ ngày'), { target: { value: '2026-12-01' } })
  expect(screen.getByRole('button', { name: 'Tải Excel' })).toBeDisabled()
})

it('Xuất danh sách chỉ gồm danh sách chi tiết và giải thích khi đợt nhập không có dòng nào', async () => {
  catalog.mockResolvedValue({ items: [{ dataset_id: 8, dataset_name: 'Khoa' }], total: 1 })
  get.mockImplementation((endpoint: string) => {
    if (endpoint.endsWith('/hr'))
      return {
        data: {
          reports: [
            {
              code: 'overview',
              title: 'Tổng quan',
              category: 'Nghiệp vụ',
              formats: ['pdf', 'xlsx'],
              date_label: 'Ngày',
              supports_search: false,
              chart: false,
            },
            {
              code: 'by-group',
              title: 'Theo nhóm',
              category: 'Nghiệp vụ',
              formats: ['pdf', 'xlsx'],
              date_label: 'Ngày',
              supports_search: true,
              chart: true,
            },
            {
              code: 'employees',
              title: 'Danh sách nhân viên',
              category: 'Nghiệp vụ',
              formats: ['pdf', 'xlsx'],
              date_label: 'Ngày',
              supports_search: true,
              chart: false,
            },
          ],
        },
      }
    return {
      data: {
        department: 'Nhân sự',
        offset: 0,
        total: 0,
        created_at: '2026-12-07T10:00:00+07:00',
        rows: [],
        columns: ['Họ và tên'],
        filters: {},
      },
    }
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ManagerReportCenter />
    </QueryClientProvider>
  )
  const list = await screen.findByLabelText('Danh sách')
  expect([...list.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
    'Chọn danh sách',
    'Danh sách nhân viên',
  ])
  expect(screen.getByLabelText('Định dạng xuất')).toHaveValue('xlsx')
  fireEvent.change(list, { target: { value: 'employees' } })
  await waitFor(() => expect(screen.getByRole('option', { name: 'Khoa' })).toBeInTheDocument())
  fireEvent.change(screen.getByLabelText('Đợt nhập dữ liệu'), { target: { value: '8' } })
  fireEvent.click(screen.getByRole('button', { name: 'Xem trước báo cáo' }))
  expect(await screen.findByText(/Đợt nhập "Khoa" không có dòng nào/)).toBeInTheDocument()
})
