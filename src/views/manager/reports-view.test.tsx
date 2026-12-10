import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { ManagerReportsView } from './reports-view'

import type { InternalAxiosRequestConfig } from 'axios'

vi.mock('next/image', () => ({ default: () => null }))

const originalAdapter = http.defaults.adapter
const context = (domain = 'hr', code = 'PNS') => ({
  user_id: 11,
  roles: [`${domain.toUpperCase()}_MANAGER`],
  domains: [
    {
      domain,
      name: domain === 'hr' ? 'Nhân sự' : domain === 'academic' ? 'Đào tạo' : 'Tuyển sinh',
    },
  ],
  departments: [{ department_id: 7, department_code: code, department_name: 'Phòng phụ trách' }],
  default_domain: domain,
  needs_department_configuration: false,
  data_layer: 'GOLD',
  note: '',
})
const metric = {
  dataset_id: 31,
  dataset_name: 'Báo cáo nhân sự',
  domain: 'hr',
  scope: 'nguon-nhan-su',
  gold_snapshot_id: 'gold-1',
  silver_snapshot_id: 'silver-1',
  recipe_version: 'group-counts-v1',
  finished_at: '2026-11-16T01:00:00Z',
  entity: 'employee',
  metric: 'record_count',
  dimensions: {},
  value: 1234,
  unit: 'records',
}
const page = (items: unknown[], total = items.length) => ({ items, total, limit: 20, offset: 0 })
const overview = {
  data_layer: 'GOLD',
  status: 'READY',
  datasets: 1,
  sources: { total: 1, current: 1, failed: 0 },
  last_updated_at: '2026-11-16T01:00:00Z',
  kpis: page([metric]),
  issues: { total: 3, assigned: 1, pending_verification: 1, verified: 1 },
}
const issue = {
  issue_id: 'issue-1',
  dataset_id: 31,
  department_id: 7,
  domain: 'hr',
  department_name: 'Phòng nhân sự',
  title: 'Sửa hồ sơ nhân sự',
  description: 'Thiếu trạng thái nhân sự',
  status: 'ASSIGNED',
  created_by: 1,
  assignee_user_id: 12,
  assignment_mode: 'DEPARTMENT',
  origin_upload_job_id: null,
  resolution_job_id: null,
  verification_run_id: null,
  created_at: '2026-11-16T01:00:00Z',
  updated_at: '2026-11-16T01:00:00Z',
}

