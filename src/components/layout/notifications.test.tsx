import { createRef } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import {
  API_ListNotifications,
  API_MarkStaffNotificationRead,
  API_MarkNotificationsRead,
} from '@/api/shared/notifications'

import { WorkspaceNotifications } from './notifications'

vi.mock('@/api/shared/notifications', () => ({
  API_ListNotifications: vi.fn(),
  API_MarkNotificationsRead: vi.fn(),
  API_MarkStaffNotificationRead: vi.fn(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 14, username: 'hrstaff' } }),
}))

it('mở đúng yêu cầu xử lý và cập nhật số chưa đọc từ API Staff', async () => {
  const issueId = '87bf4eec-0de7-4b45-9d0c-f61332a4d49d'
  const timestamp = '2026-11-18T10:00:00Z'
  let read = false
  vi.mocked(API_ListNotifications).mockImplementation(() =>
    Promise.resolve({
      items: [
        {
          event_id: 21,
          notification_id: 21,
          issue_id: issueId,
          title: 'Sửa hồ sơ nhân sự',
          domain: 'hr',
          department_name: 'Phòng Nhân sự',
          event_type: 'ASSIGNED',
          to_status: 'ASSIGNED',
          actor_id: 1,
          created_at: timestamp,
          read_at: read ? timestamp : null,
          is_read: read,
        },
      ],
      total: 1,
      unread_count: read ? 0 : 1,
      limit: 20,
      offset: 0,
    })
  )
  vi.mocked(API_MarkStaffNotificationRead).mockImplementation(() => {
    read = true
    return Promise.resolve()
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <WorkspaceNotifications workspace="STAFF" fallbackFocus={createRef<HTMLButtonElement>()} />
    </QueryClientProvider>
  )

  await user.click(await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }))
  expect(API_ListNotifications).toHaveBeenCalledWith('STAFF', 0)
  expect(screen.getByRole('link', { name: 'Sửa hồ sơ nhân sự' })).toHaveAttribute(
    'href',
    `/staff/quality-issues/${issueId}`
  )
  await user.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }))
  expect(API_MarkStaffNotificationRead).toHaveBeenCalledWith(21)
  await waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc' })).toBeNull()
  })
  await user.click(screen.getByRole('button', { name: 'Đóng thông báo' }))
  expect(screen.getByRole('button', { name: 'Thông báo' })).toBeInTheDocument()
})

it('hiển thị đề xuất và đánh dấu riêng với thông báo yêu cầu sửa dữ liệu', async () => {
  const href =
    '/data/profiles?dataset_id=4&source_type=EXCEL&workflow=hr_position_catalog#value-mapping-requests'
  vi.mocked(API_ListNotifications).mockResolvedValue({
    items: [
      {
        event_id: 1,
        issue_id: null,
        value_mapping_request_id: 1,
        href,
        title: 'Đề xuất ánh xạ giá trị',
        domain: 'hr',
        department_name: 'Danh mục chức vụ',
        event_type: 'VALUE_MAPPING_REQUESTED',
        to_status: 'PENDING',
        actor_id: 14,
        created_at: '2026-12-04T12:00:00Z',
        read_at: null,
      },
    ],
    total: 1,
    unread_count: 1,
    limit: 20,
    offset: 0,
  })
  vi.mocked(API_MarkNotificationsRead).mockResolvedValue()
  const client = new QueryClient()
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <WorkspaceNotifications
        workspace="DATA_ADMIN"
        fallbackFocus={createRef<HTMLButtonElement>()}
      />
    </QueryClientProvider>
  )
  await user.click(await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }))
  expect(screen.getByRole('link', { name: 'Đề xuất ánh xạ giá trị' })).toHaveAttribute('href', href)
  await user.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }))
  expect(API_MarkNotificationsRead).toHaveBeenCalledWith([], [1])
  client.clear()
})
