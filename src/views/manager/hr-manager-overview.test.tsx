import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { StatChart, StatKpiCard, StatsEnvelope } from '@/api/shared/stats'

import { ManagerDashboardView } from './manager-dashboard-view'

function kpi(
  key: string,
  value: number,
  unitLabel: string,
  extra: Partial<StatKpiCard> = {}
): StatKpiCard {
  return {
    key,
    label: key,
    value,
    unit: 'employee',
    unit_label: unitLabel,
    availability_status: 'AVAILABLE',
    ...extra,
  }
}

function chart(
  chartId: string,
  chartType: StatChart['chart_type'],
  unitLabel: string,
  items: [string, number][]
): StatChart {
  return {
    chart_id: chartId,
    title: chartId,
    chart_type: chartType,
    counting_unit: 'employee',
    unit_label: unitLabel,
    data_source: 'app.employee',
    availability_status: 'AVAILABLE',
    items: items.map(([label, value]) => ({ key: label, label, value })),
  }
}

function envelope(kpis: StatKpiCard[], charts: StatChart[]): StatsEnvelope {
  return {
    role_scope: 'HR_MANAGER',
    domain: 'hr',
    data_freshness: null,
    availability_status: 'AVAILABLE',
    kpis,
    charts,
    unsupported: [],
  }
}

const WORKFORCE = envelope(
  [
    kpi('unique_employees', 112, 'người'),
    kpi('active_employees', 92, 'người'),
    kpi('total_lecturers', 37, 'giảng viên'),
    kpi('departed_employees', 20, 'người'),
  ],
  [
    chart('workforce_gender', 'donut', 'người', [
      ['Nữ', 61],
      ['Nam', 51],
    ]),
    chart('workforce_age_brackets', 'bar', 'người', [
      ['<30', 18],
      ['30-39', 41],
    ]),
    chart('active_tenure_brackets', 'bar', 'người', [
      ['<1 năm', 9],
      ['1-3 năm', 21],
    ]),
    chart('hiring_trend_by_year', 'line', 'người', [
      ['2024', 14],
      ['2025', 21],
    ]),
  ]
)

const ORGANIZATION = envelope(
  [kpi('expiring_assignments_60d', 7, 'phân công'), kpi('multi_assignment_employees', 12, 'người')],
  [
    chart(
      'employees_by_department',
      'bar',
      'người',
      Array.from({ length: 9 }, (_, index) => [`Đơn vị ${index + 1}`, 20 - index])
    ),
  ]
)

const LECTURERS = envelope(
  [kpi('phd_rate', 72.97, '%', { numerator: 27, denominator: 37 })],
  [
    chart('lecturers_by_degree', 'donut', 'giảng viên', [
      ['TS', 27],
      ['ThS', 10],
    ]),
  ]
)

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/manager',
}))

const HR_CONTEXT = {
  user_id: 32,
  roles: ['HR_MANAGER'],
  domains: [{ domain: 'hr', name: 'Nhân sự' }],
  departments: [{ department_id: 1, department_code: 'PNS', department_name: 'Phòng Nhân sự' }],
  default_domain: 'hr',
  needs_department_assignment: false,
  needs_department_configuration: false,
  note: '',
}

describe('Tổng quan nhân sự (HR_MANAGER)', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
  })

  it('đọc API /manager/hr/stats và vẽ KPI cùng 6 biểu đồ', async () => {
    const responses: Record<string, unknown> = {
      'get /manager/context': HR_CONTEXT,
      'get /manager/hr/stats/workforce-overview': WORKFORCE,
      'get /manager/hr/stats/organization-and-assignments': ORGANIZATION,
      'get /manager/hr/stats/lecturers-and-qualifications': LECTURERS,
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
      // Tỷ lệ kèm tử số/mẫu số.
      const phd = await screen.findByRole('link', { name: /Giảng viên trình độ Tiến sĩ/ })
      expect(within(phd).getByText('72,97%')).toBeInTheDocument()
      expect(within(phd).getByText('27/37')).toBeInTheDocument()

      for (const title of [
        'Nhân sự theo đơn vị',
        'Cơ cấu giới tính',
        'Phân bố độ tuổi',
        'Thâm niên công tác (đang làm việc)',
        'Tuyển dụng mới theo năm vào làm',
        'Học vị giảng viên',
      ]) {
        expect(await screen.findByText(title)).toBeInTheDocument()
      }
      // Chỉ vẽ 8 đơn vị lớn nhất.
      expect(screen.getByText('Hiển thị 8/9 nhóm có số lượng lớn nhất.')).toBeInTheDocument()
      // Học vị viết tắt được đổi sang tên đầy đủ.
      expect(screen.getAllByText('Tiến sĩ').length).toBeGreaterThan(0)
      expect(screen.getByText('7 phân công')).toBeInTheDocument()

      // Không còn gọi API dashboard cũ (sai phạm vi nhân sự).
      expect(requested.some((key) => key.startsWith('get /manager/dashboard'))).toBe(false)
    } finally {
      client.clear()
    }
  })
})
