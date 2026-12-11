import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import { getManagerNavGroups } from '@/components/layout/manager-workspace-layout'

import { ManagerAnalyticsWorkspace } from './manager-analytics-workspace'
import { ManagerDashboardView } from './manager-dashboard-view'
import { ManagerSupervisionView } from './manager-supervision-view'

import type { AxiosAdapter } from 'axios'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/manager',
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

describe('Manager Workspace Analytics & Supervision', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('tạo đúng Sidebar 3 nhóm theo từng Manager role và chỉ hiện Phê duyệt quy tắc khi có grant', () => {
    const acGroups = getManagerNavGroups('ACADEMIC_MANAGER', {
      hasGovernanceGrant: false,
      aiConfigured: false,
    })
    expect(acGroups[1]?.items.map((i) => i.href)).toEqual([
      '/manager/academic/scale',
      '/manager/academic/curriculum',
      '/manager/academic/teaching',
      '/manager/academic/grades',
    ])
    expect(acGroups[0]?.items.find((i) => i.href === '/manager/ask')?.badge).toBe('Chưa sẵn sàng')
    expect(acGroups[2]?.items.some((i) => i.href === '/manager/review-queue')).toBe(false)

    const admGroups = getManagerNavGroups('ADMISSIONS_MANAGER', {
      hasGovernanceGrant: true,
      aiConfigured: true,
    })
    expect(admGroups[1]?.items.map((i) => i.href)).toEqual([
      '/manager/admissions/analytics',
      '/manager/admissions/results',
      '/manager/admissions/enrollment',
    ])
    expect(admGroups[2]?.items.some((i) => i.href === '/manager/review-queue')).toBe(true)

    const hrGroups = getManagerNavGroups('HR_MANAGER', { hasGovernanceGrant: false })
    expect(hrGroups[1]?.items.map((i) => i.href)).toEqual([
      '/manager/hr/structure',
      '/manager/hr/lecturers',
      '/manager/hr/qualifications',
      '/manager/hr/assignments',
    ])
  })

  it('Trưởng phòng Đào tạo thấy trang tổng quan kết quả học tập, chưa có dữ liệu thì báo rõ', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /manager/context': {
          user_id: 30,
          roles: ['ACADEMIC_MANAGER'],
          domains: [{ domain: 'academic', name: 'Đào tạo' }],
          departments: [
            { department_id: 2, department_code: 'PDT', department_name: 'Phòng Đào tạo' },
          ],
          default_domain: 'academic',
          needs_department_assignment: false,
          needs_department_configuration: false,
          note: '',
        },
        'get /manager/dashboard': {
          domain: 'academic',
          dataset_id: 1,
          data_freshness: '2026-12-09T09:00:00Z',
          filters: [
            { key: 'semester_code', label: 'Học kỳ', options: [{ value: 'HK1', label: 'HK1' }] },
          ],
          metrics: [
            {
              metric_key: 'active_students',
              business_label: 'Sinh viên đang học',
              business_definition: 'COUNT(DISTINCT student_id)',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.student',
              aggregation_formula: 'COUNT(DISTINCT student_id)',
              supported_filters: ['semester_code'],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 0,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'total_classes',
              business_label: 'Số lớp học phần',
              business_definition: '',
              counting_unit: 'class',
              unit_label: 'lớp',
              data_source: 'app.class',
              aggregation_formula: 'COUNT(DISTINCT class_id)',
              supported_filters: [],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: 12,
              availability_status: 'AVAILABLE',
            },
            {
              metric_key: 'pass_rate',
              business_label: 'Tỷ lệ đạt',
              business_definition: '',
              counting_unit: 'percentage',
              unit_label: '%',
              data_source: 'app.enrollment_grade',
              aggregation_formula: '',
              supported_filters: [],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: null,
              availability_status: 'NOT_EVALUATED',
            },
            {
              metric_key: 'grade_completion_rate',
              business_label: 'Tiến độ cập nhật kết quả',
              business_definition: '',
              counting_unit: 'percentage',
              unit_label: '%',
              data_source: 'app.enrollment_grade',
              aggregation_formula: '',
              supported_filters: [],
              required_permissions: ['ACADEMIC_MANAGER'],
              value: null,
              availability_status: 'NO_DATA',
            },
          ],
          charts: [
            {
              chart_id: 'students_by_faculty',
              label: 'Sinh viên theo khoa',
              counting_unit: 'student',
              unit_label: 'sinh viên',
              data_source: 'app.student',
              items: [{ key: 'CNTT', label: 'CNTT', value: 120 }],
            },
          ],
        },
        'get /manager/quality/datasets': { items: [], total: 0, note: '' },
        'get /manager/issues/stats': { assigned: 2, pending_verification: 1, verified: 3 },
        'get /manager/academic/course-results': {
          periods: [],
          period: null,
          previous_period: null,
          alert_failure_rate: 25,
          completion_target: 90,
          published_at: null,
          summary: null,
          previous_summary: null,
          courses: [],
          classes: [],
        },
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderWithClient(<ManagerDashboardView />)
    try {
      // Trưởng phòng Đào tạo dùng trang tổng quan theo kết quả học tập đã công bố.
      expect(await screen.findByTestId('academic-overview')).toBeInTheDocument()
      expect(screen.getByText('Tổng quan đào tạo')).toBeInTheDocument()
      expect(await screen.findByText(/Chưa có kết quả học tập đã công bố/)).toBeVisible()
    } finally {
      client.clear()
    }
  })

  it('Giám sát dữ liệu: kết luận trước, chỉ nêu bộ cần xử lý, bảng dùng lời thường', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /manager/context': {
          user_id: 31,
          roles: ['ADMISSIONS_MANAGER'],
          domains: [{ domain: 'admissions', name: 'Tuyển sinh' }],
          departments: [
            { department_id: 3, department_code: 'PTS', department_name: 'Phòng Tuyển sinh' },
          ],
          default_domain: 'admissions',
          needs_department_assignment: false,
          needs_department_configuration: false,
          note: '',
        },
        'get /manager/quality/datasets': {
          items: [
            {
              dataset_id: 5,
              dataset_code: 'adm_2026',
              dataset_name: 'Hồ sơ tuyển sinh 2026',
              domain: 'admissions',
              evaluated_records: 20,
              valid_records: 18,
              invalid_records: 2,
              quarantined_records: 2,
              open_issues: 1,
              verified_issues: 4,
              last_evaluation_time: '2026-12-09T08:00:00Z',
              publication_status: 'PUBLISHED',
              gold_sync_status: 'PENDING_GOLD',
              gold_updated: false,
              stale_after_days: 30,
              days_since_evaluation: 2,
              is_stale: false,
            },
            {
              dataset_id: 6,
              dataset_code: 'adm_nganh',
              dataset_name: 'Danh mục ngành',
              domain: 'admissions',
              evaluated_records: 3,
              valid_records: 3,
              invalid_records: 0,
              quarantined_records: 0,
              open_issues: 0,
              verified_issues: 0,
              last_evaluation_time: '2026-12-11T08:00:00Z',
              publication_status: 'PUBLISHED',
              gold_sync_status: 'GOLD_UPDATED',
              gold_updated: true,
              stale_after_days: 180,
              days_since_evaluation: 0,
              is_stale: false,
            },
            {
              dataset_id: 7,
              dataset_code: 'adm_cu',
              dataset_name: 'Điểm thi cũ',
              domain: 'admissions',
              evaluated_records: 10,
              valid_records: 10,
              invalid_records: 0,
              quarantined_records: 0,
              open_issues: 0,
              verified_issues: 0,
              last_evaluation_time: '2026-10-01T08:00:00Z',
              publication_status: 'PUBLISHED',
              gold_sync_status: 'GOLD_UPDATED',
              gold_updated: true,
              stale_after_days: 30,
              days_since_evaluation: 71,
              is_stale: true,
            },
          ],
          total: 3,
          note: 'Phân biệt VERIFIED với GOLD_UPDATED.',
        },
        'get /manager/quality/checks': {
          domain: 'admissions',
          supported: false,
          checked_at: '2026-12-11T08:00:00Z',
          items: [],
        },
        'get /manager/ingestion/summary': {
          window_days: 7,
          uploads_recent: 1,
          succeeded_recent: 1,
          failed_recent: 0,
          uploaders_recent: 1,
          open_failures: [],
          datasets: [],
          conclusion: ['Cả 0 bộ dữ liệu đều nhập thành công ở lần gần nhất.'],
        },
        'get /manager/ingestion': {
          items: [
            {
              job_id: 99,
              file_name: '03_Ho_so.xlsx',
              dataset_id: 5,
              dataset_name: 'Hồ sơ tuyển sinh 2026',
              domain: 'admissions',
              uploaded_by: 'loan',
              uploaded_at: '2026-12-09T07:30:00Z',
              processing_status: 'NEEDS_FIX',
              quality_summary: { valid_rows: 18, merged_rows: 0, rows_to_fix: 2 },
              synchronization_status: {
                gold_status: 'PENDING',
                business_sync_status: 'WAITING',
                synced_records: 0,
              },
            },
          ],
          total: 1,
          limit: 25,
          offset: 0,
        },
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderWithClient(<ManagerSupervisionView />)
    try {
      expect(await screen.findByTestId('quality-conclusion')).toHaveTextContent(
        '2/3 bộ dữ liệu cần xử lý: Hồ sơ tuyển sinh 2026 (2 dòng lỗi), Điểm thi cũ (71 ngày chưa cập nhật (mốc 30 ngày)).'
      )
      const kpis = screen.getByRole('group', { name: 'Chỉ số chất lượng' })
      expect(kpis).toHaveTextContent('Bộ dữ liệu đạt chuẩn1/3')
      expect(kpis).toHaveTextContent('Dòng lỗi chưa xử lý22 dòng bị giữ lại')
      expect(kpis).toHaveTextContent('Phiếu lỗi đang mở1đã xử lý xong 4 phiếu')
      expect(kpis).toHaveTextContent('Lâu chưa cập nhật1 bộ')

      const todo = screen.getByTestId('quality-todo-list')
      expect(within(todo).getAllByRole('listitem')).toHaveLength(2)
      expect(todo).toHaveTextContent(
        'Hồ sơ tuyển sinh 20262 dòng lỗi · 2 dòng bị giữ lại · 1 phiếu lỗi đang mở · Chưa công bố cho báo cáo và AI'
      )
      expect(within(todo).getByRole('link', { name: 'Xem phiếu lỗi →' })).toHaveAttribute(
        'href',
        '/manager/issues'
      )

      const table = screen.getByTestId('quality-table')
      expect(table).toHaveTextContent('90%')
      expect(table).toHaveTextContent('Chưa công bố')
      expect(table).toHaveTextContent('Hôm nay')
      expect(table).toHaveTextContent('71 ngày trước')
      expect(document.body).not.toHaveTextContent(/GOLD_UPDATED|PENDING_GOLD|VERIFIED/)

      // Bộ chỉ "lâu chưa cập nhật" dẫn sang tab nhập liệu.
      fireEvent.click(within(todo).getByRole('button', { name: 'Xem lần nhập liệu →' }))
      expect(await screen.findByTestId('ingestion-conclusion')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Chất lượng dữ liệu' }))
      expect(await screen.findByTestId('quality-table')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Hoạt động nhập liệu' }))
      // Nhật ký từng tệp nằm trong phần thu gọn.
      fireEvent.click(await screen.findByRole('button', { name: /Xem tất cả lượt nhập/ }))
      expect(await screen.findByText('03_Ho_so.xlsx')).toBeInTheDocument()
      expect(screen.getByText('loan')).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('Giám sát dữ liệu: đúng định dạng nhưng chưa đủ thì không báo "sạch", chỉ ra chỗ thiếu', async () => {
    const check = (
      check_id: string,
      category: 'completeness' | 'consistency',
      title: string,
      problem_label: string,
      affected: number | null,
      total: number | null,
      samples: string[] = []
    ) => ({
      check_id,
      category,
      title,
      problem_label,
      unit: 'mục',
      affected,
      total,
      samples,
      impact: ['Số liệu theo khoa ở Tổng quan và Tổ chức giảng dạy'],
      fix_hint: 'Nhập bộ Khung chương trình có danh sách học phần.',
    })
    http.defaults.adapter = (config) => {
      const map: Record<string, unknown> = {
        'get /manager/context': {
          user_id: 30,
          roles: ['ACADEMIC_MANAGER'],
          domains: [{ domain: 'academic', name: 'Đào tạo' }],
          departments: [
            { department_id: 2, department_code: 'PDT', department_name: 'Phòng Đào tạo' },
          ],
          default_domain: 'academic',
          needs_department_assignment: false,
          needs_department_configuration: false,
          note: '',
        },
        'get /manager/quality/datasets': {
          items: [
            {
              dataset_id: 1,
              dataset_code: 'PDT_HOC_PHAN',
              dataset_name: 'Học phần',
              domain: 'academic',
              evaluated_records: 12,
              valid_records: 12,
              invalid_records: 0,
              quarantined_records: 0,
              open_issues: 0,
              verified_issues: 0,
              last_evaluation_time: '2026-12-10T08:00:00Z',
              publication_status: 'PUBLISHED',
              gold_sync_status: 'GOLD_UPDATED',
              gold_updated: true,
              stale_after_days: 180,
              days_since_evaluation: 1,
              is_stale: false,
            },
          ],
          total: 1,
          note: '',
        },
        'get /manager/quality/checks': {
          domain: 'academic',
          supported: true,
          checked_at: '2026-12-11T08:00:00Z',
          items: [
            check(
              'course_without_curriculum',
              'completeness',
              'Học phần đã được gắn vào chương trình đào tạo chưa?',
              'học phần chưa gắn chương trình đào tạo',
              12,
              12,
              ['HP-1', 'HP-2', 'HP-3', 'HP-4', 'HP-5']
            ),
            check(
              'cohort_without_advisor',
              'completeness',
              'Lớp sinh hoạt đã có cố vấn học tập chưa?',
              'lớp sinh hoạt chưa có cố vấn học tập',
              3,
              10
            ),
            check(
              'class_without_capacity',
              'completeness',
              'Lớp học phần đã khai báo sức chứa chưa?',
              'lớp học phần chưa có sức chứa',
              0,
              24
            ),
            check(
              'grade_out_of_range',
              'consistency',
              'Có điểm nào nằm ngoài thang điểm không?',
              'bản ghi điểm ngoài thang',
              0,
              300
            ),
            check(
              'class_over_capacity',
              'consistency',
              'Lớp nào có số đăng ký vượt sức chứa?',
              'lớp vượt sức chứa',
              null,
              null
            ),
          ],
        },
      }
      return Promise.resolve({
        data: map[`${config.method} ${config.url}`],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }

    const { client } = renderWithClient(<ManagerSupervisionView />)
    try {
      const conclusion = await screen.findByTestId('quality-conclusion')
      await waitFor(() =>
        expect(conclusion).toHaveTextContent(
          'Cả 1 bộ dữ liệu đúng định dạng và đã công bố, nhưng dữ liệu chưa đủ hoặc chưa khớp: 12/12 học phần chưa gắn chương trình đào tạo; 3/10 lớp sinh hoạt chưa có cố vấn học tập.'
        )
      )
      expect(screen.getByLabelText('2 vấn đề')).toBeInTheDocument()

      fireEvent.click(
        within(conclusion).getByRole('button', { name: 'Xem độ đầy đủ & liên kết →' })
      )
      expect(await screen.findByTestId('checks-conclusion')).toHaveTextContent(
        '2/5 phép kiểm tra chưa đạt.'
      )
      const course = screen.getByTestId('check-course_without_curriculum')
      expect(course).toHaveTextContent('12/12 học phần chưa gắn chương trình đào tạo')
      expect(course).toHaveTextContent('Ví dụ: HP-1, HP-2, HP-3, HP-4, HP-5, và 7 khác')
      expect(course).toHaveTextContent('Ảnh hưởng: Số liệu theo khoa')
      expect(course).toHaveTextContent('Cách xử lý: Nhập bộ Khung chương trình')
      expect(screen.getByTestId('checks-completeness')).toHaveTextContent(
        'Dữ liệu có đủ không? (1/3 phép kiểm tra đạt)'
      )
      expect(screen.getByTestId('checks-consistency')).toHaveTextContent(
        'Lớp nào có số đăng ký vượt sức chứa? Chưa kiểm tra được lúc này.'
      )
    } finally {
      client.clear()
    }
  })

  it('chặn truy cập chéo lĩnh vực ở ManagerAnalyticsWorkspace', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      if (key === 'get /manager/context') {
        return Promise.resolve({
          data: {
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
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }
      return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderWithClient(<ManagerAnalyticsWorkspace pageKey="academic_grades" />)
    try {
      expect(
        await screen.findByText('Bạn không có quyền truy cập phân hệ phòng ban này')
      ).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })
})
