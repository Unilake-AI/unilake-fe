import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { HrChart, HrDashboard, HrKpi, HrTable } from '@/api/shared/hr-dashboard'

import { HrAssignmentsView } from './hr-assignments-view'
import { HrLecturersView } from './hr-lecturers-view'
import { HrStructureView } from './hr-structure-view'

import type { AxiosRequestConfig } from 'axios'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/manager/hr/structure',
}))

function context(domain: string) {
  return {
    user_id: 32,
    roles: [domain === 'hr' ? 'HR_MANAGER' : 'ACADEMIC_MANAGER'],
    domains: [{ domain, name: domain }],
    departments: [{ department_id: 1, department_code: 'PNS', department_name: 'Phòng' }],
    default_domain: domain,
    needs_department_assignment: false,
    needs_department_configuration: false,
    note: '',
  }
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

function chart(
  chartId: string,
  title: string,
  items: [string, number][],
  extra: Partial<HrChart> = {}
): HrChart {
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
    ...extra,
  }
}

function dashboard(
  report: string,
  kpis: HrKpi[],
  charts: HrChart[],
  filters: Record<string, string> = {}
): HrDashboard {
  return {
    meta: {
      audience: 'manager',
      report,
      as_of: '2026-12-11',
      data_freshness: null,
      source_datasets: 7,
      scope_note: 'Phạm vi: nhân sự do phòng Nhân sự nạp.',
      applied_filters: filters,
    },
    kpis,
    charts,
    tables: [],
    warnings: [],
  }
}

function table(
  tableId: string,
  title: string,
  columns: [string, string][],
  rows: [string, number[]][],
  extra: Partial<HrTable> = {}
): HrTable {
  return {
    table_id: tableId,
    title,
    description: `Mô tả ${title}`,
    row_header: 'Nhóm',
    unit_label: 'người',
    availability_status: 'AVAILABLE',
    columns: columns.map(([key, label]) => ({ key, label })),
    rows: rows.map(([label, values]) => ({
      key: label,
      label,
      values,
      total: values.reduce((sum, value) => sum + value, 0),
      extra: {},
    })),
    extra_columns: [],
    show_total: true,
    note: null,
    ...extra,
  }
}

function withTables(base: HrDashboard, tables: HrTable[]): HrDashboard {
  return { ...base, tables }
}

function mockApi(responses: Record<string, unknown>) {
  const calls: AxiosRequestConfig[] = []
  http.defaults.adapter = (config) => {
    calls.push(config)
    const key = `${config.method} ${config.url}`
    return Promise.resolve({
      data: responses[key],
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    })
  }
  return calls
}

function renderPage(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
  return client
}

