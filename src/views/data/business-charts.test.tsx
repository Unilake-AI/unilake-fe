import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { API_BusinessDistribution } from '@/api/admindata/data-sources'
import type { DistributionChart } from '@/api/admindata/data-sources'

import {
  BusinessCharts,
  describe as describeChart,
  flatten,
  ordered,
  seriesColor,
} from './business-charts'

vi.mock('@/api/admindata/data-sources', () => ({ API_BusinessDistribution: vi.fn() }))

const byYear: DistributionChart = {
  key: 'applications-by-year',
  title: 'Hồ sơ xét tuyển theo năm',
  unit: 'hồ sơ',
  layout: 'vertical',
  series: [
    { key: 'ACCEPTED', label: 'Trúng tuyển' },
    { key: 'REJECTED', label: 'Không trúng tuyển' },
  ],
  rows: [
    { label: '2024-2025', values: { ACCEPTED: 88, REJECTED: 52 } },
    { label: '2025-2026', values: { ACCEPTED: 113 } },
  ],
  total: 253,
  missing: 0,
  warnings: [],
}

describe('BusinessCharts', () => {
  it('làm phẳng dòng, điền 0 cho nhóm thiếu và tính tổng', () => {
    expect(flatten(byYear)[1]).toEqual({
      label: '2025-2026',
      ACCEPTED: 113,
      REJECTED: 0,
      total: 113,
    })
    expect(seriesColor('ACCEPTED', 3)).toBe('#1e7858')
    expect(seriesColor('Registered', 0)).toBe('#334f72')
  })

  it('mô tả bằng chữ cho trình đọc màn hình', () => {
    expect(describeChart(byYear)).toBe(
      '2024-2025: 140 hồ sơ (Trúng tuyển 88, Không trúng tuyển 52). 2025-2026: 113 hồ sơ (Trúng tuyển 113)'
    )
  })

  it('hiện tiêu đề, tổng và báo khi biểu đồ không có dữ liệu', async () => {
    vi.mocked(API_BusinessDistribution).mockResolvedValue({
      domain: 'admissions',
      charts: [
        byYear,
        { ...byYear, key: 'empty', title: 'Thí sinh theo tỉnh, thành', rows: [], total: 0 },
      ],
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BusinessCharts domain="admissions" />
      </QueryClientProvider>
    )
    expect(await screen.findByText('Hồ sơ xét tuyển theo năm')).toBeInTheDocument()
    expect(screen.getByText('253 hồ sơ')).toBeInTheDocument()
    expect(screen.getByText('Chưa có dữ liệu')).toBeInTheDocument()
    expect(API_BusinessDistribution).toHaveBeenCalledWith('admissions')
  })

  it('đưa cảnh báo lên khối Điểm cần kiểm tra và xếp biểu đồ có cảnh báo lên trước', async () => {
    const province = {
      ...byYear,
      key: 'applicants-by-province',
      title: 'Thí sinh theo tỉnh, thành',
      unit: 'thí sinh',
      series: [{ key: 'count', label: 'thí sinh' }],
      rows: [
        { label: 'TP. Hồ Chí Minh', values: { count: 146 } },
        { label: 'Chưa ghi', values: { count: 20 } },
      ],
      total: 166,
      missing: 20,
      warnings: ['20 thí sinh chưa có tỉnh, thành'],
    }
    expect(ordered([byYear, province]).map((chart) => chart.key)).toEqual([
      'applicants-by-province',
      'applications-by-year',
    ])
    vi.mocked(API_BusinessDistribution).mockResolvedValue({
      domain: 'admissions',
      charts: [byYear, province],
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BusinessCharts domain="admissions" />
      </QueryClientProvider>
    )
    expect(await screen.findByText('Điểm cần kiểm tra (1)')).toBeInTheDocument()
    // Một lần trong khối tổng hợp, một lần dưới biểu đồ.
    expect(screen.getAllByText('20 thí sinh chưa có tỉnh, thành')).toHaveLength(2)
    expect(screen.getByText('Cần kiểm tra')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /20 thí sinh chưa có tỉnh/ })).toHaveAttribute(
      'href',
      '#distribution-applicants-by-province'
    )
  })

  it('báo không có bất thường khi mọi biểu đồ sạch', async () => {
    vi.mocked(API_BusinessDistribution).mockResolvedValue({ domain: 'hr', charts: [byYear] })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BusinessCharts domain="hr" />
      </QueryClientProvider>
    )
    expect(await screen.findByText(/Không thấy giá trị thiếu/)).toBeInTheDocument()
  })
})
