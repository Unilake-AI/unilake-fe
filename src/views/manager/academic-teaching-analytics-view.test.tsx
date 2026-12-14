import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { AcademicTeachingAnalyticsView } from './academic-teaching-analytics-view'

import type { AxiosAdapter } from 'axios'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/manager/academic/teaching',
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

describe('AcademicTeachingAnalyticsView', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('hiển thị 4 KPI, bảng học phần, tab Lớp học phần và tab Phân bổ giảng viên từ API thật', async () => {
    const sectionFilters: unknown[] = []
    const adapter: AxiosAdapter = (config) => {
      if (config.url === '/manager/academic/teaching/sections') sectionFilters.push(config.params)
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /manager/context': makeAcademicContext(),
        'get /manager/dashboard': {
          domain: 'academic',
          dataset_id: 1,
          data_freshness: '2026-12-09T09:00:00Z',
          filters: [
            {
              key: 'academic_year',
              label: 'Năm học',
              options: [{ value: '2026-2027', label: '2026-2027' }],
            },
            {
              key: 'semester_code',
              label: 'Học kỳ',
              options: [{ value: 'HK1', label: 'HK1' }],
            },
            {
              key: 'faculty_code',
              label: 'Khoa',
              options: [
                { value: 'CNTT', label: 'Công nghệ thông tin', count: 80, class_count: 12 },
                { value: 'KT', label: 'Kinh tế', count: 20, class_count: 12 },
              ],
            },
          ],
          metrics: [
            {
              metric_key: 'total_classes',
              business_label: 'Tổng lớp học phần',
              business_definition: 'Số lớp học phần',
              counting_unit: 'class',
              unit_label: 'lớp',
              data_source: 'app.class',
              aggregation_formula: 'COUNT(*)',
              supported_filters: ['academic_year', 'semester_code'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 24,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'total_enrollments',
              business_label: 'Tổng lượt đăng ký học phần',
              business_definition: 'Tổng lượt đăng ký',
              counting_unit: 'enrollment',
              unit_label: 'lượt',
              data_source: 'app.enrollment',
              aggregation_formula: 'COUNT(*)',
              supported_filters: ['academic_year', 'semester_code'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 300,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'enrolled_students_in_period',
              business_label: 'Sinh viên đăng ký duy nhất',
              business_definition: 'Số sinh viên duy nhất',
              counting_unit: 'student',
              unit_label: 'người',
              data_source: 'app.enrollment',
              aggregation_formula: 'COUNT(DISTINCT student_id)',
              supported_filters: ['academic_year', 'semester_code'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 100,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'unassigned_sections',
              business_label: 'Lớp chưa phân công',
              business_definition: 'Số lớp chưa phân công giảng viên',
              counting_unit: 'class',
              unit_label: 'lớp',
              data_source: 'app.class',
              aggregation_formula: 'COUNT(*)',
              supported_filters: ['academic_year', 'semester_code'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 2,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'assigned_lecturers_count',
              business_label: 'Giảng viên được phân công',
              business_definition: 'Số giảng viên duy nhất',
              counting_unit: 'lecturer',
              unit_label: 'giảng viên',
              data_source: 'app.teaching_assignment',
              aggregation_formula: 'COUNT(DISTINCT lecturer_id)',
              supported_filters: ['academic_year', 'semester_code'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 8,
              availability_status: 'AVAILABLE',
            },
          ],
          charts: [
            {
              chart_id: 'classes_by_semester',
              label: 'Lớp học phần theo học kỳ',
              counting_unit: 'class',
              unit_label: 'lớp',
              data_source: 'app.class',
              items: [
                {
                  key: 'HK1',
                  label: 'HK1 (2026-2027)',
                  value: 24,
                  extra: { academic_year: '2026-2027' },
                },
                {
                  key: 'HK2-2526',
                  label: 'HK2',
                  value: 20,
                  extra: { academic_year: '2025-2026' },
                },
              ],
            },
            {
              chart_id: 'classes_by_faculty',
              label: 'Lớp học phần theo khoa',
              counting_unit: 'class',
              unit_label: 'lớp',
              data_source: 'app.class',
              items: [
                { key: 'CNTT', label: 'Công nghệ thông tin', value: 12 },
                { key: 'KT', label: 'Kinh tế', value: 12 },
              ],
            },
            {
              chart_id: 'enrollments_by_faculty',
              label: 'Lượt đăng ký theo khoa',
              counting_unit: 'enrollment',
              unit_label: 'lượt',
              data_source: 'app.enrollment',
              items: [
                { key: 'CNTT', label: 'Công nghệ thông tin', value: 156 },
                { key: 'KT', label: 'Kinh tế', value: 144 },
              ],
            },
          ],
          note: null,
        },
        'get /manager/academic/teaching/courses': {
          items: [
            {
              course_code: 'IT101',
              course_name: 'Nhập môn lập trình',
              section_count: 6,
              enrollment_count: 120,
              unique_students: 118,
            },
          ],
          total: 1,
          limit: 15,
          offset: 0,
        },
        'get /manager/academic/teaching/sections': {
          items: [
            {
              class_id: 1,
              class_code: 'IT101-01',
              course_code: 'IT101',
              course_name: 'Nhập môn lập trình',
              faculty_code: 'CNTT',
              faculty_name: 'Công nghệ thông tin',
              lecturer_name: null,
              enrolled_count: 35,
              max_capacity: 40,
              semester_label: 'HK1',
              academic_year: '2026-2027',
              class_status: 'OPEN',
            },
          ],
          total: 1,
          limit: 15,
          offset: 0,
        },
        'get /manager/academic/teaching/lecturers': {
          assigned_lecturers_count: 8,
          items: [
            {
              lecturer_id: 10,
              employee_code: 'GV001',
              lecturer_name: 'Nguyễn Văn An',
              classes_count: 4,
              assigned_enrollments_count: 95,
              faculties: ['Công nghệ thông tin'],
            },
          ],
          total: 1,
          limit: 15,
          offset: 0,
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
    renderWithClient(<AcademicTeachingAnalyticsView />)

    const kpis = await screen.findByRole('group', { name: 'Chỉ số giảng dạy' })
    expect(within(kpis).getByText('Lượt đăng ký')).toBeInTheDocument()
    expect(screen.getByText('300')).toBeInTheDocument()
    expect(within(kpis).getByText('100 sinh viên đăng ký')).toBeInTheDocument()
    expect(screen.getByText('12,5')).toBeInTheDocument()
    expect(screen.getByText('HK2 · 2025-2026: 20 lớp. HK1 (2026-2027): 24 lớp')).toBeInTheDocument()
    expect(await screen.findByText('Nhập môn lập trình')).toBeInTheDocument()

    const facultyFilters = screen.getByRole('list', { name: 'Lọc theo nhóm' })
    fireEvent.click(within(facultyFilters).getByRole('button', { name: 'Công nghệ thông tin' }))
    await waitFor(() =>
      expect(sectionFilters).toContainEqual(expect.objectContaining({ faculty_code: 'CNTT' }))
    )
    expect(await screen.findByText('IT101-01')).toBeInTheDocument()
    expect(screen.getByText('Chưa phân công')).toBeInTheDocument()

    // Chuyển sang tab Phân bổ giảng viên
    fireEvent.click(screen.getByRole('button', { name: 'Phân bổ giảng viên' }))
    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument()
    expect(screen.getByText('8 giảng viên')).toBeInTheDocument()
    expect(screen.getByText('2 lớp')).toBeInTheDocument()
  })

  it('không chia cho 0 khi total_classes = 0 và hiển thị trạng thái Chưa đánh giá cho sĩ số trung bình', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /manager/context': makeAcademicContext(),
        'get /manager/dashboard': {
          domain: 'academic',
          dataset_id: 1,
          data_freshness: null,
          filters: [],
          metrics: [
            {
              metric_key: 'total_classes',
              business_label: 'Tổng lớp học phần',
              business_definition: '',
              counting_unit: 'class',
              unit_label: 'lớp',
              data_source: 'app.class',
              aggregation_formula: 'COUNT(*)',
              supported_filters: [],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 0,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'total_enrollments',
              business_label: 'Tổng lượt đăng ký học phần',
              business_definition: '',
              counting_unit: 'enrollment',
              unit_label: 'lượt',
              data_source: 'app.enrollment',
              aggregation_formula: 'COUNT(*)',
              supported_filters: [],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 0,
              availability_status: 'AVAILABLE',
            },
          ],
          charts: [],
          note: null,
        },
        'get /manager/academic/teaching/courses': {
          items: [],
          total: 0,
          limit: 15,
          offset: 0,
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
    renderWithClient(<AcademicTeachingAnalyticsView />)

    const kpis = await screen.findByRole('group', { name: 'Chỉ số giảng dạy' })
    expect(within(kpis).getByText('Sĩ số trung bình')).toBeInTheDocument()
    expect(within(kpis).getAllByText('—').length).toBeGreaterThan(0)
    expect(screen.queryByText('NaN')).not.toBeInTheDocument()
    expect(screen.queryByText('Infinity')).not.toBeInTheDocument()
  })

  it('so sĩ số với sức chứa: KPI lấp đầy, phân bố, lớp cần chú ý, đi sâu tới danh sách lớp', async () => {
    const sectionFilters: Record<string, unknown>[] = []
    const cls = (code: string, enrolled: number, cap: number) => ({
      class_id: code.length * 100 + enrolled,
      class_code: code,
      course_code: 'IT101',
      course_name: 'Nhập môn lập trình',
      faculty_code: 'CNTT',
      faculty_name: 'Công nghệ thông tin',
      lecturer_name: 'Nguyễn Văn An',
      enrolled_count: enrolled,
      max_capacity: cap,
      semester_label: 'HK1',
      academic_year: '2026-2027',
      class_status: 'OPEN',
      fill_rate: Math.round((enrolled * 1000) / cap) / 10,
    })
    const attention = [
      cls('IT101-09', 44, 40),
      ...Array.from({ length: 9 }, (_, i) => cls(`IT101-0${i}`, 10 + i, 40)),
    ]
    http.defaults.adapter = (config) => {
      if (config.url === '/manager/academic/teaching/sections')
        sectionFilters.push(config.params as Record<string, unknown>)
      const map: Record<string, unknown> = {
        'get /manager/context': makeAcademicContext(),
        'get /manager/dashboard': { domain: 'academic', metrics: [], charts: [], filters: [] },
        'get /manager/academic/teaching/courses': { items: [], total: 0, limit: 15, offset: 0 },
        'get /manager/academic/teaching/sections': {
          items: attention.slice(0, 1),
          total: 1,
          limit: 15,
          offset: 0,
          fill_summary: {
            low_threshold: 50,
            full_threshold: 90,
            class_count: 15,
            no_capacity_count: 1,
            enrolled_total: 300,
            capacity_total: 560,
            avg_fill_rate: 53.6,
            low_count: 12,
            mid_count: 1,
            full_count: 0,
            over_count: 1,
            attention,
            attention_total: 13,
          },
        },
      }
      return Promise.resolve({
        data: map[`${config.method} ${config.url}`] ?? {},
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }
    renderWithClient(<AcademicTeachingAnalyticsView />)

    const block = await screen.findByTestId('class-fill-block')
    expect(
      within(block).getByText(
        '1 lớp vượt sức chứa, 12/14 lớp lấp dưới 50%. Trung bình lấp 53,6% (300/560 chỗ).'
      )
    ).toBeVisible()
    expect(screen.getByText('300/560 chỗ • 12 lớp vắng')).toBeInTheDocument()
    const list = within(block).getByTestId('fill-attention-list')
    const rows = within(list).getAllByRole('button')
    expect(rows).toHaveLength(5)
    expect(within(list).getAllByRole('row')[1]).toHaveTextContent('IT101-09Nguyễn Văn An44/40110%')
    expect(within(block).getByText(/và 8 lớp khác/)).toBeVisible()
    expect(within(block).getByRole('button', { name: /Vượt sức chứa\s*1 lớp/ })).toBeEnabled()
    expect(within(block).getByText(/1 lớp chưa khai báo sức chứa/)).toBeVisible()

    // Bấm lớp cần chú ý: mở tab Lớp học phần, tìm đúng lớp đó.
    fireEvent.click(rows[0]!)
    await waitFor(() =>
      expect(sectionFilters).toContainEqual(expect.objectContaining({ search: 'IT101-09' }))
    )

    expect(await screen.findByRole('columnheader', { name: 'Lấp đầy' })).toBeInTheDocument()
    expect(screen.getAllByText('110%').length).toBeGreaterThan(0)

    // Lọc theo mức lấp đầy ở danh sách lớp.
    fireEvent.change(screen.getByLabelText('Mức lấp đầy'), { target: { value: 'low' } })
    await waitFor(() =>
      expect(sectionFilters).toContainEqual(expect.objectContaining({ fill_band: 'low' }))
    )
  })

  it('chặn truy cập nếu Manager không thuộc phân hệ Đào tạo', async () => {
    http.defaults.adapter = (config) =>
      Promise.resolve({
        data: {
          user_id: 31,
          roles: ['HR_MANAGER'],
          domains: [{ domain: 'hr', name: 'Nhân sự' }],
          departments: [
            { department_id: 3, department_code: 'PNS', department_name: 'Phòng Nhân sự' },
          ],
          default_domain: 'hr',
          needs_department_assignment: false,
          needs_department_configuration: false,
          note: '',
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })

    renderWithClient(<AcademicTeachingAnalyticsView />)
    expect(
      await screen.findByText('Bạn không có quyền truy cập phân hệ Đào tạo')
    ).toBeInTheDocument()
  })
})
