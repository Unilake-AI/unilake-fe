import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { getAuditSummary, listAuditTimeline } from '@/api/admin/audit'
import { listDomainOwnerAuditEvents } from '@/api/admin/client'

import { LogsView } from './logs-view'

vi.mock('@/api/admin/audit', () => ({
  listAuditTimeline: vi.fn(),
  getAuditSummary: vi.fn(),
}))
vi.mock('@/api/admin/client', () => ({ listDomainOwnerAuditEvents: vi.fn() }))

it('hiện kết luận, câu mô tả thay đổi, lý do bị từ chối và lịch sử quyền phê duyệt', async () => {
  vi.mocked(getAuditSummary).mockResolvedValue({
    days: 7,
    logins: 78,
    login_users: 9,
    changes: 1,
    rejected: 1,
    conclusion:
      '7 ngày qua có 78 lần đăng nhập của 9 người. Có 1 thao tác bị từ chối, nên xem lại.',
  })
  vi.mocked(listAuditTimeline).mockResolvedValue([
    {
      id: 'iam-1',
      occurred_at: '2026-12-01T15:44:20+07:00',
      actor: 'admin',
      action: 'ASSIGNMENT_CREATED',
      action_label: 'Phân công phòng ban',
      summary: 'Phân công Bùi Thị Kim Oanh vào Phòng Tuyển sinh',
      outcome: 'REJECTED',
      reason: 'dữ liệu bị trùng hoặc đã được người khác sửa trước',
    },
  ])
  vi.mocked(listDomainOwnerAuditEvents).mockResolvedValue([
    {
      grant_id: 'g1',
      user_id: 3,
      actor_id: '1',
      actor_name: 'admin',
      user_name: 'sonnguyen',
      domain: 'hr',
      action: 'GRANTED',
      occurred_at: '2026-11-19T10:00:00Z',
      outcome: 'SUCCESS',
      reason: 'Trưởng phòng mới',
    },
  ])
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LogsView />
    </QueryClientProvider>
  )

  expect(await screen.findByTestId('audit-summary')).toHaveTextContent('78 lần đăng nhập')
  expect(
    await screen.findByText('Phân công Bùi Thị Kim Oanh vào Phòng Tuyển sinh')
  ).toBeInTheDocument()
  expect(screen.getByText('01/12/2026 15:44')).toBeInTheDocument()
  expect(
    screen.getByText('Lý do: dữ liệu bị trùng hoặc đã được người khác sửa trước')
  ).toBeInTheDocument()
  expect(listAuditTimeline).toHaveBeenCalledWith('changes', 0, 20)

  fireEvent.click(screen.getByRole('button', { name: 'Quyền phê duyệt' }))
  expect(
    await screen.findByText(
      'Cấp quyền phê duyệt dữ liệu Phòng Nhân sự cho sonnguyen. Lý do: Trưởng phòng mới'
    )
  ).toBeInTheDocument()
  expect(listDomainOwnerAuditEvents).toHaveBeenCalledWith(0, 20, true)

  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  expect(listAuditTimeline).toHaveBeenCalledWith('logins', 0, 20)
})
