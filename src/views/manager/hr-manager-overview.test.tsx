import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { HrChart, HrDashboard, HrKpi } from '@/api/shared/hr-dashboard'

import { ManagerDashboardView } from './manager-dashboard-view'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/manager',
}))

function kpi(key: string, value: number | null, unitLabel: string, extra: Partial<HrKpi> = {}) {
  return {
    key,
    label: key,
    value,
    unit_label: unitLabel,
    availability_status: value == null ? 'NOT_EVALUATED' : 'AVAILABLE',
    numerator: null,
    denominator: null,
    description: `Cách tính ${key}`,
    note: null,
    ...extra,
  } satisfies HrKpi
}

function chart(
  chartId: string,
  title: string,
  chartType: HrChart['chart_type'],
  items: [string, number][],
  extra: Partial<HrChart> = {}
): HrChart {
  return {
    chart_id: chartId,
    title,
    chart_type: chartType,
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
    ...extra,
  }
}

function dashboard(report: string, kpis: HrKpi[], charts: HrChart[], warnings: string[] = []) {
  return {
    meta: {
      audience: 'manager',
      report,
      as_of: '2026-12-11',
      data_freshness: '2026-12-04T13:28:42Z',
      source_datasets: 7,
      scope_note: 'Nhân sự được nạp qua các bộ dữ liệu nhân sự đang hoạt động của phòng.',
      applied_filters: {},
    },
    kpis,
    charts,
    tables: [],
    warnings,
  } satisfies HrDashboard
}

const WORKFORCE = dashboard(
  'workforce',
  [
    kpi('total_employees', 112, 'người'),
    kpi('active_employees', 92, 'người'),
    kpi('active_lecturers', 32, 'người'),
  ],
  [
    chart('active_by_gender', 'Giới tính (đang công tác)', 'donut', [
      ['Nữ', 52],
      ['Nam', 37],
    ]),
    chart('active_by_age', 'Độ tuổi (đang công tác)', 'bar', [
      ['Dưới 30', 4],
      ['30-39', 41],
    ]),
    chart('active_by_tenure', 'Thâm niên (đang công tác)', 'bar', [
      ['Dưới 1 năm', 3],
      ['1-3 năm', 14],
    ]),
    chart('hires_by_year', 'Số người vào làm theo năm', 'line', [
      ['2025', 9],
      ['2026', 3],
    ]),
  ]
)

const ORGANIZATION = dashboard(
  'organization',
  [
    kpi('assigned_rate', 94.57, '%', { numerator: 87, denominator: 92 }),
    kpi('expiring_60d', 8, 'phân công'),
    kpi('concurrent_employees', 8, 'người'),
  ],
  [
    chart('people_by_department', 'Nhân sự theo đơn vị', 'bar', [
      ['Phòng Đào tạo', 48],
      ['Phòng Tuyển sinh', 27],
    ]),
    chart('people_by_position_level', 'Nhân sự theo cấp chức vụ', 'donut', [], {
      availability_status: 'NOT_EVALUATED',
      note: 'Chưa có dữ liệu phân công công tác trong phạm vi.',
    }),
  ],
  ['Người kiêm nhiệm được đếm ở mỗi đơn vị.']
)

const LECTURERS = dashboard(
  'lecturers',
  [kpi('doctor_rate', 68.75, '%', { numerator: 22, denominator: 32 })],
  [
    chart('lecturers_by_degree', 'Học vị giảng viên', 'donut', [
      ['Tiến sĩ', 22],
      ['Thạc sĩ', 10],
    ]),
    chart('lecturers_by_research_field', 'Lĩnh vực nghiên cứu', 'bar', [['Trí tuệ nhân tạo', 5]]),
  ]
)

describe('Tổng quan nhân sự (HR_MANAGER)', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
  })

  it('đọc /manager/hr/dashboard và vẽ KPI, biểu đồ kèm cách tính', async () => {
    const responses: Record<string, unknown> = {
      'get /manager/context': {
        user_id: 32,
        roles: ['HR_MANAGER'],
        domains: [{ domain: 'hr', name: 'Nhân sự' }],
        departments: [
          { department_id: 1, department_code: 'PNS', department_name: 'Phòng Nhân sự' },
        ],
        default_domain: 'hr',
        needs_department_assignment: false,
        needs_department_configuration: false,
        note: '',
      },
      'get /manager/hr/dashboard/workforce': WORKFORCE,
      'get /manager/hr/dashboard/organization': ORGANIZATION,
      'get /manager/hr/dashboard/lecturers': LECTURERS,
      'get /manager/issues/stats': { total: 4, assigned: 3, pending_verification: 1, verified: 0 },
    }
    const requested: string[] = []
    http.defaults.adapter = (config) => {
      const key = `${config.method} ${config.url}`
      requested.push(key)
      return Promise.resolve({
        data: responses[key],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <ManagerDashboardView />
      </QueryClientProvider>
    )
    try {
      const total = await screen.findByRole('link', { name: /Tổng nhân sự/ })
      expect(within(total).getByText('112')).toBeInTheDocument()
      expect(total).toHaveAttribute('title', 'Cách tính total_employees')
      // Tỷ lệ kèm tử số/mẫu số.
      const doctors = await screen.findByRole('link', { name: /Giảng viên có học vị Tiến sĩ/ })
      expect(within(doctors).getByText('68,75%')).toBeInTheDocument()
      expect(within(doctors).getByText('22/32')).toBeInTheDocument()

      for (const title of [
        'Nhân sự theo đơn vị',
        'Giới tính (đang công tác)',
        'Độ tuổi (đang công tác)',
        'Thâm niên (đang công tác)',
        'Số người vào làm theo năm',
        'Học vị giảng viên',
        'Lĩnh vực nghiên cứu',
      ]) {
        expect(await screen.findByText(title)).toBeInTheDocument()
      }
      // Phụ đề là cách tính do BE trả về.
      expect(screen.getByText('Mô tả Học vị giảng viên')).toBeInTheDocument()
      // Biểu đồ chưa đủ nguồn hiện lời giải thích, không vẽ cột 0.
      expect(screen.getByText('Chưa đánh giá')).toBeInTheDocument()
      expect(
        screen.getByText('Chưa có dữ liệu phân công công tác trong phạm vi.')
      ).toBeInTheDocument()
      expect(screen.getByText('Người kiêm nhiệm được đếm ở mỗi đơn vị.')).toBeInTheDocument()
      expect(screen.getByText('8 phân công')).toBeInTheDocument()

      // Không còn gọi API dashboard cũ (sai phạm vi nhân sự).
      expect(requested.some((key) => key.startsWith('get /manager/dashboard'))).toBe(false)
    } finally {
      client.clear()
    }
  })
})
