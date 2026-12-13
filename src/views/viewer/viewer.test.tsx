import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import { DOMAIN_STORAGE_KEY } from '@/config/domains'
import { DomainProvider } from '@/hooks/use-domain'

import { ViewerDomainsView } from './viewer-domains-view'
import { ViewerOverviewView } from './viewer-overview-view'

import type { InternalAxiosRequestConfig } from 'axios'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('domain=academic'),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

const originalAdapter = http.defaults.adapter

const mockContext = {
  user_id: 99,
  username: 'executive_user',
  full_name: 'Người xem điều hành',
  roles: ['VIEWER'],
  domains: [
    { domain: 'academic', name: 'Đào tạo' },
    { domain: 'hr', name: 'Nhân sự' },
    { domain: 'admissions', name: 'Tuyển sinh' },
  ],
}

const publication = (total: number, current: number, withoutScope = 0) => ({
  total,
  current,
  not_current: total - current,
  datasets_without_scope: withoutScope,
  gold_job_failed: 0,
  sync_failed: 0,
})
const mockOverview = {
  summary: { datasets: 12, sources: 18, ready_domains: 1 },
  domains: [
    {
      domain: 'academic',
      name: 'Đào tạo',
      status: 'READY',
      datasets: 5,
      sources: publication(8, 8),
      last_published_at: '2026-11-18T10:00:00Z',
    },
    {
      domain: 'hr',
      name: 'Nhân sự',
      status: 'PARTIAL',
      datasets: 4,
      sources: publication(6, 6, 1),
      last_published_at: '2026-11-17T08:00:00Z',
    },
    {
      domain: 'admissions',
      name: 'Tuyển sinh',
      status: 'PENDING',
      datasets: 3,
      sources: publication(4, 0),
      last_published_at: null,
    },
  ],
}

const mockQualityOverview = {
  quality: { total: 6, assigned: 2, pending_verification: 1, verified: 3 },
  publication: {
    ...publication(18, 14),
    datasets_without_scope: 1,
    gold_job_failed: 1,
    sync_failed: 0,
  },
  freshness: {
    academic: '2026-11-18T10:00:00Z',
    hr: '2026-11-17T08:00:00Z',
    admissions: null,
  },
}

const mockIssues = {
  items: [
    {
      issue_id: 'ISSUE-101',
      dataset_id: 1,
      dataset_name: 'Dữ liệu sinh viên',
      department_id: 10,
      department_name: 'Phòng Đào tạo',
      domain: 'academic',
      status: 'ASSIGNED',
      created_at: '2026-11-18T09:00:00Z',
      updated_at: '2026-11-18T09:00:00Z',
    },
  ],
  total: 1,
  limit: 10,
  offset: 0,
}

const mockDomainOverviewAcademic = {
  ...mockOverview.domains[0],
  published_entities: ['import_academic_major_v2'],
  published_metrics: ['record_count', 'record_count_by_faculty_code', 'record_count_by_program_id'],
  highlight_metric: {
    dataset_id: 1,
    scope: 'academic_core',
    entity: 'student',
    value: 14250,
    unit: 'records',
  },
  message: null,
}

const mockDomainAnalytics = {
  items: [
    {
      dataset_id: 1,
      dataset_name: 'Hồ sơ sinh viên',
      domain: 'academic',
      scope: 'academic_scope',
      entity: 'import_academic_major_v2',
      metric: 'record_count',
      dimensions: { program: 'Chính quy' },
      value: 12500,
      unit: 'records',
      finished_at: '2026-11-18T10:00:00Z',
    },
    {
      dataset_id: 1,
      dataset_name: 'Hồ sơ sinh viên',
      domain: 'academic',
      scope: 'academic_scope',
      entity: 'import_academic_major_v2',
      metric: 'record_count',
      dimensions: { program: 'Chất lượng cao' },
      value: 0,
      unit: 'records',
      finished_at: '2026-11-18T10:00:00Z',
    },
  ],
  total: 2,
  limit: 20,
  offset: 0,
}

const mockDatasets = {
  items: [
    {
      dataset_id: 1,
      dataset_name: 'Bộ dữ liệu sinh viên',
      domain: 'academic',
      department_name: 'Phòng Đào tạo',
      department_id: 10,
      description: 'Toàn bộ sinh viên đang theo học',
      layer: 'BRONZE',
      last_published_at: '2026-11-18T10:00:00Z',
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-18T10:00:00Z',
    },
  ],
  total: 1,
  limit: 10,
  offset: 0,
}

