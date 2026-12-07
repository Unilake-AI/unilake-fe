import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getMenuItemsForRole } from '@/config/menu'
import { getWorkspaceForRole, ROLE_PRIORITY } from '@/config/roles'

import { WorkspaceNavigation } from './workspace-navigation'

vi.mock('next/navigation', () => ({
  usePathname: () => '/staff/quality-issues/42',
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 1, username: 'manager' }, roles: [] }),
}))

vi.mock('./domain-selector', () => ({
  DomainSelector: () => <div data-testid="domain-selector">Tất cả phân hệ</div>,
}))

vi.mock('./notifications', () => ({
  WorkspaceNotifications: () => <button>Thông báo</button>,
}))

vi.mock('./user-menu', () => ({
  UserMenu: () => <button>Hồ sơ</button>,
}))

const { reviewQueue } = vi.hoisted(() => ({ reviewQueue: vi.fn() }))
vi.mock('@/api/manager/reviews', () => ({ API_ReviewQueue: reviewQueue }))

describe('WorkspaceNavigation', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each(
    ROLE_PRIORITY.filter((role) => !['MANAGER', 'DATA_ADMIN'].includes(getWorkspaceForRole(role)))
  )('hiển thị các mục menu của %s mà không có tiêu đề nhóm', async (role) => {
    const user = userEvent.setup()
    render(<WorkspaceNavigation role={role} />)
    await user.click(screen.getByRole('button', { name: 'Menu' }))

    const navigation = within(screen.getByRole('navigation', { name: 'Điều hướng chính' }))
    expect(navigation.queryByRole('heading', { hidden: true })).not.toBeInTheDocument()
    expect(navigation.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      getMenuItemsForRole(role).map((item) => item.href)
    )
  })

  it.each([
    ['HR_MANAGER', 'hr'],
    ['ACADEMIC_MANAGER', 'academic'],
    ['ADMISSIONS_MANAGER', 'admissions'],
  ] as const)(
    'hiển thị nhóm giám sát của %s và kiểm tra grant trước khi hiện phê duyệt',
    async (role, domain) => {
      const user = userEvent.setup()
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      reviewQueue.mockResolvedValueOnce({ grants: [], items: [] })
      render(
        <QueryClientProvider client={client}>
          <WorkspaceNavigation role={role} />
        </QueryClientProvider>
      )
      await user.click(screen.getByRole('button', { name: 'Menu' }))
      const navigation = within(screen.getByRole('navigation', { name: 'Điều hướng chính' }))
      expect(navigation.getByRole('heading', { name: 'Quản lý phòng ban' })).toBeInTheDocument()
      expect(navigation.getByRole('link', { name: 'Dữ liệu nghiệp vụ' })).toBeInTheDocument()
      expect(navigation.queryByRole('link', { name: 'Phê duyệt' })).not.toBeInTheDocument()
      expect(navigation.queryByRole('link', { name: 'Tạo bộ dữ liệu mới' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Đóng' }))
      reviewQueue.mockResolvedValueOnce({
        grants: [{ domain, grant_id: 'grant' }],
        items: [],
      })
      await user.click(screen.getByRole('button', { name: 'Menu' }))
      expect(await navigation.findByRole('link', { name: 'Phê duyệt' })).toHaveAttribute(
        'href',
        '/manager/review-queue'
      )
      reviewQueue.mockResolvedValueOnce({ grants: [], items: [] })
      await act(() => client.invalidateQueries({ queryKey: ['manager', 'reviews'] }))
      await waitFor(() =>
        expect(navigation.queryByRole('link', { name: 'Phê duyệt' })).not.toBeInTheDocument()
      )
    }
  )

  it('hiển thị điều hướng Data Admin giống Staff và giữ đủ liên kết', async () => {
    const user = userEvent.setup()
    render(<WorkspaceNavigation role="DATA_ADMIN" />)
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    const navigation = within(screen.getByRole('navigation', { name: 'Điều hướng chính' }))
    expect(navigation.queryAllByRole('heading')).toHaveLength(0)
    expect(navigation.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      getMenuItemsForRole('DATA_ADMIN').map(({ href }) => href)
    )
  })

  it('thu gọn bằng Escape và trả focus về nút mở rộng', async () => {
    const user = userEvent.setup()
    render(<WorkspaceNavigation role="HR_STAFF" />)

    const toggle = screen.getByRole('button', { name: 'Menu' })
    await user.click(toggle)
    expect(toggle).toHaveAccessibleName('Đóng')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    const activeLink = screen.getByRole('link', { name: 'Yêu cầu sửa lỗi' })
    expect(activeLink).toHaveAttribute('aria-current', 'page')
    activeLink.focus()
    await user.keyboard('{Escape}')

    expect(toggle).toHaveAccessibleName('Menu')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveFocus()
  })

  it('chia trang khi màn hình thấp và vẫn truy cập được đủ mục', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    const user = userEvent.setup()
    render(<WorkspaceNavigation role="DATA_ADMIN" />)
    await user.click(screen.getByRole('button', { name: 'Menu' }))

    const navigation = within(screen.getByRole('navigation', { name: 'Điều hướng chính' }))
    const nextPage = navigation.getByRole('button', { name: 'Trang sau' })
    expect(navigation.getByRole('button', { name: 'Trang trước' })).toBeDisabled()
    const allLinks = navigation.getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(allLinks).toHaveLength(4)
    expect(nextPage).toBeEnabled()

    while (!(nextPage as HTMLButtonElement).disabled) {
      await user.click(nextPage)
      allLinks.push(...navigation.getAllByRole('link').map((link) => link.getAttribute('href')))
    }
    expect(allLinks).toEqual(getMenuItemsForRole('DATA_ADMIN').map(({ href }) => href))

    await user.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('navigation', { name: 'Điều hướng chính' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    expect(navigation.getByRole('button', { name: 'Trang trước' })).toBeDisabled()
  })

  it('ẩn bộ chọn phân hệ ở trang ADMIN và chỉ hiện ở VIEWER', () => {
    const { rerender } = render(<WorkspaceNavigation role="ADMIN" />)
    expect(screen.queryByTestId('domain-selector')).not.toBeInTheDocument()

    rerender(<WorkspaceNavigation role="VIEWER" />)
    expect(screen.getByTestId('domain-selector')).toBeInTheDocument()
  })
})
