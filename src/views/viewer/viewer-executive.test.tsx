import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { HrChart, HrTable } from '@/api/shared/hr-dashboard'
import type { ExecutiveDashboard, ExecutiveKpi } from '@/api/viewer/executive'
import { DomainProvider } from '@/hooks/use-domain'

import { ViewerExecutiveView } from './viewer-executive-view'

import type { InternalAxiosRequestConfig } from 'axios'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/viewer',
}))

const originalAdapter = http.defaults.adapter

function kpi(
  key: string,
  label: string,
  value: number | null,
  domain: ExecutiveKpi['domain'],
  extra: Partial<ExecutiveKpi> = {}
): ExecutiveKpi {
  return {
    key,
    label,
    value,
    unit_label: 'người',
    availability_status: value == null ? 'NOT_EVALUATED' : 'AVAILABLE',
    numerator: null,
    denominator: null,
    description: `Cách tính ${label}`,
    note: null,
    domain,
    href: null,
    ...extra,
  }
}

function chart(chartId: string, title: string, items: [string, number][]): HrChart {
  return {
    chart_id: chartId,
    title,
    chart_type: 'bar',
    unit_label: 'người',
    description: `Mô tả ${title}`,
    availability_status: 'AVAILABLE',
    items: items.map(([label, value]) => ({
      key: label,
      label,
      value,
      share_pct: null,
      extra: {},
    })),
    note: null,
  }
}

function dashboard(
  report: string,
  kpis: ExecutiveKpi[],
  charts: HrChart[] = [],
  tables: HrTable[] = []
): ExecutiveDashboard {
  return {
    meta: {
      report,
      as_of: '2026-12-12',
      data_freshness: { academic: '2026-12-05T04:43:27Z' },
      scope_note: 'Số liệu nghiệp vụ hiện hành của toàn trường.',
      applied_filters: report === 'admissions' ? { year_label: '2026-2027' } : {},
    },
    kpis,
    charts,
    tables,
    warnings: [],
  }
}

const OVERVIEW = dashboard('overview', [
  kpi('active_students', 'Sinh viên đang học', 100, 'academic'),
  kpi('total_applications', 'Hồ sơ tuyển sinh 2026-2027', 20, 'admissions'),
  kpi('acceptance_rate', 'Tỷ lệ trúng tuyển', null, 'admissions', { unit_label: '%' }),
  kpi('active_lecturers', 'Giảng viên đang công tác', 32, 'hr'),
  kpi('student_lecturer_ratio', 'Sinh viên / giảng viên', 3.1, 'university', {
    unit_label: 'SV/GV',
    numerator: 100,
    denominator: 32,
  }),
])

const ALERTS = {
  meta: OVERVIEW.meta,
  counts: { high: 1, medium: 0, low: 0 },
  items: [
    {
      key: 'low_pass_rate_CNTT',
      severity: 'high',
      domain: 'academic',
      title: 'Tỷ lệ đạt thấp ở Khoa CNTT',
      detail: '18/40 lượt đã có điểm đạt học phần.',
      value: 45,
      unit_label: '%',
      rule: 'Tỷ lệ đạt dưới 70% trên khoa có từ 20 lượt đã có điểm.',
      href: '/viewer?tab=academic',
    },
  ],
}

const ACADEMIC = dashboard(
  'academic',
  [kpi('pass_rate', 'Tỷ lệ đạt học phần', 45, 'academic', { unit_label: '%' })],
  [chart('studying_by_faculty', 'Sinh viên đang học theo khoa', [['Khoa CNTT', 80]])],
  [
    {
      table_id: 'faculty_performance',
      title: 'Kết quả học tập theo khoa',
      description: 'Mô tả',
      row_header: 'Khoa',
      unit_label: 'lượt',
      availability_status: 'AVAILABLE',
      columns: [
        { key: 'students', label: 'Sinh viên' },
        { key: 'passed', label: 'Đạt' },
      ],
      rows: [
        { key: 'CNTT', label: 'Khoa CNTT', values: [80, 18], total: 40, extra: { pass_rate: 45 } },
      ],
      extra_columns: [{ key: 'pass_rate', label: 'Tỷ lệ đạt (%)' }],
      show_total: false,
      note: null,
    },
  ]
)

function setup() {
  const calls: InternalAxiosRequestConfig[] = []
  const responses: Record<string, unknown> = {
    '/viewer/context': {
      user_id: 9,
      roles: ['VIEWER'],
      scope: 'UNIVERSITY',
      data_layer: 'GOLD',
      domains: [
        { domain: 'academic', name: 'Đào tạo' },
        { domain: 'hr', name: 'Nhân sự' },
        { domain: 'admissions', name: 'Tuyển sinh' },
      ],
    },
    '/viewer/executive/overview': OVERVIEW,
    '/viewer/executive/alerts': ALERTS,
    '/viewer/executive/admissions': dashboard(
      'admissions',
      [],
      [chart('admissions_funnel', 'Phễu tuyển sinh 2026-2027', [['Hồ sơ', 20]])]
    ),
    '/viewer/executive/academic': ACADEMIC,
  }
  http.defaults.adapter = (config) => {
    calls.push(config)
    return Promise.resolve({
      data: responses[config.url ?? ''] ?? {},
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    })
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <DomainProvider>
        <ViewerExecutiveView />
      </DomainProvider>
    </QueryClientProvider>
  )
  return { calls, client }
}

afterEach(() => {
  http.defaults.adapter = originalAdapter
})

describe('Tổng quan điều hành (VIEWER)', () => {
  it('hiện KPI gộp 3 phòng theo nhóm, tỷ lệ SV/GV và chỉ số chưa đánh giá', async () => {
    const { client } = setup()
    try {
      const academic = await screen.findByRole('region', { name: 'Chỉ số Đào tạo' })
      expect(await within(academic).findByText('Sinh viên đang học')).toBeInTheDocument()
      expect(within(academic).getByText('100')).toBeInTheDocument()
      const admissions = screen.getByRole('region', { name: 'Chỉ số Tuyển sinh' })
      expect(within(admissions).getByText('Chưa đánh giá')).toBeInTheDocument()
      const university = screen.getByRole('region', { name: 'Chỉ số Toàn trường' })
      expect(within(university).getByText('100/32')).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('cảnh báo nêu luật; bấm Xem mở đúng tab và chỉ khi đó mới gọi API của tab', async () => {
    const { calls, client } = setup()
    const user = userEvent.setup()
    try {
      expect(await screen.findByText('Tỷ lệ đạt thấp ở Khoa CNTT')).toBeInTheDocument()
      expect(
        screen.getByText('Luật: Tỷ lệ đạt dưới 70% trên khoa có từ 20 lượt đã có điểm.')
      ).toBeInTheDocument()
      // Tab mặc định là Tuyển sinh.
      expect(await screen.findByText('Phễu tuyển sinh 2026-2027')).toBeInTheDocument()
      expect(calls.some((call) => call.url === '/viewer/executive/academic')).toBe(false)

      await user.click(screen.getByRole('button', { name: 'Xem' }))
      expect(
        await screen.findByRole('tab', { name: 'Đào tạo', selected: true })
      ).toBeInTheDocument()
      const row = (await screen.findByRole('rowheader', { name: 'Khoa CNTT' })).closest(
        'tr'
      ) as HTMLElement
      expect(
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent)
      ).toEqual(['80', '18', '45'])
    } finally {
      client.clear()
    }
  })
})
