import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getMenuItemsForRole } from '@/config/menu'

import { AppShell } from './app-shell'

let mockPathname = '/data/datasets'

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 1, username: 'toanhl' }, roles: [] }),
}))

vi.mock('./domain-selector', () => ({
  DomainSelector: () => <div data-testid="domain-selector">Tất cả phân hệ</div>,
}))

vi.mock('./notifications', () => ({
  WorkspaceNotifications: ({ workspace }: { workspace: string }) => (
    <button type="button" data-testid="notifications" data-workspace={workspace}>
      Thông báo
    </button>
  ),
}))

vi.mock('./user-menu', () => ({
  UserMenu: () => <button type="button">toanhl</button>,
}))

const { reviewQueue, aiCapabilities } = vi.hoisted(() => ({
  reviewQueue: vi.fn(),
  aiCapabilities: vi.fn(),
}))

vi.mock('@/api/manager/reviews', () => ({ API_ReviewQueue: reviewQueue }))
vi.mock('@/api/manager/analytics', () => ({ API_ManagerAiCapabilities: aiCapabilities }))

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('AppShell (unified sidebar + solid header)', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('hiển thị sidebar nhóm mục và header trắng đặc cho DATA_ADMIN', () => {
    mockPathname = '/data/datasets'
    renderWithQuery(
      <AppShell role="DATA_ADMIN">
        <div>Nội dung Data</div>
      </AppShell>
    )

    const header = screen.getByRole('banner')
    expect(header).toHaveClass('bg-white', 'h-16')
    expect(header.className).not.toContain('backdrop-blur')
    expect(header.className).not.toContain('workspace-header')
    expect(within(header).getByText('Quản trị Dữ liệu')).toBeInTheDocument()
    expect(within(header).getByText('Data Workspace')).toBeInTheDocument()
    expect(within(header).getByTestId('notifications')).toHaveAttribute(
      'data-workspace',
      'DATA_ADMIN'
    )

    const nav = screen.getByRole('navigation', { name: 'Điều hướng Quản trị Dữ liệu' })
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      getMenuItemsForRole('DATA_ADMIN').map((item) => item.href)
    )
    expect(within(nav).getByRole('link', { name: 'Bộ dữ liệu' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('hiển thị sidebar đồng bộ cho ADMIN và ẩn thông báo + bộ chọn phân hệ', () => {
    mockPathname = '/admin/settings'
    renderWithQuery(
      <AppShell role="ADMIN">
        <div>Nội dung Admin</div>
      </AppShell>
    )

    const header = screen.getByRole('banner')
    expect(header).toHaveClass('bg-white', 'h-16')
    expect(within(header).getByText('Admin Workspace')).toBeInTheDocument()
    expect(screen.queryByTestId('notifications')).not.toBeInTheDocument()
    expect(screen.queryByTestId('domain-selector')).not.toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Điều hướng Quản trị Hệ thống' })
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      getMenuItemsForRole('ADMIN').map((item) => item.href)
    )
    expect(within(nav).getByRole('link', { name: 'Cấu hình hệ thống & AI' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(within(nav).getByRole('link', { name: 'Người dùng & Phân quyền' })).not.toHaveAttribute(
      'aria-current'
    )
  })

  it('hiển thị bộ chọn phân hệ trên header cho VIEWER và ẩn thông báo', () => {
    mockPathname = '/viewer'
    renderWithQuery(
      <AppShell role="VIEWER">
        <div>Nội dung Viewer</div>
      </AppShell>
    )

    const header = screen.getByRole('banner')
    expect(header).toHaveClass('bg-white', 'h-16')
    expect(within(header).getByTestId('domain-selector')).toBeInTheDocument()
    expect(screen.queryByTestId('notifications')).not.toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Điều hướng Ban Giám hiệu' })
    expect(within(nav).getByRole('link', { name: 'Tổng quan điều hành' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('đồng bộ header trắng đặc và thông báo đúng workspace cho MANAGER', async () => {
    mockPathname = '/manager/hr/structure'
    reviewQueue.mockResolvedValueOnce({
      grants: [{ domain: 'hr', grant_id: 'grant-1' }],
      items: [],
    })
    aiCapabilities.mockResolvedValueOnce({ configured: true })

    renderWithQuery(
      <AppShell role="HR_MANAGER">
        <div>Nội dung Manager</div>
      </AppShell>
    )

    const header = screen.getByRole('banner')
    expect(header).toHaveClass('bg-white', 'h-16')
    expect(header.className).not.toContain('backdrop-blur')
    expect(header.className).not.toContain('bg-white/95')
    expect(within(header).queryByText('Manager Workspace')).not.toBeInTheDocument()
    expect(within(header).getByTestId('notifications')).toHaveAttribute('data-workspace', 'MANAGER')

    const nav = screen.getByRole('navigation', { name: 'Điều hướng Manager' })
    expect(await within(nav).findByRole('link', { name: 'Phê duyệt quy tắc' })).toHaveAttribute(
      'href',
      '/manager/review-queue'
    )
  })

  it('thu gọn và mở rộng thanh bên đúng trạng thái', async () => {
    const user = userEvent.setup()
    mockPathname = '/staff'
    renderWithQuery(
      <AppShell role="HR_STAFF">
        <div>Nội dung Staff</div>
      </AppShell>
    )

    expect(screen.getByText('Không gian làm việc')).toBeInTheDocument()
    expect(screen.getByAltText('UniLake AI')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Thu gọn thanh bên' }))
    expect(screen.queryByText('Không gian làm việc')).not.toBeInTheDocument()
    expect(screen.queryByAltText('UniLake AI')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mở rộng thanh bên' }))
    expect(screen.getByText('Không gian làm việc')).toBeInTheDocument()
    expect(screen.getByAltText('UniLake AI')).toBeInTheDocument()
  })
})
