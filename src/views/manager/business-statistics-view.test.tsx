import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BusinessStatisticsView } from './business-statistics-view'

const { get, catalog, downloadReport } = vi.hoisted(() => ({
  get: vi.fn(),
  catalog: vi.fn(),
  downloadReport: vi.fn(),
}))
vi.mock('@/api/http', () => ({ http: { get } }))
vi.mock('@/api/manager/catalog', () => ({ API_ManagerCatalog: catalog }))
vi.mock('./report-csv', () => ({ downloadReport }))

afterEach(() => vi.clearAllMocks())

describe('Báo cáo nghiệp vụ của Manager', () => {
  it('giữ bộ lọc khi xuất báo cáo và hiển thị giá trị 0 từ API', async () => {
    catalog.mockResolvedValue({ items: [{ dataset_id: 5, dataset_name: 'Hồ sơ tuyển sinh' }] })
    get.mockResolvedValue({ data: { items: [{ name: 'CONFIRMED', count: 0 }], total: 1 } })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BusinessStatisticsView domain="admissions" userId={17} />
      </QueryClientProvider>
    )

    await screen.findByRole('option', { name: 'Hồ sơ tuyển sinh' })
    fireEvent.change(screen.getByLabelText('Bộ dữ liệu'), { target: { value: '5' } })
    fireEvent.change(screen.getByLabelText('Nội dung báo cáo'), { target: { value: 'enrollment' } })
    fireEvent.change(screen.getByLabelText('Cập nhật từ ngày'), { target: { value: '2026-12-01' } })
    expect(await screen.findByRole('cell', { name: '0' })).toBeInTheDocument()
    const params = { dataset_id: 5, updated_from: '2026-12-01', offset: 0 }
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/manager/business-statistics/admissions/enrollment', {
        params: expect.objectContaining({ ...params, limit: 20 }),
      })
    )
  })
})