const mockDatasetDetail = {
  dataset_id: 1,
  dataset_name: 'Bộ dữ liệu sinh viên',
  domain: 'academic',
  department_name: 'Phòng Đào tạo',
  department_id: 10,
  description: 'Toàn bộ sinh viên đang theo học',
  layer: 'BRONZE',
  dataset_code: 'SV',
  last_published_at: '2026-11-18T10:00:00Z',
  tables: [
    {
      name: 'dim_student',
      columns: [
        {
          name: 'student_id',
          data_type: 'varchar',
          nullable: false,
          description: 'Mã số sinh viên',
        },
        { name: 'full_name', data_type: 'varchar', nullable: false, description: 'Họ và tên' },
      ],
    },
  ],
}

const metric = (metric_key: string, business_label: string, value: number, unit_label = '') => ({
  metric_key,
  business_label,
  business_definition: `Định nghĩa ${business_label}`,
  counting_unit: '',
  unit_label,
  data_source: '',
  aggregation_formula: '',
  supported_filters: [],
  required_permissions: [],
  value,
  availability_status: 'AVAILABLE',
})

const mockDashboards: Record<string, unknown> = {
  admissions: {
    domain: 'admissions',
    dataset_id: null,
    data_freshness: '2026-11-18T10:00:00Z',
    filters: [],
    metrics: [
      metric('total_applications', 'Hồ sơ xét tuyển', 180, 'hồ sơ'),
      metric('admitted_count', 'Trúng tuyển', 87, 'hồ sơ'),
      metric('confirmed_count', 'Xác nhận nhập học', 54, 'hồ sơ'),
      metric('acceptance_rate', 'Tỷ lệ trúng tuyển', 63.97, '%'),
    ],
    charts: [],
    selected_year: '2026-2027',
    admission_years: [
      { year_label: '2025-2026', applications: 175, decided: 175, admitted: 113, confirmed: 85 },
      { year_label: '2026-2027', applications: 180, decided: 136, admitted: 87, confirmed: 54 },
    ],
  },
  academic: {
    domain: 'academic',
    dataset_id: null,
    data_freshness: '2026-11-18T10:00:00Z',
    filters: [
      {
        key: 'academic_year',
        label: 'Năm học',
        options: [{ value: '2025-2026', label: '2025-2026' }],
      },
    ],
    metrics: [
      metric('active_students', 'Sinh viên đang học', 4321, 'sinh viên'),
      metric('total_classes', 'Lớp học phần', 24, 'lớp'),
      metric('pass_rate', 'Tỷ lệ học phần đạt', 91.5, '%'),
      metric('grade_completion_rate', 'Tiến độ có kết quả', 100, '%'),
      metric('total_programs', 'Chương trình đào tạo', 28, 'chương trình'),
    ],
    charts: [
      {
        chart_id: 'students_by_faculty',
        label: 'Sinh viên theo khoa',
        counting_unit: '',
        unit_label: 'sinh viên',
        data_source: '',
        items: [{ key: 'CNTT', label: 'Khoa CNTT', value: 2000 }],
      },
    ],
  },
  hr: {
    domain: 'hr',
    dataset_id: null,
    data_freshness: '2026-11-17T08:00:00Z',
    filters: [],
    metrics: [
      metric('active_employees', 'Nhân sự đang công tác', 95, 'người'),
      metric('total_lecturers', 'Giảng viên', 37, 'người'),
      metric('unique_employees', 'Tổng nhân sự', 115, 'người'),
      metric('total_departments', 'Đơn vị công tác', 3, 'đơn vị'),
    ],
    charts: [
      {
        chart_id: 'employees_by_department',
        label: 'Nhân sự theo đơn vị hiện hành',
        counting_unit: '',
        unit_label: 'người',
        data_source: '',
        items: [{ key: 'PDT', label: 'Phòng Đào tạo', value: 50 }],
      },
      {
        chart_id: 'lecturers_by_academic_degree',
        label: 'Phân bố học vị giảng viên',
        counting_unit: '',
        unit_label: 'giảng viên',
        data_source: '',
        items: [
          { key: 'PHD', label: 'Ph.D.', value: 27 },
          { key: 'MSC', label: 'M.Sc.', value: 10 },
        ],
      },
    ],
  },
}

