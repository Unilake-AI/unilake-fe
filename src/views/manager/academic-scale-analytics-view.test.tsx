import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { AcademicScaleAnalyticsView } from './academic-scale-analytics-view'

import type { AxiosAdapter } from 'axios'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/manager/academic/scale',
}))

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    client,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  }
}

function makeAcademicContext() {
  return {
    user_id: 30,
    roles: ['ACADEMIC_MANAGER'],
    domains: [{ domain: 'academic', name: 'Đào tạo' }],
    departments: [{ department_id: 2, department_code: 'PDT', department_name: 'Phòng Đào tạo' }],
    default_domain: 'academic',
    needs_department_assignment: false,
    needs_department_configuration: false,
    note: '',
  }
}

describe('AcademicScaleAnalyticsView', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('hiển thị thẻ chỉ số, kết luận theo khoa và theo khóa và bảng chi tiết theo tab có tìm kiếm', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /manager/context': makeAcademicContext(),
        'get /manager/dashboard': {
          domain: 'academic',
          dataset_id: 1,
          data_freshness: '2026-12-09T09:00:00Z',
          filters: [
            {
              key: 'faculty_code',
              label: 'Tất cả khoa',
              options: [
                { value: 'CNTT', label: 'Khoa Công nghệ thông tin' },
                { value: 'KT', label: 'Khoa Kinh tế và Quản trị' },
              ],
            },
          ],
          metrics: [
            {
              metric_key: 'unique_students',
              business_label: 'Tổng sinh viên duy nhất',
              business_definition: 'Tổng sinh viên duy nhất',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.student',
              aggregation_formula: 'COUNT(DISTINCT student_id)',
              supported_filters: ['faculty_code', 'major_code', 'year_label'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 100,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'active_students',
              business_label: 'Sinh viên đang học',
              business_definition: 'Sinh viên đang học',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.student',
              aggregation_formula: 'COUNT(DISTINCT student_id)',
              supported_filters: ['faculty_code', 'major_code', 'year_label'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 100,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'enrolled_students_in_period',
              business_label: 'Sinh viên đăng ký trong kỳ',
              business_definition: 'Sinh viên đăng ký học phần',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.enrollment',
              aggregation_formula: 'COUNT(DISTINCT student_id)',
              supported_filters: ['academic_year', 'semester_code', 'faculty_code'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 100,
              availability_status: 'AVAILABLE',
            },
          ],
          charts: [
            {
              chart_id: 'students_by_faculty',
              label: 'Sinh viên theo khoa',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.student',
              items: [
                { key: 'CNTT', label: 'Khoa Công nghệ thông tin', value: 80 },
                { key: 'KT', label: 'Khoa Kinh tế và Quản trị', value: 20 },
              ],
            },
            {
              chart_id: 'students_by_major',
              label: 'Sinh viên theo ngành',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.student',
              items: [
                { key: '7480201', label: 'Công nghệ thông tin', value: 50 },
                { key: '7480202', label: 'An toàn thông tin', value: 30 },
                { key: '7340101', label: 'Quản trị kinh doanh', value: 20 },
              ],
            },
            {
              chart_id: 'students_by_cohort',
              label: 'Sinh viên theo khóa',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.student',
              items: [{ key: '2026-2027', label: '2026-2027', value: 100 }],
            },
          ],
          note: null,
        },
      }
      return Promise.resolve({
        data: map[key] ?? {},
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }

    http.defaults.adapter = adapter
    renderWithClient(<AcademicScaleAnalyticsView />)

    expect(await screen.findByRole('heading', { name: 'Sinh viên theo khoa' })).toBeInTheDocument()
    expect(screen.getAllByText('Khoa Công nghệ thông tin').length).toBeGreaterThan(0)
    expect(
      screen.getByText(/Mới có 1 khóa .* nên chưa so sánh được giữa các khóa\./)
    ).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Chỉ số quy mô đào tạo' })).toBeInTheDocument()
    expect(screen.getByText('An toàn thông tin')).toBeInTheDocument()

    // Tìm kiếm theo ngành
    fireEvent.change(screen.getByPlaceholderText('Tìm ngành đào tạo…'), {
      target: { value: 'An toàn' },
    })
    expect(screen.getByText('An toàn thông tin')).toBeInTheDocument()
    expect(screen.queryByText('Quản trị kinh doanh')).not.toBeInTheDocument()

    // Chuyển tab Theo khoa
    fireEvent.click(screen.getByRole('button', { name: 'Theo khoa' }))
    expect(within(screen.getByRole('table')).getByText('80')).toBeInTheDocument()
  })

  it('chặn truy cập nếu Manager không thuộc phân hệ Đào tạo', async () => {
    http.defaults.adapter = (config) =>
      Promise.resolve({
        data: {
          user_id: 31,
          roles: ['ADMISSIONS_MANAGER'],
          domains: [{ domain: 'admissions', name: 'Tuyển sinh' }],
          departments: [
            { department_id: 1, department_code: 'PTS', department_name: 'Phòng Tuyển sinh' },
          ],
          default_domain: 'admissions',
          needs_department_assignment: false,
          needs_department_configuration: false,
          note: '',
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })

    renderWithClient(<AcademicScaleAnalyticsView />)
    expect(
      await screen.findByText('Bạn không có quyền truy cập phân hệ Đào tạo')
    ).toBeInTheDocument()
  })
})
