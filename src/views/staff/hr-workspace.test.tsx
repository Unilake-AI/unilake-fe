import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { HrAssignmentsView } from './hr-assignments-view'
import { HrEmployeesView } from './hr-employees-view'
import { HrOrganizationView } from './hr-organization-view'
import { HrQualificationsView } from './hr-qualifications-view'

import type { AxiosAdapter } from 'axios'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))

const hrContext = {
  user_id: 20,
  username: 'hr_staff_1',
  roles: ['HR_STAFF'],
  domains: [{ domain: 'hr', name: 'Nhân sự' }],
  default_domain: 'hr',
  departments: [{ department_id: 1, department_code: 'PNS', department_name: 'Phòng Nhân sự' }],
  can_upload: true,
  can_resolve_issues: true,
  can_manage_silver: false,
  needs_department_assignment: false,
  accepted_extensions: ['.csv', '.xlsx'],
  max_file_bytes: 52428800,
  max_records: 1000000,
  note: '',
}

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    client,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  }
}

describe('HR Staff Business Workspace', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('hiển thị danh sách nhân viên, giảng viên và mở hồ sơ chi tiết nhân sự thống nhất', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /staff/context': hrContext,
        'get /staff/dashboard': {
          domain: 'hr',
          dataset_id: 1,
          sources: [],
          filters: [
            {
              key: 'department_code',
              label: 'Đơn vị',
              options: [{ value: 'CNTT', label: 'Khoa CNTT' }],
            },
          ],
          metrics: [],
          charts: [],
          checks: [],
        },
        'get /staff/business/hr/positions': {
          items: [{ position_code: 'GV', position_name: 'Giảng viên' }],
          total: 1,
        },
        'get /staff/business/hr/employees': {
          items: [
            {
              employee_id: 101,
              employee_code: 'DEMO-NV001',
              full_name: 'Nguyễn Hữu Phước',
              department_name: 'Khoa CNTT',
              position_name: 'Giảng viên',
              hire_date: '2024-09-01',
              employee_status: 'ACTIVE',
            },
          ],
          total: 1,
        },
        'get /staff/business/hr/lecturers': {
          items: [
            {
              employee_id: 101,
              lecturer_code: 'GV001',
              full_name: 'Nguyễn Hữu Phước',
              faculty_name: 'Khoa CNTT',
              qualification_name: 'Tiến sĩ',
              academic_rank: 'Phó giáo sư',
              specialization: 'Khoa học máy tính',
              employee_status: 'ACTIVE',
            },
          ],
          total: 1,
        },
        'get /staff/business/hr/employees/101': {
          item: {
            employee_id: 101,
            employee_code: 'DEMO-NV001',
            full_name: 'Nguyễn Hữu Phước',
            department_name: 'Khoa CNTT',
            position_name: 'Giảng viên',
            hire_date: '2024-09-01',
            employee_status: 'ACTIVE',
          },
          relations: ['assignments', 'employee-qualifications'],
        },
        'get /staff/business/hr/employees/101/relations/employee-qualifications': {
          items: [
            {
              qualification_id: 1,
              qualification_name: 'Tiến sĩ CNTT',
              qualification_type: 'DOCTORATE',
              specialization: 'Trí tuệ nhân tạo',
              graduation_year: 2020,
            },
          ],
          total: 1,
        },
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderWithClient(<HrEmployeesView />)
    try {
      expect(await screen.findByText('Nguyễn Hữu Phước')).toBeInTheDocument()
      expect(screen.getByText('DEMO-NV001')).toBeInTheDocument()
      expect(screen.getByText('01/09/2024')).toBeInTheDocument()
      expect(screen.getAllByText('Đang công tác').length).toBeGreaterThanOrEqual(2)

      // Chuyển sang tab Giảng viên
      fireEvent.click(screen.getByRole('button', { name: 'Giảng viên' }))
      expect(await screen.findByText('Phó giáo sư')).toBeInTheDocument()
      expect(screen.getByText('Khoa học máy tính')).toBeInTheDocument()

      // Click vào nhân sự để mở Unified Personnel Detail
      fireEvent.click(screen.getByText('Nguyễn Hữu Phước'))
      const qualTabBtn = await screen.findByRole('button', { name: 'Trình độ chuyên môn' })
      fireEvent.click(qualTabBtn)
      expect(await screen.findByText('Tiến sĩ CNTT')).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('hiển thị Cơ cấu tổ chức, Trình độ chuyên môn và Phân công nhân sự', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /staff/context': hrContext,
        'get /staff/dashboard': {
          domain: 'hr',
          dataset_id: 1,
          sources: [],
          filters: [
            {
              key: 'department_code',
              label: 'Đơn vị',
              options: [{ value: 'PNS', label: 'Phòng Nhân sự' }],
            },
          ],
          metrics: [],
          charts: [],
          checks: [],
        },
        'get /staff/business/hr/positions': {
          items: [
            {
              position_code: 'TP',
              position_name: 'Trưởng phòng',
              position_level: 'Quản lý',
              status: 'ACTIVE',
            },
          ],
          total: 1,
        },
        'get /staff/business/hr/employee-qualifications': {
          items: [
            {
              employee_id: 101,
              employee_code: 'DEMO-NV001',
              full_name: 'Nguyễn Hữu Phước',
              qualification_name: 'Thạc sĩ QTKD',
              qualification_type: 'MASTER',
              specialization: 'Quản trị',
              graduation_year: 2018,
            },
          ],
          total: 1,
        },
        'get /staff/business/hr/assignments': {
          items: [
            {
              assignment_id: 50,
              employee_id: 101,
              employee_code: 'DEMO-NV001',
              full_name: 'Nguyễn Hữu Phước',
              department_name: 'Phòng Nhân sự',
              position_name: 'Trưởng phòng',
              start_date: '2025-01-01',
              end_date: null,
              assignment_status: 'ACTIVE',
            },
          ],
          total: 1,
        },
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const org = renderWithClient(<HrOrganizationView />)
    expect(await screen.findByText('Phòng Nhân sự')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Chức vụ' }))
    expect(await screen.findByText('Trưởng phòng')).toBeInTheDocument()
    org.unmount()
    org.client.clear()

    const qual = renderWithClient(<HrQualificationsView />)
    expect(await screen.findByText('Thạc sĩ QTKD')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Nguyễn Hữu Phước' })).toHaveAttribute(
      'href',
      '/staff/hr/employees?employee_id=101'
    )
    qual.unmount()
    qual.client.clear()

    const assign = renderWithClient(<HrAssignmentsView />)
    expect(await screen.findByText('01/01/2025')).toBeInTheDocument()
    expect(screen.getAllByText('Đang phân công').length).toBeGreaterThanOrEqual(2)
    assign.unmount()
    assign.client.clear()
  })
})
