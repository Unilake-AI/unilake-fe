import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { ProfileView } from './profile-view'

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    isLoading: false,
    user: { id: 4, username: 'dat', fullName: 'Nguyễn Văn Đạt', roles: ['ACADEMIC_MANAGER'] },
  }),
}))
vi.mock('@/views/admin/sessions-panel', () => ({
  SessionsPanel: () => <div>Phiên đăng nhập của tôi</div>,
}))
vi.mock('@/api/manager/reports', () => ({
  API_ManagerContext: () =>
    Promise.resolve({
      user_id: 4,
      roles: ['ACADEMIC_MANAGER'],
      domains: [{ domain: 'academic', name: 'Đào tạo' }],
      departments: [{ department_id: 1, department_code: 'PDT', department_name: 'Phòng Đào tạo' }],
      default_domain: 'academic',
      data_layer: 'GOLD',
      note: '',
    }),
}))

it('trưởng phòng thấy thông tin tài khoản, phòng phụ trách, việc làm được và phiên đăng nhập trên một trang', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfileView role="ACADEMIC_MANAGER" roles={['ACADEMIC_MANAGER']} />
    </QueryClientProvider>
  )
  expect(screen.getByRole('heading', { name: 'Nguyễn Văn Đạt' })).toBeInTheDocument()
  expect((await screen.findAllByText('Phòng Đào tạo')).length).toBeGreaterThan(0)
  expect(screen.getByText('Email').nextSibling).toHaveTextContent('Chưa có')
  const shortcuts = screen.getByTestId('profile-shortcuts')
  expect(within(shortcuts).getByRole('link', { name: /Lập báo cáo định kỳ/ })).toHaveAttribute(
    'href',
    '/manager/reports'
  )
  expect(screen.getByText('Phiên đăng nhập của tôi')).toBeInTheDocument()
  expect(screen.queryByRole('tab')).not.toBeInTheDocument()
})