describe('Màn phân tích nhân sự của HR_MANAGER', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
  })

  it('Cơ cấu nhân sự: KPI và biểu đồ trình độ cao nhất', async () => {
    mockApi({
      'get /manager/context': context('hr'),
      'get /manager/hr/dashboard/workforce': dashboard(
        'workforce',
        [
          kpi('total_employees', 'Tổng nhân sự', 112),
          kpi('hired_this_year', 'Vào làm năm 2026', 3),
        ],
        [
          chart('active_by_highest_level', 'Trình độ cao nhất (đang công tác)', [
            ['Tiến sĩ', 22],
            ['Chưa có văn bằng trong hồ sơ', 4],
          ]),
        ]
      ),
    })
    const client = renderPage(<HrStructureView />)
    try {
      expect(await screen.findByText('Tổng nhân sự')).toBeInTheDocument()
      expect(screen.getByText('112')).toBeInTheDocument()
      expect(screen.getByText('Vào làm năm 2026')).toBeInTheDocument()
      expect(screen.getByText('Trình độ cao nhất (đang công tác)')).toBeInTheDocument()
      expect(screen.getByText('Chưa có văn bằng trong hồ sơ')).toBeInTheDocument()
      expect(screen.getByText('Phạm vi: nhân sự do phòng Nhân sự nạp.')).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('Đội ngũ giảng viên: học kỳ, đứng lớp và danh sách có tìm kiếm', async () => {
    const calls = mockApi({
      'get /manager/context': context('hr'),
      'get /manager/hr/dashboard/lecturers': dashboard(
        'lecturers',
        [
          kpi('teaching_rate', 'Giảng viên đang đứng lớp', 37.5, {
            numerator: 12,
            denominator: 32,
          }),
        ],
        [chart('lecturers_by_class_load', 'Số lớp giảng dạy mỗi giảng viên', [['2 lớp', 12]])],
        { semester_code: 'HK1-2026-2027' }
      ),
      'get /manager/hr/dashboard/lecturers/list': {
        semester_code: 'HK1-2026-2027',
        items: [
          {
            employee_id: 115,
            employee_code: 'GV005',
            full_name: 'Kiều Thị Đông Thanh',
            degree_label: 'Thạc sĩ',
            title_label: 'Chưa có học hàm',
            research_field: null,
            classes: 0,
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      },
    })
    const client = renderPage(<HrLecturersView />)
    try {
      expect(await screen.findByText('Học kỳ: HK1-2026-2027')).toBeInTheDocument()
      expect(screen.getByText('12/32')).toBeInTheDocument()
      expect(await screen.findByText('Kiều Thị Đông Thanh')).toBeInTheDocument()
      expect(screen.getByText('Chưa đứng lớp')).toBeInTheDocument()
      expect(screen.getByText('Chưa cập nhật')).toBeInTheDocument()

      fireEvent.change(screen.getByLabelText('Tìm giảng viên'), { target: { value: 'Thanh' } })
      await waitFor(() =>
        expect(
          calls.some(
            (call) =>
              call.url === '/manager/hr/dashboard/lecturers/list' &&
              call.params?.search === 'Thanh' &&
              call.params?.offset === 0
          )
        ).toBe(true)
      )
    } finally {
      client.clear()
    }
  })

  it('Phân bổ nhân sự: biểu đồ và danh sách cảnh báo theo số ngày chọn', async () => {
    const calls = mockApi({
      'get /manager/context': context('hr'),
      'get /manager/hr/dashboard/organization': dashboard(
        'organization',
        [kpi('expiring_60d', 'Phân công hết hạn trong 60 ngày', 8)],
        [chart('people_by_department', 'Nhân sự theo đơn vị', [['Phòng Đào tạo', 48]])]
      ),
      'get /manager/hr/dashboard/assignment-alerts': {
        ...dashboard('assignment-alerts', [], []),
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
        total: 1,
        limit: 20,
        offset: 0,
      },
    })
    const client = renderPage(<HrAssignmentsView />)
    try {
      expect(await screen.findByText('Nhân sự theo đơn vị')).toBeInTheDocument()
      const row = (await screen.findByText('Phan Đức Minh')).closest('tr') as HTMLElement
      expect(within(row).getByText('Quá ngày kết thúc nhưng vẫn hiệu lực')).toBeInTheDocument()
      expect(within(row).getByText('Quá 70 ngày')).toBeInTheDocument()

      fireEvent.change(screen.getByLabelText(/Sắp hết hạn trong/), { target: { value: '90' } })
      await waitFor(() =>
        expect(
          calls.some(
            (call) =>
              call.url === '/manager/hr/dashboard/assignment-alerts' &&
              call.params?.horizon_days === 90
          )
        ).toBe(true)
      )
    } finally {
      client.clear()
    }
  })

  it('Cơ cấu nhân sự: tab Tháp tuổi và Trình độ chỉ gọi API khi mở', async () => {
    const calls = mockApi({
      'get /manager/context': context('hr'),
      'get /manager/hr/dashboard/workforce': dashboard('workforce', [], []),
      'get /manager/hr/dashboard/workforce/age-gender': withTables(
        dashboard('workforce-age-gender', [kpi('average_age', 'Tuổi trung bình', 40.7)], []),
        [
          table(
            'age_by_gender',
            'Tháp tuổi theo giới tính',
            [
              ['female', 'Nữ'],
              ['male', 'Nam'],
            ],
            [
              ['30-34', [11, 7]],
              ['Từ 60', [2, 4]],
            ]
          ),
        ]
      ),
      'get /manager/hr/dashboard/workforce/qualification-mix': withTables(
        dashboard(
          'workforce-qualification-mix',
          [
            kpi('lecturer_master_plus', 'Giảng viên đạt chuẩn trình độ', 100, {
              unit_label: '%',
              numerator: 32,
              denominator: 32,
            }),
          ],
          []
        ),
        [
          table(
            'level_by_staff_type',
            'Trình độ theo loại nhân sự',
            [['lecturer', 'Giảng viên']],
            [['Tiến sĩ', [22]]]
          ),
        ]
      ),
    })
    const user = userEvent.setup()
    const client = renderPage(<HrStructureView />)
    try {
      await screen.findByRole('tab', { name: 'Tổng quan' })
      expect(calls.some((call) => call.url?.endsWith('/age-gender'))).toBe(false)

      await user.click(screen.getByRole('tab', { name: 'Tháp tuổi' }))
      expect(await screen.findByText('Tháp tuổi theo giới tính')).toBeInTheDocument()
      expect(screen.getByText('Tuổi trung bình')).toBeInTheDocument()
      const row = screen.getByRole('rowheader', { name: 'Từ 60' }).closest('tr') as HTMLElement
      expect(
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent)
      ).toEqual(['2', '4', '6'])

      await user.click(screen.getByRole('tab', { name: 'Trình độ' }))
      expect(await screen.findByText('Trình độ theo loại nhân sự')).toBeInTheDocument()
      expect(screen.getByText('32/32')).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('Đội ngũ giảng viên: tab Khối lượng giảng dạy liệt kê tín chỉ từng người', async () => {
    mockApi({
      'get /manager/context': context('hr'),
      'get /manager/hr/dashboard/lecturers': dashboard('lecturers', [], []),
      'get /manager/hr/dashboard/lecturers/list': {
        semester_code: null,
        items: [],
        total: 0,
        limit: 20,
        offset: 0,
      },
      'get /manager/hr/dashboard/lecturers/teaching-load': {
        ...dashboard(
          'lecturers-teaching-load',
          [kpi('average_credits', 'Tín chỉ trung bình mỗi người', 5.8, { unit_label: 'tín chỉ' })],
          [chart('lecturers_by_credit_load', 'Phân bố khối lượng giảng dạy', [['4-6 tín chỉ', 12]])]
        ),
        semester_code: 'HK1-2026-2027',
        items: [
          {
            employee_id: 111,
            employee_code: 'GV001',
            full_name: 'Lê Thị Diệu Hương',
            degree_label: 'Thạc sĩ',
            classes: 2,
            credits: 6,
            students: 26,
          },
          {
            employee_id: 12,
            employee_code: 'QAHR0002',
            full_name: 'Nguyễn Văn An',
            degree_label: 'Tiến sĩ',
            classes: 0,
            credits: 0,
            students: 0,
          },
        ],
        total: 2,
        limit: 20,
        offset: 0,
      },
    })
    const user = userEvent.setup()
    const client = renderPage(<HrLecturersView />)
    try {
      await user.click(await screen.findByRole('tab', { name: 'Khối lượng giảng dạy' }))
      expect(await screen.findByText('Phân bố khối lượng giảng dạy')).toBeInTheDocument()
      expect(screen.getByText('5,8')).toBeInTheDocument()
      const busy = screen.getByText('Lê Thị Diệu Hương').closest('tr') as HTMLElement
      expect(
        within(busy)
          .getAllByRole('cell')
          .map((cell) => cell.textContent)
      ).toEqual(['Lê Thị Diệu HươngGV001', 'Thạc sĩ', '2', '6', '26'])
      const idle = screen.getByText('Nguyễn Văn An').closest('tr') as HTMLElement
      expect(within(idle).getByText('Chưa đứng lớp')).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('Phân bổ nhân sự: ma trận đơn vị có cột phụ và biến động theo tháng', async () => {
    const calls = mockApi({
      'get /manager/context': context('hr'),
      'get /manager/hr/dashboard/organization': dashboard('organization', [], []),
      'get /manager/hr/dashboard/assignment-alerts': {
        ...dashboard('assignment-alerts', [], []),
        horizon_days: 60,
        items: [],
        total: 0,
        limit: 20,
        offset: 0,
      },
      'get /manager/hr/dashboard/organization/matrix': withTables(
        dashboard('organization-matrix', [], []),
        [
          {
            ...table(
              'unit_by_position_level',
              'Đơn vị theo cấp chức vụ',
              [
                ['management', 'Quản lý'],
                ['staff', 'Chuyên viên, nhân viên'],
              ],
              [['Phòng Nhân sự', [4, 17]]]
            ),
            extra_columns: [{ key: 'female_pct', label: 'Tỷ lệ nữ (%)' }],
            rows: [
              {
                key: 'PNS',
                label: 'Phòng Nhân sự',
                values: [4, 17],
                total: 21,
                extra: { female_pct: 50 },
              },
            ],
          },
        ]
      ),
      'get /manager/hr/dashboard/organization/timeline': withTables(
        dashboard('organization-timeline', [], []),
        [
          table(
            'assignments_by_month',
            'Biến động phân công theo tháng',
            [
              ['start', 'Bắt đầu'],
              ['end', 'Kết thúc'],
            ],
            [['10/2026', [0, 2]]],
            { show_total: false }
          ),
        ]
      ),
    })
    const user = userEvent.setup()
    const client = renderPage(<HrAssignmentsView />)
    try {
      await user.click(await screen.findByRole('tab', { name: 'Ma trận đơn vị' }))
      const row = (await screen.findByRole('rowheader', { name: 'Phòng Nhân sự' })).closest(
        'tr'
      ) as HTMLElement
      expect(
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent)
      ).toEqual(['4', '17', '21', '50'])
      expect(screen.getByRole('columnheader', { name: 'Tỷ lệ nữ (%)' })).toBeInTheDocument()

      await user.click(screen.getByRole('tab', { name: 'Biến động theo tháng' }))
      expect(await screen.findByText('Biến động phân công theo tháng')).toBeInTheDocument()
      // Cộng phân công bắt đầu với kết thúc không có nghĩa, nên không có cột Tổng.
      expect(screen.queryByRole('columnheader', { name: 'Tổng' })).not.toBeInTheDocument()

      fireEvent.change(screen.getByLabelText(/Khoảng thời gian/), { target: { value: '24' } })
      await waitFor(() =>
        expect(
          calls.some(
            (call) =>
              call.url === '/manager/hr/dashboard/organization/timeline' &&
              call.params?.months === 24
          )
        ).toBe(true)
      )
    } finally {
      client.clear()
    }
  })

  it('manager phòng khác không mở được màn nhân sự', async () => {
    const calls = mockApi({ 'get /manager/context': context('academic') })
    const client = renderPage(<HrStructureView />)
    try {
      expect(
        await screen.findByText('Bạn không có quyền truy cập phân hệ phòng ban này')
      ).toBeInTheDocument()
      expect(calls.some((call) => call.url?.startsWith('/manager/hr/'))).toBe(false)
    } finally {
      client.clear()
    }
  })
})
