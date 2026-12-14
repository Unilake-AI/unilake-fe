import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { StaffProfileView, fileSize } from './staff-profile-view'

import type { InternalAxiosRequestConfig } from 'axios'

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ isLoading: false, user: { id: '7', fullName: 'Nguyễn Thị Lan' } }),
}))

const CONTEXT = {
  user_id: 7,
  username: 'lan',
  roles: ['HR_STAFF'],
  domains: [{ domain: 'hr', name: 'Nhân sự' }],
  default_domain: 'hr',
  departments: [{ department_id: 5, department_code: 'PNS', department_name: 'Phòng Nhân sự' }],
  can_upload: true,
  can_resolve_issues: true,
  can_manage_silver: false,
  needs_department_assignment: false,
  accepted_extensions: ['.csv', '.xlsx'],
  max_file_bytes: 52428800,
  max_records: 1000000,
  note: '',
}

const dataset = (id: number, name: string, over = {}) => ({
  dataset_id: id,
  dataset_name: name,
  last_success_at: null,
  last_success_file: null,
  last_success_by: null,
  last_success_rows: null,
  latest_attempt_at: null,
  latest_status: null,
  has_open_failure: false,
  stale_after_days: 30,
  days_since_success: 1,
  is_stale: false,
  ...over,
})

function respond(config: InternalAxiosRequestConfig, data: unknown) {
  return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
}

const original = http.defaults.adapter
afterEach(() => {
  http.defaults.adapter = original
})

it('hồ sơ nhân viên Nhân sự: quyền bằng lời thường, dữ liệu phụ trách, thu hồi phiên có xác nhận', async () => {
  const revoked: string[] = []
  http.defaults.adapter = (config) => {
    const url = config.url ?? ''
    if (url === '/staff/context') return respond(config, CONTEXT)
    if (url === '/staff/workboard/hr')
      return respond(config, {
        domain: 'hr',
        conclusion: [],
        open_failures: [],
        issues: [],
        issues_assigned: 2,
        issues_waiting: 0,
        gaps: [],
        checks_total: 0,
        datasets: [
          dataset(1, 'Hồ sơ nhân viên'),
          dataset(2, 'Danh mục chức vụ', { has_open_failure: true }),
        ],
        stale_datasets: 0,
      })
    if (url === '/auth/sessions')
      return respond(config, [
        {
          login_session_id: 11,
          login_at: '2026-12-11T05:00:00',
          ip_address: '10.0.0.5',
          user_agent: 'Mozilla/5.0 (Macintosh) Chrome/1',
          session_status: 'ACTIVE',
        },
      ])
    if (url === '/auth/revoke-session/11') {
      revoked.push(url)
      return respond(config, {})
    }
    return Promise.reject(new Error(`unexpected ${url}`))
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <StaffProfileView />
    </QueryClientProvider>
  )

  expect(await screen.findByText('Nguyễn Thị Lan')).toBeInTheDocument()
  expect(screen.getByText(/Phòng Nhân sự/)).toBeInTheDocument()

  const permissions = screen.getByTestId('permissions')
  expect(permissions).toHaveTextContent('Nạp tệp dữ liệu nhân sự')
  expect(permissions).toHaveTextContent(
    'Tệp .csv, .xlsx · tối đa 50 MB · tối đa 1.000.000 dòng mỗi tệp'
  )
  expect(permissions).toHaveTextContent('Chỉnh sửa dữ liệu nguồn (chưa được phép)')
  expect(permissions).not.toHaveTextContent('Bronze')

  const owned = await screen.findByTestId('owned-data')
  await waitFor(() => expect(owned).toHaveTextContent('Danh mục chức vụ · lần nạp gần nhất bị lỗi'))
  expect(owned).toHaveTextContent('Việc đang được giao: 2')

  const sessions = await screen.findByTestId('sessions')
  expect(await within(sessions).findByText('Chrome trên macOS')).toBeInTheDocument()
  expect(sessions).toHaveTextContent('IP 10.0.0.5')
  fireEvent.click(within(sessions).getByRole('button', { name: 'Thu hồi' }))
  expect(revoked).toEqual([])
  fireEvent.click(within(sessions).getByRole('button', { name: 'Xác nhận thu hồi' }))
  await waitFor(() => expect(revoked).toEqual(['/auth/revoke-session/11']))
  client.clear()
})

it('định dạng dung lượng tệp', () => {
  expect(fileSize(52428800)).toBe('50 MB')
  expect(fileSize(1572864)).toBe('1,5 MB')
  expect(fileSize(0)).toBe('—')
})
