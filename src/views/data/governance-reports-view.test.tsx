import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { GovernanceReportsView } from './governance-reports-view'

const adapter = http.defaults.adapter

afterEach(() => {
  http.defaults.adapter = adapter
  vi.restoreAllMocks()
})

it('giữ cùng lĩnh vực khi xem biểu đồ và xuất Excel, phân biệt giá trị 0 với chưa có số liệu', async () => {
  const sources: unknown[] = []
  const report = { code: 'dataset-quality', title: 'Chất lượng theo bộ dữ liệu', chart: true }
  http.defaults.adapter = (config) => {
    let data: unknown = []
    if (config.url === '/governance/reports') data = [report]
    if (config.url === '/governance/reports/dataset-quality') {
      sources.push(config.params)
      data = config.params.format
        ? new Blob()
        : {
            report,
            created_at: '2026-12-07T12:00:00+07:00',
            columns: ['Bộ dữ liệu', 'Dòng đã kiểm tra', 'Dòng hợp lệ'],
            rows: [['Học phần', 0, null]],
            chart_rows: [['Học phần', 0, null]],
            status: 'READY',
            total: 1,
          }
    }
    return Promise.resolve({ data, config, headers: {}, status: 200, statusText: 'OK' })
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  const createObjectURL = vi
    .spyOn(URL, 'createObjectURL')
    .mockReturnValue('blob:qa-governance-report')
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  try {
    render(
      <QueryClientProvider client={client}>
        <GovernanceReportsView />
      </QueryClientProvider>
    )
    await user.selectOptions(await screen.findByLabelText('Lĩnh vực'), 'academic')
    await user.click(screen.getByRole('button', { name: 'Xem trước báo cáo' }))
    expect(await screen.findByRole('cell', { name: 'Học phần' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '0' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Chưa có số liệu' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tải Excel' }))
    await waitFor(() => expect(createObjectURL).toHaveBeenCalled())
    expect(sources).toEqual([
      expect.objectContaining({ domain: 'academic', offset: 0 }),
      expect.objectContaining({ domain: 'academic', format: 'xlsx' }),
    ])
  } finally {
    client.clear()
  }
})
