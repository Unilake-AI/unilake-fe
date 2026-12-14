import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/api/http'
import type { HrChart, HrDashboard, HrKpi } from '@/api/shared/hr-dashboard'

import { StaffOverviewView } from './staff-overview-view'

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

function kpi(key: string, label: string, value: number | null, extra: Partial<HrKpi> = {}) {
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
    ...extra,
  } satisfies HrKpi
}

function chart(chartId: string, title: string, items: [string, number][]): HrChart {
  return {
    chart_id: chartId,
    title,
    chart_type: chartId === 'employees_by_status' ? 'donut' : 'bar',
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

function dashboard(report: string, kpis: HrKpi[], charts: HrChart[]): HrDashboard {
  return {
    meta: {
      audience: 'staff',
      report,
      as_of: '2026-12-11',
      data_freshness: null,
      source_datasets: 7,
      scope_note: '',
      applied_filters: {},
    },
    kpis,
    charts,
    tables: [],
    warnings: [],
  }
}

const OVERVIEW = dashboard(
  'overview',
  [
    kpi('total_employees', 'Tổng nhân sự quản lý', 112),
    kpi('active_employees', 'Đang công tác', 92),
    kpi('unassigned_active', 'Đang công tác chưa có phân công', 5),
    kpi('assignments_to_review', 'Phân công cần rà soát', 10),
    kpi('incomplete_profiles', 'Hồ sơ cần bổ sung', 11),
  ],
  [
    chart('employees_by_status', 'Nhân sự theo trạng thái công tác', [
      ['Đang công tác', 92],
      ['Đã nghỉ việc', 20],
    ]),
    chart('work_items', 'Việc cần xử lý', [['Chưa có phân công', 5]]),
  ]
)

const PROFILES = {
  ...dashboard(
    'profile-quality',
    [],
    [chart('missing_by_field', 'Số hồ sơ thiếu theo trường', [['Ngày sinh', 5]])]
  ),
  items: [
    {
      employee_id: 115,
      employee_code: 'GV005',
      full_name: 'Kiều Thị Đông Thanh',
      status_label: 'Đang công tác',
      is_lecturer: true,
      missing_fields: ['date_of_birth'],
      missing_labels: ['Ngày sinh'],
    },
  ],
  total: 11,
  limit: 5,
  offset: 0,
}

const ALERTS = {
  ...dashboard(
    'assignment-alerts',
    [],
    [
      chart('alerts_by_type', 'Phân công cần rà soát theo loại', [
        ['Quá ngày kết thúc nhưng vẫn hiệu lực', 2],
      ]),
    ]
  ),
  horizon_days: 60,
  items: [
    {
      reason_code: 'OVERDUE_ACTIVE',
      reason_label: 'Quá ngày kết thúc nhưng vẫn hiệu lực',
      employee_id: 77,
      employee_code: 'QAHR0067',
      full_name: 'Phan Đức Minh',
      status_label: 'Đang công tác',
      assignment_id: 358,
      department_name: 'Phòng Nhân sự',
      position_name: 'Kỹ thuật viên',
      start_date: '2021-06-27',
      end_date: '2026-10-02',
      days_remaining: -70,
    },
  ],
  total: 15,
  limit: 5,
  offset: 0,
}

function mockApi(overview: HrDashboard) {
  const responses: Record<string, unknown> = {
    'get /staff/context': HR_CONTEXT,
    'get /staff/hr/dashboard/overview': overview,
    'get /staff/hr/dashboard/profile-quality': PROFILES,
    'get /staff/hr/dashboard/assignment-alerts': ALERTS,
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

  it('đọc /staff/hr/dashboard và hiện KPI, biểu đồ, danh sách cần xử lý', async () => {
    const requested = mockApi(OVERVIEW)
    const client = renderView()
    try {
      const total = await screen.findByRole('link', { name: /Tổng nhân sự quản lý/ })
      expect(total).toHaveAttribute('href', '/staff/hr/employees')
      expect(within(total).getByText('112')).toBeInTheDocument()

      expect(await screen.findByText('Nhân sự theo trạng thái công tác')).toBeInTheDocument()
      expect(screen.getByText('Việc cần xử lý')).toBeInTheDocument()
      expect(await screen.findByText('Phân công cần rà soát theo loại')).toBeInTheDocument()
      expect(await screen.findByText('Số hồ sơ thiếu theo trường')).toBeInTheDocument()

      // Danh sách ngắn: ai cần xử lý và vì sao.
      expect(await screen.findByText('Phân công cần rà soát (15)')).toBeInTheDocument()
      expect(screen.getByText('Quá 70 ngày')).toBeInTheDocument()
      expect(screen.getByText('Hồ sơ cần bổ sung (11)')).toBeInTheDocument()
      expect(screen.getByText('Thiếu: Ngày sinh')).toBeInTheDocument()

      // Trang nhân sự không còn gọi API dashboard cũ.
      expect(requested).not.toContain('get /staff/dashboard')
    } finally {
      client.clear()
    }
  })

  it('chỉ số chưa đủ nguồn hiện "Chưa đánh giá" thay vì 0', async () => {
    mockApi({
      ...OVERVIEW,
      kpis: OVERVIEW.kpis.map((item) =>
        item.key === 'unassigned_active'
          ? {
              ...item,
              value: null,
              availability_status: 'NOT_EVALUATED' as const,
              note: 'Chưa có dữ liệu phân công công tác trong phạm vi.',
            }
          : item
      ),
    })
    const client = renderView()
    try {
      const cell = (await screen.findByText('Chưa đánh giá')).closest('div[title]')
      expect(cell).toHaveAttribute(
        'title',
        'Cách tính Đang công tác chưa có phân công\nChưa có dữ liệu phân công công tác trong phạm vi.'
      )
      expect(
        within(cell as HTMLElement).getByText('Đang công tác chưa có phân công')
      ).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })
})