function setupAdapter() {
  const calls: InternalAxiosRequestConfig[] = []
  http.defaults.adapter = (config) => {
    calls.push(config)
    const url = config.url ?? ''
    let data: unknown = {}

    if (url === '/viewer/context') data = mockContext
    else if (url === '/viewer/overview') data = mockOverview
    else if (url === '/viewer/quality/overview') data = mockQualityOverview
    else if (url === '/viewer/quality/issues') data = mockIssues
    else if (url.endsWith('/dashboard')) data = mockDashboards[url.split('/')[3] ?? '']
    else if (url.includes('/viewer/domains/academic/overview')) data = mockDomainOverviewAcademic
    else if (url.includes('/viewer/domains/academic/analytics')) data = mockDomainAnalytics
    else if (url === '/viewer/datasets') data = mockDatasets
    else if (url === '/viewer/datasets/1') data = mockDatasetDetail

    return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
  }
  return calls
}

afterEach(() => {
  http.defaults.adapter = originalAdapter
})

describe('Viewer UI & API Suite', () => {
  it('hiển thị đầy đủ tổng quan điều hành toàn trường với các số liệu từ API', async () => {
    const calls = setupAdapter()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={client}>
        <ViewerOverviewView />
      </QueryClientProvider>
    )

    expect(await screen.findByText('Tổng quan điều hành toàn trường')).toBeInTheDocument()

    // Hàng KPI toàn trường gom từ ba phân hệ, không phải số liệu pipeline
    const kpis = await screen.findByRole('group', { name: 'Chỉ số toàn trường' })
    expect(await within(kpis).findByText('4.321')).toBeInTheDocument()
    expect(within(kpis).getByText('91,5%')).toBeInTheDocument()
    expect(await within(kpis).findByText('Hồ sơ xét tuyển 2026-2027')).toBeInTheDocument()
    expect(within(kpis).getByText('+2,9% so với 2025-2026')).toBeInTheDocument()
    expect(within(kpis).getByText('62,1% số trúng tuyển')).toBeInTheDocument()
    expect(await within(kpis).findByText('trong 115 hồ sơ')).toBeInTheDocument()
    expect(within(kpis).getByText('73% có học vị tiến sĩ')).toBeInTheDocument()

    // Biểu đồ chính toàn trường
    for (const title of [
      'Tuyển sinh qua các năm',
      'Sinh viên theo khoa',
      'Nhân sự theo đơn vị',
      'Phân bố học vị giảng viên',
    ]) {
      expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    }
    expect(screen.queryByText(/Gold/)).not.toBeInTheDocument()

    // Độ tin cậy số liệu, diễn đạt theo nghiệp vụ
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
    expect(screen.getByText('14 / 18')).toBeInTheDocument()
    expect(screen.getByText('Nguồn đang gặp sự cố cập nhật')).toBeInTheDocument()

    // Yêu cầu sửa dữ liệu hiện tên bộ dữ liệu và phòng ban thay cho mã
    expect(await screen.findByText('Dữ liệu sinh viên')).toBeInTheDocument()
    const issueRow = screen.getByText('Dữ liệu sinh viên').parentElement!
    expect(within(issueRow).getByText('Phòng Đào tạo')).toBeInTheDocument()
    expect(screen.queryByText(/ISSUE-101/)).not.toBeInTheDocument()

    // Kiểm tra API đã được gọi đúng đường dẫn
    expect(calls.some((c) => c.url === '/viewer/context')).toBe(true)
    expect(calls.some((c) => c.url === '/viewer/overview')).toBe(true)
    expect(calls.some((c) => c.url === '/viewer/quality/overview')).toBe(true)
    expect(calls.some((c) => c.url === '/viewer/quality/issues')).toBe(true)
    for (const domain of ['admissions', 'academic', 'hr']) {
      expect(calls.some((c) => c.url === `/viewer/domains/${domain}/dashboard`)).toBe(true)
    }
  })

  it('hiển thị chỉ số nghiệp vụ toàn trường của phân hệ và xem chi tiết dataset', async () => {
    const calls = setupAdapter()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={client}>
        <ViewerDomainsView />
      </QueryClientProvider>
    )

    // Tiêu đề phân hệ
    expect(await screen.findByRole('heading', { name: 'Dashboard Đào tạo' })).toBeInTheDocument()

    // Chỉ số nghiệp vụ, chỉ số phụ, biểu đồ và bộ lọc lấy từ API toàn trường
    expect(await screen.findByText('4.321')).toBeInTheDocument()
    expect(screen.getByText('Chương trình đào tạo')).toBeInTheDocument()
    expect(screen.getByText('Sinh viên theo khoa')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Năm học' }), {
      target: { value: '2025-2026' },
    })
    await waitFor(() =>
      expect(calls).toContainEqual(
        expect.objectContaining({
          url: '/viewer/domains/academic/dashboard',
          params: { academic_year: '2025-2026' },
        })
      )
    )
    // Số bản ghi kỹ thuật không còn được gọi là "chỉ số nổi bật"
    expect(screen.queryByText(/Chỉ số nổi bật/)).not.toBeInTheDocument()

    // Analytics data
    expect(await screen.findByText('Chương trình · Chính quy')).toBeInTheDocument()
    expect(screen.getByText('12.500')).toBeInTheDocument()
    const emptyGroup = screen.getByText('Chương trình · Chất lượng cao').closest('tr, li')!
    expect(within(emptyGroup as HTMLElement).getByText('0')).toBeInTheDocument()
    expect(calls.find((c) => c.url?.endsWith('/analytics'))?.params.entity).toBeUndefined()

    // Metadata dataset
    expect(screen.getByText('Bộ dữ liệu sinh viên')).toBeInTheDocument()

    // Click xem bảng & cột
    const detailBtn = screen.getByRole('button', { name: /Xem bảng & cột/i })
    fireEvent.click(detailBtn)

    // Drawer xuất hiện và gọi API dataset detail
    expect(await screen.findByText('dim_student')).toBeInTheDocument()
    expect(screen.getByText('student_id')).toBeInTheDocument()
    expect(screen.getByText('Họ và tên')).toBeInTheDocument()

    expect(calls.some((c) => c.url === '/viewer/datasets/1')).toBe(true)
  })

  it('ưu tiên phân hệ trên đường dẫn và bỏ bộ lọc nhóm khi đổi chỉ số', async () => {
    const calls = setupAdapter()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    sessionStorage.setItem(DOMAIN_STORAGE_KEY, 'admissions')

    try {
      render(
        <QueryClientProvider client={client}>
          <DomainProvider>
            <ViewerDomainsView />
          </DomainProvider>
        </QueryClientProvider>
      )
      expect(await screen.findByRole('heading', { name: 'Dashboard Đào tạo' })).toBeInTheDocument()
      const metric = screen.getByRole('combobox', { name: 'Chỉ số' })
      expect(
        await screen.findByRole('option', { name: 'Theo chương trình đào tạo' })
      ).toBeInTheDocument()
      fireEvent.change(metric, { target: { value: 'record_count_by_program_id' } })
      fireEvent.change(screen.getByRole('searchbox', { name: 'Nhóm' }), {
        target: { value: 'Chính quy' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
      await waitFor(() =>
        expect(calls).toContainEqual(
          expect.objectContaining({
            params: expect.objectContaining({ dimension_value: 'Chính quy' }),
          })
        )
      )
      client.removeQueries({
        queryKey: ['viewer', 'domains', 'academic', 'analytics', '', 'record_count', '', 0],
        exact: true,
      })
      const previousLength = calls.length
      fireEvent.change(metric, { target: { value: 'record_count' } })
      expect(screen.queryByRole('searchbox', { name: 'Nhóm' })).not.toBeInTheDocument()
      await waitFor(() =>
        expect(calls.slice(previousLength)).toContainEqual(
          expect.objectContaining({
            url: '/viewer/domains/academic/analytics',
            params: expect.objectContaining({ metric: 'record_count', dimension_value: undefined }),
          })
        )
      )
    } finally {
      client.clear()
      sessionStorage.removeItem(DOMAIN_STORAGE_KEY)
    }
  })

  it('thay đổi giao diện khi chuyển đổi phân hệ (Đào tạo / Nhân sự / Tuyển sinh)', async () => {
    setupAdapter()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={client}>
        <DomainProvider>
          <ViewerOverviewView />
        </DomainProvider>
      </QueryClientProvider>
    )

    expect(await screen.findByText('Tổng quan điều hành toàn trường')).toBeInTheDocument()

    // Click vào nút chuyển phân hệ "Đào tạo" trên thanh phân hệ
    const academicBtns = screen.getAllByRole('button', { name: /Đào tạo/i })
    if (academicBtns[0]) {
      fireEvent.click(academicBtns[0])
    }

    // Tiêu đề thay đổi sang phân hệ Đào tạo
    expect(await screen.findByText('Tổng quan phân hệ Đào tạo')).toBeInTheDocument()

    // Chọn một phân hệ: hiện chỉ số và biểu đồ của phân hệ đó thay cho tổng quan toàn trường
    expect(
      await screen.findByRole('heading', { name: 'Chỉ số Đào tạo toàn trường' })
    ).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Chỉ số toàn trường' })).not.toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Chỉ số Đào tạo' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Chỉ số Nhân sự' })).not.toBeInTheDocument()
  })
})
