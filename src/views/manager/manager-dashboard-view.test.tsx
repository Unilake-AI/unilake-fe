import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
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

  it('hiển thị Dashboard Academic Manager với giá trị 0 thực tế và phân biệt NOT_EVALUATED / NO_DATA', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /manager/context': {
          user_id: 30,
          roles: ['ACADEMIC_MANAGER'],
          domains: [{ domain: 'academic', name: 'Đào tạo' }],
          departments: [{ department_id: 2, department_code: 'PDT', department_name: 'Phòng Đào tạo' }],
          default_domain: 'academic',
          needs_department_assignment: false,
          needs_department_configuration: false,
          note: '',
        },
        'get /manager/dashboard': {
          domain: 'academic',
          dataset_id: 1,
          data_freshness: '2026-12-09T09:00:00Z',
          filters: [{ key: 'semester_code', label: 'Học kỳ', options: [{ value: 'HK1', label: 'HK1' }] }],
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
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderWithClient(<ManagerDashboardView />)
    try {
      expect(await screen.findByText('Tổng quan đào tạo')).toBeInTheDocument()
      expect(await screen.findByText('0')).toBeInTheDocument()
      expect(screen.getByText('12')).toBeInTheDocument()
      expect(screen.getAllByText('Chưa đánh giá').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('Chưa có dữ liệu').length).toBeGreaterThanOrEqual(1)
    } finally {
      client.clear()
    }
  })

  it('hiển thị Giám sát dữ liệu (VERIFIED vs GOLD_UPDATED) và Hoạt động nhập liệu read-only', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /manager/context': {
          user_id: 31,
          roles: ['ADMISSIONS_MANAGER'],
          domains: [{ domain: 'admissions', name: 'Tuyển sinh' }],
          departments: [{ department_id: 3, department_code: 'PTS', department_name: 'Phòng Tuyển sinh' }],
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
            },
          ],
          total: 1,
          note: 'Phân biệt VERIFIED với GOLD_UPDATED.',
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
              synchronization_status: { gold_status: 'PENDING', business_sync_status: 'WAITING', synced_records: 0 },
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
      expect(await screen.findByText('Hồ sơ tuyển sinh 2026')).toBeInTheDocument()
      expect(screen.getByText('PENDING_GOLD')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Hoạt động nhập liệu' }))
      expect(await screen.findByText('03_Ho_so.xlsx')).toBeInTheDocument()
      expect(screen.getByText('loan')).toBeInTheDocument()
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
            departments: [{ department_id: 1, department_code: 'PNS', department_name: 'Phòng Nhân sự' }],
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
