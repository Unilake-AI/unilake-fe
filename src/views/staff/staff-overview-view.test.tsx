import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { StaffOverviewView } from './staff-overview-view'

import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

function makeError(status: number, data: unknown, config: InternalAxiosRequestConfig) {
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, undefined, {
    status,
    statusText: 'Error',
    headers: new AxiosHeaders(),
    config,
    data,
  })
}

function renderWithClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <StaffOverviewView />
      </QueryClientProvider>
    ),
  }
}

describe('StaffOverviewView', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it.each([
    {
      role: 'HR_STAFF',
      domain: 'hr',
      domainName: 'Nhân sự',
      departmentName: 'Phòng Tổ chức Nhân sự',
      username: 'hr_staff_1',
      indicator: 'Tổng số nhân viên',
      entity: 'employees',
    },
    {
      role: 'ACADEMIC_STAFF',
      domain: 'academic',
      domainName: 'Đào tạo',
      departmentName: 'Phòng Đào tạo',
      username: 'academic_staff_1',
      indicator: 'Tổng số sinh viên',
      entity: 'students',
    },
    {
      role: 'ADMISSIONS_STAFF',
      domain: 'admissions',
      domainName: 'Tuyển sinh',
      departmentName: 'Phòng Tuyển sinh',
      username: 'admissions_staff_1',
      indicator: 'Thí sinh duy nhất',
      entity: 'applicants',
    },
  ])(
    'hiển thị thống kê và các thao tác cho $role ($domain)',
    async ({ role, domain, domainName, departmentName, username, indicator, entity }) => {
      http.defaults.adapter = (config) => {
        const key = `${config.method} ${config.url}`
        const map: Record<string, unknown> = {
          'get /staff/context': {
            user_id: 10,
            username,
            roles: [role],
            domains: [{ domain, name: domainName }],
            default_domain: domain,
            departments: [
              {
                department_id: 3,
                department_code: domain.toUpperCase(),
                department_name: departmentName,
              },
            ],
            can_upload: true,
            can_resolve_issues: true,
            can_manage_silver: false,
            needs_department_assignment: false,
            accepted_extensions: ['.csv', '.xlsx', '.xlsm'],
            max_file_bytes: 52428800,
            max_records: 1000000,
            note: 'Chỉ người được giao mới được báo đã sửa',
          },
          'get /staff/dashboard': {
            domain,
            dataset_id: null,
            sources: [],
            filters: [
              { key: 'year_label', label: 'Năm', options: [{ value: '2026', label: '2026' }] },
            ],
            metrics: [
              {
                key: entity,
                label: indicator,
                unit: 'người',
                definition: 'Một người tính một lần.',
                value: config.params?.year_label ? 0 : 12,
                state: 'AVAILABLE',
                updated_at: null,
                drilldown: {
                  entity,
                  params: config.params?.year_label ? { year_label: '2026' } : {},
                },
              },
            ],
            charts: [
              {
                label: 'Số liệu theo năm',
                unit: 'người',
                points: [
                  {
                    label: 'Năm 2026',
                    value: 12,
                    drilldown: { entity, params: { year_label: '2026' } },
                  },
                ],
              },
            ],
            checks: [],
          },
          'get /staff/business/academic/grades': { items: [{ total_score: 7.254 }], total: 1 },
          'get /staff/business/academic/enrollments': { items: [], total: 1 },
          [`get /staff/files/${domain}`]: { items: [], total: 0 },
          'get /data-quality-issues': [],
        }
        return Promise.resolve({
          data: map[key],
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }

      const { client } = renderWithClient()
      try {
        const metric = await screen.findByRole('link', { name: new RegExp(indicator) })
        expect(metric).toHaveAttribute('href', `/staff/business?domain=${domain}&entity=${entity}`)
        if (domain !== 'admissions') {
          expect(screen.getByRole('link', { name: /Năm 2026/ })).toHaveAttribute(
            'href',
            `/staff/business?domain=${domain}&entity=${entity}&year_label=2026`
          )
        }
        if (domain === 'academic') {
          expect(await screen.findByText('7,25')).toBeInTheDocument()
        }
        fireEvent.change(screen.getByLabelText('Năm'), { target: { value: '2026' } })
        await waitFor(() => {
          const updated = screen.getByRole('link', { name: new RegExp(indicator) })
          expect(updated).toHaveAttribute(
            'href',
            `/staff/business?domain=${domain}&entity=${entity}&year_label=2026`
          )
          expect(within(updated).getByText('0')).toBeInTheDocument()
        })
        if (domain === 'academic') {
          expect(
            screen.getByText('Phân bố điểm chỉ hỗ trợ lọc theo nguồn dữ liệu')
          ).toBeInTheDocument()
          expect(screen.queryByText('7,25')).not.toBeInTheDocument()
          fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
          expect(await screen.findByText('7,25')).toBeInTheDocument()
        }
        expect(screen.getByRole('link', { name: 'Xem yêu cầu sửa dữ liệu' })).toHaveAttribute(
          'href',
          '/staff/quality-issues'
        )
      } finally {
        client.clear()
      }
    }
  )

  it('hiển thị thông báo phân công phòng ban khi needs_department_assignment=true', async () => {
    http.defaults.adapter = (config) => {
      const key = `${config.method} ${config.url}`
      if (key === 'get /staff/context') {
        return Promise.resolve({
          data: {
            user_id: 11,
            username: 'hr_unassigned',
            roles: ['HR_STAFF'],
            domains: [{ domain: 'hr', name: 'Nhân sự' }],
            default_domain: 'hr',
            departments: [],
            can_upload: true,
            can_resolve_issues: false,
            can_manage_silver: false,
            needs_department_assignment: true,
            accepted_extensions: ['.csv', '.xlsx', '.xlsm'],
            max_file_bytes: 52428800,
            max_records: 1000000,
            note: 'Cần phân công phòng ban đang hiệu lực để nhận và báo sửa dữ liệu',
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }
      if (key === 'get /ingestion/jobs/metrics') {
        return Promise.resolve({
          data: { failure_rate_percent: null },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }
      if (key.includes('stats')) {
        return Promise.resolve({
          data: {
            total: 0,
            queued: 0,
            running: 0,
            success: 0,
            failed: 0,
            retry_wait: 0,
            assigned: 0,
            pending_verification: 0,
            verified: 0,
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }
      return Promise.resolve({ data: [], status: 200, statusText: 'OK', headers: {}, config })
    }

    const { client } = renderWithClient()
    try {
      expect(
        await screen.findByText('Cần phân công phòng ban đang hiệu lực để nhận và báo sửa dữ liệu')
      ).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Xem yêu cầu sửa dữ liệu được giao' })).toBeVisible()
    } finally {
      client.clear()
    }
  })

  it('hiển thị trạng thái từ chối truy cập khi /staff/context trả về 403', async () => {
    const adapter: AxiosAdapter = (config) =>
      Promise.reject(makeError(403, { error: { code: 'FORBIDDEN' } }, config))
    http.defaults.adapter = adapter

    const { client } = renderWithClient()
    try {
      expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('hiển thị lỗi và nút Thử lại khi máy chủ trả 503', async () => {
    const adapter: AxiosAdapter = (config) =>
      Promise.reject(makeError(503, { error: { code: 'STAFF_CONTEXT_UNAVAILABLE' } }, config))
    http.defaults.adapter = adapter

    const { client } = renderWithClient()
    try {
      expect(
        await screen.findByText(
          'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.',
          {},
          { timeout: 3000 }
        )
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })
})
