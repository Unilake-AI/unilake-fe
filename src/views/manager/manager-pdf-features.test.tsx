import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { ManagerAiView } from './ai-view'
import { ManagerAnalyticsView } from './analytics-view'
import { ManagerCatalogView } from './catalog-view'
import { ManagerCreateDatasetView } from './create-dataset-view'

import type { InternalAxiosRequestConfig } from 'axios'

let mockSearchParams = new URLSearchParams()
const push = vi.fn()

vi.mock('next/image', () => ({ default: () => null }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({ push }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))
vi.mock('recharts', () => {
  const Box = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
  return {
    ResponsiveContainer: Box,
    BarChart: Box,
    Bar: () => null,
    PieChart: Box,
    Pie: () => null,
    Cell: () => null,
    Legend: () => null,
    CartesianGrid: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
  }
})

const originalAdapter = http.defaults.adapter

const hrContext = {
  user_id: 4,
  roles: ['HR_MANAGER'],
  domains: [{ domain: 'hr', name: 'Nhân sự' }],
  departments: [
    { department_id: 1, department_code: 'PNS', department_name: 'Phòng Tổ chức Nhân sự' },
  ],
  default_domain: 'hr',
  needs_department_assignment: false,
  needs_department_configuration: false,
  data_layer: 'GOLD',
  note: '',
}

afterEach(() => {
  http.defaults.adapter = originalAdapter
  mockSearchParams = new URLSearchParams()
})

describe('Manager PDF API integration', () => {
  it.each([true, false])('Catalog summary và lineage, có file: %s', async (hasUpload) => {
    const calls: InternalAxiosRequestConfig[] = []
    const dataset = {
      dataset_id: 5,
      dataset_code: 'hr_employees_raw',
      dataset_name: 'Hồ sơ Cán bộ - Giảng viên 2026',
      domain: 'hr',
      description: 'Bộ dữ liệu hồ sơ nhân sự',
      updated_at: '2026-11-15T09:30:00Z',
      layer: 'BRONZE',
      last_published_at: '2026-11-18T10:30:00Z',
      tables: [
        {
          name: 'employees',
          description: 'Bảng thông tin nhân viên',
          columns: [
            {
              name: 'employee_code',
              data_type: 'VARCHAR',
              nullable: false,
              description: 'Mã cán bộ',
            },
          ],
        },
      ],
    }

    http.defaults.adapter = (config) => {
      calls.push(config)
      const data =
        config.url === '/manager/context'
          ? hrContext
          : config.url === '/manager/catalog'
            ? { items: [dataset], total: 1, limit: 20, offset: 0 }
            : config.url === '/manager/catalog/5/summary'
              ? {
                  dataset_id: dataset.dataset_id,
                  dataset_code: dataset.dataset_code,
                  dataset_name: dataset.dataset_name,
                  status: 'ACTIVE',
                  description: dataset.description,
                  latest_upload: hasUpload
                    ? {
                        file_name: 'nhan-su.xlsx',
                        uploaded_by: 'Nguyễn Văn A (hr_staff)',
                        uploaded_at: '2026-11-23T14:05:00Z',
                        pipeline_progress: {
                          bronze: 'SUCCEEDED',
                          silver: 'PUBLISHED_WITH_QUARANTINE',
                          gold: 'FAILED',
                        },
                        stuck_reason: 'Tổng hợp dữ liệu — Bước xử lý thất bại.',
                      }
                    : null,
                  quality_summary: {
                    records_total: hasUpload ? 520 : null,
                    records_valid: hasUpload ? 508 : null,
                    records_quarantined: hasUpload ? 12 : null,
                    open_issues_count: hasUpload ? 2 : 0,
                  },
                  linked_reports: hasUpload
                    ? [{ entity: 'employee', metric: 'record_count', label: 'Tổng số bản ghi' }]
                    : [],
                  business_fields: hasUpload ? ['Mã cán bộ'] : [],
                }
              : config.url === '/manager/catalog/5/lineage'
                ? {
                    dataset_id: 5,
                    steps: [
                      {
                        id: 1,
                        source_layer: 'SOURCE',
                        target_layer: 'BRONZE',
                        source_label: 'Nguồn đã đăng ký',
                        target_label: 'Dữ liệu gốc',
                        created_at: '2026-11-18T08:00:00Z',
                        details: {},
                      },
                      {
                        id: 2,
                        source_layer: 'SILVER',
                        target_layer: 'GOLD',
                        source_label: 'Dữ liệu chuẩn hóa',
                        target_label: 'Báo cáo tổng hợp',
                        created_at: '2026-11-18T10:30:00Z',
                        details: { status: 'COMPLETED' },
                      },
                    ],
                    note: 'Chỉ hiển thị các bước có bằng chứng gắn với bộ dữ liệu này.',
                  }
                : null
      return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    render(
      <QueryClientProvider client={client}>
        <ManagerCatalogView />
      </QueryClientProvider>
    )

    expect(await screen.findByText('Hồ sơ Cán bộ - Giảng viên 2026')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Chi tiết bộ dữ liệu' }))
    expect(await dialog.findByText('Lần tải lên gần nhất')).toBeInTheDocument()
    if (hasUpload) {
      expect(dialog.getByText('nhan-su.xlsx')).toBeInTheDocument()
      expect(dialog.getByText('Nguyễn Văn A (hr_staff)')).toBeInTheDocument()
      expect(dialog.getByText('Tổng hợp dữ liệu')).toBeInTheDocument()
      expect(dialog.getByText('Có dữ liệu cần sửa')).toBeInTheDocument()
      expect(dialog.getByText('Tổng hợp dữ liệu — Bước xử lý thất bại.')).toBeInTheDocument()
      expect(dialog.getByText('508')).toBeInTheDocument()
      expect(dialog.getByText('12')).toBeInTheDocument()
      expect(dialog.getByText('2')).toBeInTheDocument()
      expect(dialog.getByText('Tổng số bản ghi')).toBeInTheDocument()
      expect(dialog.getByText('Mã cán bộ', { selector: 'li' })).toBeInTheDocument()
    } else {
      expect(dialog.getByText('Chưa có file được tải lên.')).toBeInTheDocument()
      expect(dialog.getAllByText('Chưa xác định')).toHaveLength(3)
      expect(dialog.getByText('0')).toBeInTheDocument()
      expect(dialog.getByText('Chưa có số liệu báo cáo hiện hành.')).toBeInTheDocument()
      expect(dialog.getByText('Chưa có danh sách trường nghiệp vụ.')).toBeInTheDocument()
    }
    expect(dialog.queryByText('employee_code')).not.toBeInTheDocument()
    fireEvent.click(dialog.getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lineage' })).not.toBeInTheDocument()
    expect(calls.map((call) => call.url)).toContain('/manager/catalog/5/summary')
  })

  it.each(['hr', 'academic', 'admissions'] as const)(
    'Manager tạo dataset %s bằng hệ thống nguồn đã chọn',
    async (domain) => {
      const code = { hr: 'PNS', academic: 'PDT', admissions: 'PTS' }[domain]
      const calls: InternalAxiosRequestConfig[] = []
      http.defaults.adapter = (config) => {
        calls.push(config)
        const data =
          config.url === '/manager/context'
            ? {
                ...hrContext,
                default_domain: domain,
                roles: [`${domain.toUpperCase()}_MANAGER`],
                domains: [{ domain, name: domain }],
                departments: [
                  { department_id: 1, department_code: code, department_name: 'Phòng phụ trách' },
                ],
              }
            : config.url === '/source-systems'
              ? [{ source_system_id: 42, source_name: 'Nguồn đã đăng ký', owner_department_id: 1 }]
              : { dataset_id: 8, dataset_name: 'Hồ sơ năm 2026' }
        return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
      }
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(
        <QueryClientProvider client={client}>
          <ManagerCreateDatasetView />
        </QueryClientProvider>
      )
      fireEvent.change(await screen.findByLabelText('Tên bộ dữ liệu *'), {
        target: { value: 'Hồ sơ năm 2026' },
      })
      const save = screen.getByRole('button', { name: 'Lưu bộ dữ liệu' })
      expect(save).toBeDisabled()
      await screen.findByRole('option', { name: 'Nguồn đã đăng ký' })
      fireEvent.change(screen.getByLabelText('Hệ thống nguồn *'), { target: { value: '42' } })
      fireEvent.click(save)
      await waitFor(() => {
        const call = calls.find((item) => item.method === 'post' && item.url === '/datasets')
        expect(call).toBeDefined()
        expect(JSON.parse(String(call?.data))).toMatchObject({
          domain,
          source_system_id: 42,
          dataset_name: 'Hồ sơ năm 2026',
        })
      })
      client.clear()
    }
  )

  it.each(['', 'Tại sao tỷ lệ đạt học kỳ này giảm?'])(
    'Hỏi AI gửi câu hỏi trong domain được cấp với nội dung điền sẵn %j',
    async (initialQuestion) => {
      const suggestedQuestion = 'Cơ cấu nhân sự theo trạng thái làm việc hiện tại?'
      if (initialQuestion) mockSearchParams.set('q', initialQuestion)
      const calls: InternalAxiosRequestConfig[] = []
      http.defaults.adapter = (config) => {
        calls.push(config)
        const data =
          config.url === '/manager/context'
            ? hrContext
            : config.url === '/manager/history'
              ? [
                  {
                    id: 'q-100',
                    question: 'Số lượng giảng viên là bao nhiêu?',
                    status: 'COMPLETED',
                    created_at: '2026-11-18T11:00:00Z',
                  },
                ]
              : {
                  sql: 'SELECT value FROM manager_metrics',
                  rows: [{ value: 12 }],
                  answer: 'Có 12 bản ghi.',
                  truncated: false,
                }
        return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
      }
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(
        <QueryClientProvider client={client}>
          <ManagerAiView />
        </QueryClientProvider>
      )
      const send = await screen.findByRole('button', { name: 'Gửi câu hỏi' })
      expect(screen.getByRole('textbox', { name: 'Câu hỏi về dữ liệu' })).toHaveValue(
        initialQuestion
      )
      expect(screen.getByRole('button', { name: 'Chat mới' })).toBeVisible()
      expect(
        await screen.findByRole('button', { name: 'Số lượng giảng viên là bao nhiêu?' })
      ).toBeVisible()
      expect(screen.queryByRole('link', { name: 'Lịch sử' })).not.toBeInTheDocument()
      expect(screen.queryByText(/64,5%/)).toBeNull()
      expect(calls.some((call) => call.url === '/nlq/ask')).toBe(false)
      fireEvent.click(
        initialQuestion ? send : screen.getByRole('button', { name: suggestedQuestion })
      )
      expect(await screen.findByText('Có 12 bản ghi.')).toBeInTheDocument()
      expect(JSON.parse(String(calls.find((call) => call.url === '/nlq/ask')?.data))).toEqual({
        question: initialQuestion || suggestedQuestion,
        domain: 'hr',
      })
      client.clear()
    }
  )

  it.each([
    {
      shape: 'danh sách theo thực thể',
      options: [
        {
          domain: 'hr',
          entity: 'employee',
          metrics: [
            { metric: 'record_count_by_employee_status', name: 'Phân bổ trạng thái' },
            { metric: 'record_count_by_gender', name: 'Phân bổ theo giới tính' },
          ],
        },
      ],
      metricLabel: 'Phân bổ theo giới tính',
    },
    {
      shape: 'danh sách phẳng từ backend',
      options: [
        { entity: 'employee', metric: 'record_count_by_employee_status' },
        { entity: 'employee', metric: 'record_count_by_gender' },
      ],
      metricLabel: 'Số bản ghi theo giới tính',
    },
  ])(
    'ManagerAnalyticsView tải chỉ số từ $shape và áp dụng bộ lọc',
    async ({ options, metricLabel }) => {
      const calls: InternalAxiosRequestConfig[] = []
      const filteredMetric = {
        dataset_id: 31,
        dataset_name: 'Báo cáo nhân sự',
        domain: 'hr',
        scope: 'nguon-nhan-su',
        gold_snapshot_id: 'gold-1',
        silver_snapshot_id: 'silver-1',
        recipe_version: 'group-counts-v1',
        finished_at: '2026-11-16T01:00:00Z',
        entity: 'employee',
        metric: 'record_count_by_gender',
        dimensions: { gender: 'NU' },
        value: 12,
        unit: 'records',
      }
      http.defaults.adapter = (config) => {
        calls.push(config)
        const items = config.params?.dimension_value === 'NU' ? [filteredMetric] : []
        const data =
          config.url === '/manager/context'
            ? hrContext
            : config.url === '/manager/analysis-options'
              ? options
              : { items, total: items.length, limit: 20, offset: 0 }
        return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
      }

      const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
      render(
        <QueryClientProvider client={client}>
          <ManagerAnalyticsView />
        </QueryClientProvider>
      )

      expect(await screen.findByRole('option', { name: metricLabel })).toBeInTheDocument()
      const metricSelect = screen.getByLabelText('Chỉ số')
      expect(metricSelect).toHaveValue('record_count_by_employee_status')
      fireEvent.change(metricSelect, {
        target: { value: 'record_count_by_gender' },
      })
      fireEvent.change(screen.getByLabelText('Lọc theo giá trị chiều'), {
        target: { value: 'NU' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Lọc' }))

      await waitFor(() =>
        expect(
          calls.some(
            (call) =>
              call.url === '/manager/analytics' &&
              call.params.metric === 'record_count_by_gender' &&
              call.params.dimension_value === 'NU'
          )
        ).toBe(true)
      )
      expect(await screen.findByText('Phân bổ số lượng bản ghi')).toBeInTheDocument()
      expect(screen.getByText('Cơ cấu tỷ lệ')).toBeInTheDocument()
      expect(screen.getByText('12 bản ghi')).toBeInTheDocument()
      client.clear()
    }
  )

  it('ManagerAiView gửi domain tới /nlq/ask và gọi /manager/history + /manager/history/{id}', async () => {
    const calls: InternalAxiosRequestConfig[] = []
    mockSearchParams = new URLSearchParams('tab=history')
    http.defaults.adapter = (config) => {
      calls.push(config)
      const data =
        config.url === '/manager/context'
          ? hrContext
          : config.url === '/manager/history'
            ? {
                items: [
                  {
                    id: 'q-101',
                    question: 'Cơ cấu nhân sự theo trạng thái làm việc hiện tại?',
                    status: 'COMPLETED',
                    domain: 'hr',
                    duration_ms: 1420,
                    row_count: 2,
                    created_at: '2026-11-18T11:00:00Z',
                    error_code: null,
                  },
                ],
                total: 1,
                limit: 20,
                offset: 0,
              }
            : config.url === '/manager/history/q-101'
              ? {
                  id: 'q-101',
                  question: 'Cơ cấu nhân sự theo trạng thái làm việc hiện tại?',
                  status: 'COMPLETED',
                  domain: 'hr',
                  duration_ms: 1420,
                  row_count: 2,
                  created_at: '2026-11-18T11:00:00Z',
                  sql: 'SELECT employee_status, COUNT(*) FROM gold_hr GROUP BY 1',
                  answer: 'Nhân sự chính thức chiếm 290 người.',
                  rows: [{ employee_status: 'CHINH_THUC', total: 290 }],
                }
              : { sql: '', rows: [] }
      return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    render(
      <QueryClientProvider client={client}>
        <ManagerAiView />
      </QueryClientProvider>
    )

    expect(
      await screen.findByText('Cơ cấu nhân sự theo trạng thái làm việc hiện tại?')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }))
    expect(await screen.findByText('Nhân sự chính thức chiếm 290 người.')).toBeInTheDocument()
    expect(screen.queryByText(/SELECT employee_status/)).not.toBeInTheDocument()
    expect(calls.map((c) => c.url)).toEqual(
      expect.arrayContaining(['/manager/history', '/manager/history/q-101'])
    )
    client.clear()
  })
})