function setup(
  mode: 'overview' | 'issues' = 'overview',
  handler?: (config: InternalAxiosRequestConfig) => unknown
) {
  const calls: InternalAxiosRequestConfig[] = []
  const responses: Record<string, unknown> = {
    '/manager/context': context(),
    '/manager/overview': overview,
    '/manager/analytics': page([metric]),
    '/manager/issues': [issue],
    '/manager/issues/stats': { total: 1, assigned: 1, pending_verification: 0, verified: 0 },
    '/manager/issues/issue-1': {
      ...issue,
      quarantine_records: [
        {
          record_id: 'qr-1',
          cleaning_run_id: 'run-1',
          ingestion_job_id: 105,
          locator: 'hr_employees_q4.csv:row:18',
          record_position: 17,
          bronze_version: 'v1',
          error_codes: ['REQUIRED_VALUE_MISSING'],
          entity: 'employee',
          source_table: 'hr_employees_q4.csv',
        },
      ],
      quarantine_record_ids: ['qr-1'],
      history: [
        {
          event_id: 1,
          actor_id: 1,
          event_type: 'ASSIGNED',
          from_status: null,
          to_status: 'ASSIGNED',
          details: {},
          created_at: issue.created_at,
        },
      ],
    },
  }
  http.defaults.adapter = (config) => {
    calls.push(config)
    const data = handler ? handler(config) : responses[config.url ?? '']
    if (data instanceof AxiosError) return Promise.reject(data)
    return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  const view = render(
    <QueryClientProvider client={client}>
      <ManagerReportsView mode={mode} />
    </QueryClientProvider>
  )
  return { calls, client, ...view }
}

afterEach(() => {
  http.defaults.adapter = originalAdapter
})

describe('ManagerReportsView', () => {
  it.each([
    ['hr', 'PNS'],
    ['academic', 'PDT'],
    ['admissions', 'PTS'],
  ])('dùng phạm vi %s do backend trả, hiển thị số liệu thật', async (domain, code) => {
    const { calls, client } = setup('overview', (config) =>
      config.url === '/manager/context'
        ? context(domain, code)
        : config.url === '/manager/analytics'
          ? page([])
          : overview
    )
    expect((await screen.findAllByText('1.234')).length).toBeGreaterThan(0)
    expect(calls.find((call) => call.url === '/manager/overview')?.params).toMatchObject({ domain })
    expect(screen.queryByText('4.520')).not.toBeInTheDocument()
    client.clear()
  })

  it('role xác định phòng và không yêu cầu phân công nhân sự', async () => {
    const { client } = setup('overview', (config) =>
      config.url === '/manager/context'
        ? { ...context(), needs_department_assignment: true, needs_department_configuration: false }
        : config.url === '/manager/analytics'
          ? page([])
          : overview
    )
    expect(
      within(await screen.findByLabelText('Chỉ số tổng quan')).getByText('1.234')
    ).toBeInTheDocument()
    expect(screen.queryByText('Cần cấu hình phòng theo vai trò')).not.toBeInTheDocument()
    expect(screen.queryByText(/Một số lĩnh vực chưa có phân công/)).not.toBeInTheDocument()
    client.clear()
  })

  it('không gọi API dữ liệu khi phòng theo vai trò chưa được cấu hình', async () => {
    const { calls, client } = setup('overview', () => ({
      ...context(),
      departments: [],
      needs_department_configuration: true,
    }))
    expect(await screen.findByText('Cần cấu hình phòng theo vai trò')).toBeInTheDocument()
    expect(calls.map((call) => call.url)).toEqual(['/manager/context'])
    client.clear()
  })

  it('hiển thị trạng thái chờ và danh sách rỗng, không giả KPI bằng 0', async () => {
    const { client } = setup('overview', (config) =>
      config.url === '/manager/context'
        ? context()
        : config.url === '/manager/analytics'
          ? page([])
          : {
              ...overview,
              status: 'PENDING',
              last_updated_at: null,
              kpis: page([]),
              sources: { total: 1, current: 0, failed: 0 },
            }
    )
    expect(await screen.findByText('Chưa có báo cáo hiện hành')).toBeInTheDocument()
    expect(screen.getByText('Chưa có chỉ số phù hợp')).toBeInTheDocument()
    expect(screen.queryByText('1.234')).not.toBeInTheDocument()
    client.clear()
  })

  it('hiển thị đủ số liệu Nhân sự kể cả khi báo cáo tổng hợp chưa cập nhật', async () => {
    const { client } = setup('overview', (config) =>
      config.url === '/manager/context'
        ? context()
        : config.url === '/manager/analytics'
          ? page([])
          : {
              ...overview,
              status: 'PENDING',
              kpis: page([]),
              hr_headcounts: { employees: 42, departments: 1, assignments: 12, lecturers: 0 },
            }
    )
    const cards = within(await screen.findByLabelText('Chỉ số tổng quan'))
    expect(cards.getByText('42', { exact: true })).toBeInTheDocument()
    expect(cards.getByText('nhân sự')).toBeInTheDocument()
    expect(cards.getByText('1', { exact: true })).toBeInTheDocument()
    expect(cards.getByText('đơn vị')).toBeInTheDocument()
    expect(cards.getByText('12', { exact: true })).toBeInTheDocument()
    expect(cards.getByText('lượt')).toBeInTheDocument()
    expect(cards.getByText('0', { exact: true })).toBeInTheDocument()
    expect(cards.getByText('giảng viên')).toBeInTheDocument()
    client.clear()
  })

  it('phân trang theo total từ API', async () => {
    const { calls, client } = setup('overview', (config) =>
      config.url === '/manager/context'
        ? context()
        : config.url === '/manager/analytics'
          ? page([])
          : { ...overview, kpis: page([metric], 21) }
    )
    await within(await screen.findByLabelText('Chỉ số tổng quan')).findByText('1.234')
    fireEvent.click(screen.getAllByRole('button', { name: 'Trang sau' })[0]!)
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.url === '/manager/overview' && (call.params as { offset: number }).offset === 20
        )
      ).toBe(true)
    )
    client.clear()
  })

  it('hiển thị KPI và trạng thái từ nguồn nhập hồ sơ khi chưa có chỉ số employee', async () => {
    const imported = { ...metric, entity: 'import_hr_employee_v1', value: 100 }
    const { client } = setup('overview', (config) => {
      if (config.url === '/manager/context') return context()
      if (config.url === '/manager/overview') return { ...overview, kpis: page([imported]) }
      if (config.params.entity === 'employee') return page([])
      return page([
        {
          ...imported,
          metric: config.params.metric,
          dimensions: { employee_status: 'ACTIVE' },
          value: 80,
        },
        {
          ...imported,
          metric: config.params.metric,
          dimensions: { employee_status: 'RESIGNED' },
          value: 20,
        },
      ])
    })
    expect(
      within(await screen.findByLabelText('Chỉ số tổng quan')).getByText('100')
    ).toBeInTheDocument()
    const source = within(await screen.findByLabelText('Chi tiết nguồn'))
    expect(source.getByText('Trạng thái nhân sự: Đang hoạt động')).toBeInTheDocument()
    expect(source.getByText('80')).toBeInTheDocument()
    expect(source.getByText('Trạng thái nhân sự: Đã nghỉ việc')).toBeInTheDocument()
    expect(source.getByText('20')).toBeInTheDocument()
    client.clear()
  })

  it('gộp biểu đồ cố định vào tổng quan và không gọi API quản trị hoặc hồ sơ chi tiết', async () => {
    const { calls, client } = setup('overview')
    expect(await screen.findByText('Nhân sự theo trạng thái')).toBeInTheDocument()
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.url === '/manager/analytics' &&
            call.params.metric === 'record_count_by_employee_status'
        )
      ).toBe(true)
    )
    expect(
      calls.every(
        (call) =>
          !call.url?.includes('/datasets') &&
          !call.url?.includes('/records') &&
          !call.url?.includes('/recipes')
      )
    ).toBe(true)
    expect(screen.queryByText('Phân tích sâu hơn với AI')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Hỏi UniLake AI để phân tích thêm' })
    ).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Theo dõi chất lượng dữ liệu' })).toHaveAttribute(
      'href',
      '/manager/quality-issues'
    )
    client.clear()
  })

  it('tải yêu cầu sửa, dữ liệu cần sửa và lọc theo tài khoản nhân viên', async () => {
    const { calls, client } = setup('issues')
    fireEvent.click(await screen.findByRole('button', { name: 'Xem yêu cầu' }))
    expect(await screen.findByText('Thiếu trạng thái nhân sự')).toBeInTheDocument()
    expect(screen.getByText('Dòng 18')).toBeInTheDocument()
    expect(screen.queryByText('hr_employees_q4.csv:row:18')).not.toBeInTheDocument()
    expect(screen.getByText('Lịch sử xử lý')).toBeInTheDocument()
    expect(calls.some((call) => call.url === '/manager/issues/stats')).toBe(true)
    expect(calls.some((call) => call.url === '/manager/issues/issue-1')).toBe(true)

    fireEvent.change(screen.getByLabelText('Người phụ trách'), {
      target: { value: 'hr_staff' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.url === '/manager/issues' &&
            (call.params as { assignee?: string }).assignee === 'hr_staff'
        )
      ).toBe(true)
    )
    client.clear()
  })

  it('không tiếp tục hiển thị số liệu khi API trả 403', async () => {
    const { client } = setup('overview', (config) =>
      config.url === '/manager/context'
        ? context()
        : new AxiosError('forbidden', 'ERR_BAD_REQUEST', config, undefined, {
            status: 403,
            statusText: 'Forbidden',
            config,
            headers: new AxiosHeaders(),
            data: { error: { code: 'MANAGER_SCOPE_REQUIRED' } },
          })
    )
    const alert = await screen.findByRole('alert')
    expect(
      within(alert).getByText(/Vai trò quản lý hoặc cấu hình phòng phụ trách chưa phù hợp/)
    ).toBeInTheDocument()
    expect(screen.queryByText('1.234')).not.toBeInTheDocument()
    client.clear()
  })
})
