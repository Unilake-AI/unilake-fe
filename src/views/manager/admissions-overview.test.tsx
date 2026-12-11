import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { API_ManagerDashboard } from '@/api/manager/analytics'
import type { ManagerDashboardResponse } from '@/api/manager/analytics'
import { API_ManagerIssueStats } from '@/api/manager/reports'

import {
  AdmissionsOverview,
  admissionsConclusion,
  majorRows,
  periodLabel,
} from './admissions-overview'

vi.mock('@/api/manager/analytics', () => ({ API_ManagerDashboard: vi.fn() }))
vi.mock('@/api/manager/reports', () => ({ API_ManagerIssueStats: vi.fn() }))

const metric = (metric_key: string, value: number) =>
  ({ metric_key, value, availability_status: 'AVAILABLE' }) as never

function major(key: string, label: string, value: number, extra: Record<string, number>) {
  return { key, label, value, extra }
}

describe('admissionsConclusion', () => {
  it('nói rõ khi chưa hồ sơ nào có kết quả', () => {
    const totals = {
      applicants: 20,
      applications: 20,
      decided: 0,
      admitted: 0,
      confirmed: 0,
      pending: 20,
      declined: 0,
    }
    const rows = majorRows([major('A', 'An toàn thông tin', 20, { pending_count: 20 })])
    expect(admissionsConclusion(totals, rows)).toEqual({
      healthy: false,
      text: '20 hồ sơ của 20 thí sinh, vào 1 ngành. Chưa hồ sơ nào có kết quả xét tuyển cuối.',
    })
  })

  it('nêu số trúng tuyển chưa xác nhận', () => {
    const totals = {
      applicants: 90,
      applications: 100,
      decided: 100,
      admitted: 60,
      confirmed: 45,
      pending: 0,
      declined: 5,
    }
    const { healthy, text } = admissionsConclusion(totals, [])
    expect(healthy).toBe(false)
    expect(text).toContain('trúng tuyển 60, trong đó 45 đã xác nhận nhập học (75%)')
    expect(text).toContain('5 thí sinh từ chối nhập học.')
    expect(text).toContain('Còn 10 thí sinh trúng tuyển chưa xác nhận.')
  })
})

it('tách trúng tuyển thành đã và chưa xác nhận, xếp ngành theo số hồ sơ', () => {
  const rows = majorRows([
    major('B', 'Kỹ thuật phần mềm', 3, {
      admitted_count: 2,
      confirmed_count: 1,
      rejected_count: 1,
    }),
    major('A', 'Công nghệ thông tin', 5, { pending_count: 5 }),
  ])
  expect(rows.map((r) => r.name)).toEqual(['Công nghệ thông tin', 'Kỹ thuật phần mềm'])
  expect(rows[1]!.counts).toEqual({
    confirmed: 1,
    admitted: 1,
    rejected: 1,
    pending: 0,
  })
  expect(periodLabel('2026-06-01', 'month')).toBe('06/2026')
})

it('hiện kết luận, phễu, ngành, thời gian và phương thức', async () => {
  vi.mocked(API_ManagerIssueStats).mockResolvedValue({ assigned: 2 } as never)
  vi.mocked(API_ManagerDashboard).mockResolvedValue({
    domain: 'admissions',
    dataset_id: 1,
    data_freshness: '2026-12-05T03:06:11Z',
    filters: [],
    note: null,
    metrics: [
      metric('unique_applicants', 20),
      metric('total_applications', 20),
      metric('decided_count', 0),
      metric('admitted_count', 0),
      metric('confirmed_count', 0),
      metric('pending_count', 20),
    ],
    charts: [
      {
        chart_id: 'breakdown_by_major',
        label: '',
        counting_unit: 'application',
        unit_label: 'hồ sơ',
        data_source: '',
        items: [
          major('7480202', 'An toàn thông tin', 12, { pending_count: 12 }),
          major('7480201', 'Công nghệ thông tin', 8, { pending_count: 8 }),
        ],
      },
      {
        chart_id: 'breakdown_by_method',
        label: '',
        counting_unit: 'application',
        unit_label: 'hồ sơ',
        data_source: '',
        items: [{ key: 'THPT', label: 'Điểm thi THPT', value: 20 }],
      },
      {
        chart_id: 'registration_trend',
        label: '',
        counting_unit: 'application',
        unit_label: 'hồ sơ',
        data_source: '',
        items: [{ key: '2026-06-01', label: '2026-06-01', value: 20 }],
      },
    ],
  } as unknown as ManagerDashboardResponse)

  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdmissionsOverview />
    </QueryClientProvider>
  )

  const conclusion = await screen.findByTestId('admissions-conclusion')
  expect(conclusion).toHaveTextContent('20 hồ sơ của 20 thí sinh, vào 2 ngành.')
  expect(conclusion).toHaveTextContent('Chưa có năm trước để so sánh.')
  const majorsList = screen.getByTestId('major-rows')
  expect(within(majorsList).getAllByRole('img')[0]).toHaveAccessibleName(
    'An toàn thông tin: 12 hồ sơ. Chưa có kết quả: 12'
  )
  expect(screen.getByText('Tất cả 20 hồ sơ nộp trong tháng 06/2026.')).toBeInTheDocument()
  expect(screen.getByText('Toàn bộ 20 hồ sơ xét bằng Điểm thi THPT.')).toBeInTheDocument()
  const todo = screen.getByRole('link', { name: /Yêu cầu hiệu chỉnh/ }).closest('li')!
  expect(await within(todo).findByText('2')).toBeInTheDocument()
})
