import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/api/http'
import type { StatChart, StatKpiCard, StatsEnvelope } from '@/api/shared/stats'

import { StaffOverviewView } from './staff-overview-view'

function kpi(key: string, value: number, unitLabel: string): StatKpiCard {
  return {
    key,
    label: key,
    value,
    unit: 'employee',
    unit_label: unitLabel,
    availability_status: 'AVAILABLE',
  }
}

function chart(chartId: string, unitLabel: string, items: [string, string, number][]): StatChart {
  return {
    chart_id: chartId,
    title: chartId,
    chart_type: 'bar',
    counting_unit: 'employee',
    unit_label: unitLabel,
    data_source: 'app.employee',
    availability_status: 'AVAILABLE',
    items: items.map(([key, label, value]) => ({ key, label, value })),
  }
}

function envelope(kpis: StatKpiCard[], charts: StatChart[]): StatsEnvelope {
  return {
    role_scope: 'HR_STAFF',
    domain: 'hr',
    data_freshness: null,
    availability_status: 'AVAILABLE',
    kpis,
    charts,
    unsupported: [],
  }
}

const OVERVIEW = envelope(
  [
    kpi('total_employees', 112, 'người'),
    kpi('active_employees', 92, 'người'),
    kpi('active_without_assignment', 3, 'người'),
    kpi('expiring_assignments', 7, 'phân công'),
    kpi('incomplete_hr_profiles', 15, 'người'),
  ],
  [
    {
      ...chart('employees_by_status', 'người', [
        ['ACTIVE', 'ACTIVE', 92],
        ['RESIGNED', 'RESIGNED', 14],
        ['RETIRED', 'RETIRED', 6],
      ]),
      chart_type: 'donut',
    },
    chart('hr_staff_action_backlog', 'hồ sơ / phân công', [
      ['active_no_asg', 'Active chưa có phân công', 3],
      ['incomplete_profiles', 'Thiếu thông tin cá nhân', 15],
    ]),
  ]
)

const PROFILE_COMPLETENESS = envelope(
  [],
  [
    chart('hr_missing_fields_breakdown', 'người', [
      ['email', 'Thiếu Email', 4],
      ['phone', 'Thiếu SĐT', 9],
    ]),
  ]
)

const ASSIGNMENT_MONITORING = envelope(
  [],
  [chart('assignment_anomalies', 'phân công', [['OVERDUE_ACTIVE', 'Quá hạn nhưng vẫn ACTIVE', 2]])]
)

const HR_CONTEXT = {
  user_id: 10,
  username: 'hr_staff_1',
  roles: ['HR_STAFF'],
  domains: [{ domain: 'hr', name: 'Nhân sự' }],
  default_domain: 'hr',
  departments: [{ department_id: 3, department_code: 'PNS', department_name: 'Phòng Nhân sự' }],
  can_upload: true,
  can_resolve_issues: true,
  can_manage_silver: false,
  needs_department_assignment: false,
  accepted_extensions: ['.csv', '.xlsx', '.xlsm'],
  max_file_bytes: 52428800,
  max_records: 1000000,
  note: '',
}

function mockApi(overview: StatsEnvelope) {
  const responses: Record<string, unknown> = {
    'get /staff/context': HR_CONTEXT,
    'get /staff/stats/hr/overview': overview,
    'get /staff/stats/hr/profile-completeness': PROFILE_COMPLETENESS,
    'get /staff/stats/hr/assignment-monitoring': ASSIGNMENT_MONITORING,
    'get /staff/files/hr': { items: [], total: 0 },
    'get /data-quality-issues': [],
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
  return requested
}

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <StaffOverviewView />
    </QueryClientProvider>
  )
  return client
}

describe('Tổng quan nhân sự (HR_STAFF)', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
  })

  it('đọc API /staff/stats/hr và vẽ KPI cùng 4 biểu đồ', async () => {
    const requested = mockApi(OVERVIEW)
    const client = renderView()
    try {
      const total = await screen.findByRole('link', { name: /Tổng nhân sự quản lý/ })
      expect(total).toHaveAttribute('href', '/staff/hr/employees')
      expect(within(total).getByText('112')).toBeInTheDocument()

      expect(await screen.findByText('Nhân sự theo trạng thái công tác')).toBeInTheDocument()
      // Mã trạng thái của BE được đổi sang nhãn tiếng Việt.
      expect(screen.getAllByText('Đã thôi việc').length).toBeGreaterThan(0)
      expect(screen.getByText('Đầu việc cần rà soát')).toBeInTheDocument()
      expect(await screen.findByText('Bất thường phân công')).toBeInTheDocument()
      expect(await screen.findByText('Hồ sơ thiếu thông tin theo trường')).toBeInTheDocument()
      expect(await screen.findByText('Thiếu SĐT')).toBeInTheDocument()

      // Trang nhân sự không còn gọi API dashboard cũ.
      expect(requested).not.toContain('get /staff/dashboard')
    } finally {
      client.clear()
    }
  })

  it('chỉ số chưa đủ nguồn hiện "Chưa đánh giá" thay vì 0', async () => {
    mockApi({
      ...OVERVIEW,
      kpis: OVERVIEW.kpis.map((kpi) =>
        kpi.key === 'active_without_assignment'
          ? {
              ...kpi,
              value: null,
              availability_status: 'NOT_EVALUATED' as const,
              note: 'Chưa có dữ liệu phân công của nhân sự trong phạm vi.',
            }
          : kpi
      ),
    })
    const client = renderView()
    try {
      const cell = (await screen.findByText('Chưa đánh giá')).closest('div[title]')
      expect(cell).toHaveAttribute('title', 'Chưa có dữ liệu phân công của nhân sự trong phạm vi.')
      expect(
        within(cell as HTMLElement).getByText('Đang công tác chưa có phân công')
      ).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })
})
