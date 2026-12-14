import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import toast from 'react-hot-toast'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import * as adminClient from '@/api/admin/client'
import * as domainOwnersApi from '@/api/shared/domain-owners'
import { useAuth } from '@/hooks/use-auth'

import { UsersView } from './users-view'

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('@/api/admin/client', () => ({
  listAccounts: vi.fn(),
  getAccountSummary: vi.fn(),
  createAccount: vi.fn(),
  updateAccountAccess: vi.fn(),
  getOrganization: vi.fn(),
  listEmployees: vi.fn(),
  linkEmployee: vi.fn(),
  createAssignment: vi.fn(),
  listEmployeeAssignments: vi.fn(),
  listAuditEvents: vi.fn(),
  listDomainOwnerAuditEvents: vi.fn(),
  parseValidationErrors: vi.fn(),
}))

vi.mock('@/api/shared/domain-owners', () => ({
  listDomainOwnerGrants: vi.fn(),
  getApprovalManagement: vi.fn(),
  approvalManagementKey: ['admin', 'approval-permissions'],
  grantDomainOwner: vi.fn(),
  revokeDomainOwner: vi.fn(),
}))

describe('UsersView (Trang quản trị tài khoản và phân quyền)', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    })
    vi.clearAllMocks()

    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 1,
        username: 'admin.main',
        fullName: 'Quản trị viên',
        email: 'admin@unilake.edu.vn',
        roles: ['ADMIN', 'DATA_ADMIN'],
      },
      roles: ['ADMIN', 'DATA_ADMIN'],
      primaryRole: 'ADMIN',
      isAuthenticated: true,
      isLoading: false,
      isError: false,
      isSuperAdmin: true,
      hasRole: (r: string) => r === 'ADMIN' || r === 'DATA_ADMIN',
      hasAnyRole: () => true,
      logout: vi.fn(),
      isLoggingOut: false,
    })

    vi.mocked(adminClient.getAccountSummary).mockResolvedValue({
      total: 15,
      active: 13,
      departments: [
        { department_name: 'Phòng Tuyển sinh', accounts: 5 },
        { department_name: 'Phòng Đào tạo', accounts: 4 },
        { department_name: 'Phòng Nhân sự', accounts: 4 },
      ],
    })

    vi.mocked(adminClient.listAccounts).mockResolvedValue([
      {
        user_id: 1,
        username: 'admin.main',
        full_name: 'Quản trị viên chính',
        is_active: true,
        roles: ['ADMIN', 'DATA_ADMIN'],
        departments: [{ department_id: 1, department_name: 'Phòng CNTT' }],
        employee_id: 10,
      },
      {
        user_id: 2,
        username: 'manager.ts',
        full_name: 'Trưởng phòng Tuyển sinh',
        is_active: true,
        roles: ['ADMISSIONS_MANAGER'],
        departments: [{ department_id: 2, department_name: 'Phòng Tuyển sinh' }],
        employee_id: 20,
      },
    ])

    vi.mocked(adminClient.listEmployees).mockResolvedValue([])
    vi.mocked(adminClient.listEmployeeAssignments).mockResolvedValue([])

    vi.mocked(adminClient.getOrganization).mockResolvedValue({
      departments: [
        {
          department_id: 1,
          department_code: 'CNTT',
          department_name: 'Phòng CNTT',
          is_active: true,
        },
        {
          department_id: 2,
          department_code: 'TS',
          department_name: 'Phòng Tuyển sinh',
          is_active: true,
        },
      ],
      positions: [
        { position_id: 1, position_code: 'TP', position_name: 'Trưởng phòng' },
        { position_id: 2, position_code: 'NV', position_name: 'Nhân viên' },
      ],
    })

    vi.mocked(domainOwnersApi.listDomainOwnerGrants).mockResolvedValue([
      {
        grant_id: 'grant-ts-1234',
        domain: 'admissions',
        user_id: 2,
      },
    ])

    vi.mocked(domainOwnersApi.getApprovalManagement).mockResolvedValue({
      candidates: [
        {
          user_id: 2,
          username: 'manager.ts',
          department: 'Phòng Tuyển sinh',
          domain: 'admissions',
          role: 'ADMISSIONS_MANAGER',
          previously_revoked: false,
        },
      ],
      grants: [
        {
          grant_id: 'grant-ts-1234',
          user_id: 2,
          domain: 'admissions',
          username: 'manager.ts',
          granted_by_name: 'admin.main',
          granted_at: '2026-11-19T10:00:00Z',
          reason: 'Phụ trách duyệt dữ liệu tuyển sinh',
          effective: true,
        },
      ],
    })
    vi.mocked(adminClient.listDomainOwnerAuditEvents).mockResolvedValue([])
    vi.mocked(adminClient.listAuditEvents).mockResolvedValue([
      {
        event_id: 101,
        occurred_at: '2026-11-19T10:00:00Z',
        username: 'admin.main',
        action: 'ACCOUNT_CREATED',
        target_id: 2,
        outcome: 'SUCCESS',
        changes: { username: 'manager.ts', roles: ['ADMISSIONS_MANAGER'] },
        error_code: null,
      },
    ])
  })

  function renderView() {
    return render(
      <QueryClientProvider client={queryClient}>
        <UsersView />
      </QueryClientProvider>
    )
  }

  it('hiển thị đầy đủ tổng quan KPI và nút chuyển không gian làm việc khi có cả ADMIN và DATA_ADMIN', async () => {
    renderView()

    expect(await screen.findByText('Quản trị tài khoản & Phân quyền')).toBeInTheDocument()
    expect(screen.getByText('Không gian làm việc kép')).toBeInTheDocument()
    expect(screen.getByText(/Chuyển sang Quản trị Dữ liệu/i)).toBeInTheDocument()

    // KPI cards (chờ summary query hoàn tất)
    expect(await screen.findByText('Tổng số tài khoản')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
    expect(screen.getByText('Sẵn sàng làm việc')).toBeInTheDocument()
    expect(screen.getByText('Đã khóa')).toBeInTheDocument()
  })

  it('hiển thị danh sách tài khoản với vai trò, phòng ban và trạng thái', async () => {
    renderView()

    expect(await screen.findByText('admin.main')).toBeInTheDocument()
    expect(screen.getByText('manager.ts')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thêm \/ xem phân công/i })).not.toBeInTheDocument()
    expect(screen.getAllByText(/Sẵn sàng/).length).toBeGreaterThan(0)
  })

  it('mở modal tạo tài khoản và cho phép tạo tài khoản mới', async () => {
    vi.mocked(adminClient.createAccount).mockResolvedValue({ user_id: 99 })

    renderView()

    const createBtn = screen.getByRole('button', { name: /Tạo tài khoản mới/i })
    fireEvent.click(createBtn)

    expect(await screen.findByText('Tạo tài khoản người dùng mới')).toBeInTheDocument()

    const usernameInput = screen.getByPlaceholderText(/nguyen.van.a/i)
    const passwordInput = screen.getByPlaceholderText(/ít nhất 8 ký tự/i)

    fireEvent.change(usernameInput, { target: { value: 'staff.academic' } })

    fireEvent.click(screen.getByText('Quản trị Dữ liệu', { selector: 'p' }))
    expect(screen.getByText('Hồ sơ nhân sự (tùy chọn)')).toBeInTheDocument()

    const submit = screen.getByRole('button', { name: /Xác nhận tạo tài khoản/i })
    expect(passwordInput).toHaveAccessibleDescription(/chữ hoa, chữ thường và ký tự đặc biệt/i)
    for (const value of ['Abcdef!', 'abcdefg!', 'ABCDEFG!', 'Abcdefg1', 'Abcdefg ']) {
      fireEvent.change(passwordInput, { target: { value } })
      expect(submit).toBeDisabled()
    }

    fireEvent.change(passwordInput, { target: { value: 'Ấbcdefg!' } })
    expect(submit).toBeEnabled()
    fireEvent.click(submit)

    await waitFor(() => {
      expect(adminClient.createAccount).toHaveBeenCalledWith(
        'staff.academic',
        'Ấbcdefg!',
        ['DATA_ADMIN'],
        undefined
      )
    })
  })

  it('tìm hồ sơ chưa gán, báo xung đột tại trường chọn và gửi hồ sơ thay thế khi tạo', async () => {
    vi.mocked(adminClient.listEmployees).mockImplementation((term) =>
      Promise.resolve(
        term === 'NV20'
          ? [{ employee_id: 20, employee_code: 'NV20', full_name: 'Nguyễn Minh An' }]
          : term === 'Ngô'
            ? [{ employee_id: 21, employee_code: 'NV21', full_name: 'Ngô Minh Bình' }]
            : []
      )
    )
    const conflict = Object.assign(new Error('Conflict'), {
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          error: {
            code: 'ACCOUNT_CONFIGURATION_CONFLICT',
            details: { field: 'employee_id' },
          },
        },
      },
    })
    vi.mocked(adminClient.createAccount)
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce({ user_id: 99 })

    renderView()
    fireEvent.click(screen.getByRole('button', { name: /Tạo tài khoản mới/i }))
    fireEvent.change(screen.getByPlaceholderText(/nguyen.van.a/i), {
      target: { value: 'staff.new' },
    })
    fireEvent.change(screen.getByPlaceholderText(/ít nhất 8 ký tự/i), {
      target: { value: 'SecretPassword123!' },
    })
    fireEvent.click(screen.getByText('Nhân viên Đào tạo'))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm hồ sơ nhân sự' }), {
      target: { value: 'NV20' },
    })
    fireEvent.click(await screen.findByRole('button', { name: /NV20/ }))
    expect(adminClient.listEmployees).toHaveBeenCalledWith(
      'NV20',
      0,
      20,
      expect.objectContaining({ unlinkedOnly: true })
    )
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tạo tài khoản/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hồ sơ đã được gán cho tài khoản khác'
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect(adminClient.createAccount).toHaveBeenNthCalledWith(
      1,
      'staff.new',
      'SecretPassword123!',
      ['ACADEMIC_STAFF'],
      20
    )

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ chọn hồ sơ' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm hồ sơ nhân sự' }), {
      target: { value: 'Ngô' },
    })
    fireEvent.click(await screen.findByRole('button', { name: /NV21/ }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tạo tài khoản/i }))
    await waitFor(() => {
      expect(adminClient.createAccount).toHaveBeenNthCalledWith(
        2,
        'staff.new',
        'SecretPassword123!',
        ['ACADEMIC_STAFF'],
        21
      )
      expect(adminClient.linkEmployee).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(toast.success).toHaveBeenCalledWith('Tạo tài khoản thành công! Mã tài khoản: #99')
    })
  })

  it('chỉ báo liên kết thành công sau khi API chấp nhận yêu cầu', async () => {
    vi.mocked(adminClient.listAccounts).mockResolvedValue([
      {
        user_id: 1,
        username: 'admin.main',
        full_name: null,
        is_active: true,
        roles: ['ADMIN'],
        departments: [],
        employee_id: null,
      },
      {
        user_id: 2,
        username: 'manager.ts',
        full_name: 'Trưởng phòng Tuyển sinh',
        is_active: true,
        roles: ['ADMISSIONS_MANAGER'],
        departments: [{ department_id: 2, department_name: 'Phòng Tuyển sinh' }],
        employee_id: 20,
      },
    ])
    vi.mocked(adminClient.linkEmployee)
      .mockRejectedValueOnce(new Error('Link failed'))
      .mockResolvedValueOnce(undefined)

    renderView()

    expect(await screen.findByRole('button', { name: 'Phân công' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đã gán NV' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gán hồ sơ' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Gắn hồ sơ' }))
    fireEvent.change(screen.getByPlaceholderText('vd. 102'), { target: { value: '30' } })

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận liên kết' }))
    expect(screen.getByRole('button', { name: 'Đang liên kết…' })).toBeDisabled()
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Không thể liên kết hồ sơ nhân viên.')
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận liên kết' }))

    await waitFor(() => {
      expect(adminClient.linkEmployee).toHaveBeenLastCalledWith(1, 30, null)
      expect(toast.success).toHaveBeenCalledExactlyOnceWith('Liên kết hồ sơ nhân viên thành công!')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByText('Liên kết hồ sơ nhân viên thành công!')).not.toBeInTheDocument()
    })
  })

  it('bảo vệ tài khoản quản trị khi tự sửa: chặn tự gỡ ADMIN và chặn tự khóa', async () => {
    renderView()

    // Nhấn "Sửa quyền" trên dòng tài khoản của chính mình (admin.main - ID 1)
    const editButtons = await screen.findAllByRole('button', { name: /Sửa quyền/i })
    fireEvent.click(editButtons[0]!)

    expect(
      await screen.findByText(/Bạn đang chỉnh sửa chính tài khoản của mình/i)
    ).toBeInTheDocument()

    // Checkbox vai trò ADMIN bị disabled
    const adminCheckbox = screen
      .getAllByRole('checkbox')
      .find((cb) => cb.closest('button')?.textContent?.includes('Quản trị Hệ thống'))
    expect(adminCheckbox).toBeDisabled()
    expect(adminCheckbox).toBeChecked()

    // Checkbox hoạt động cũng bị disabled
    const activeSwitch = screen
      .getAllByRole('checkbox')
      .find((cb) => cb.closest('div')?.textContent?.includes('Trạng thái hoạt động'))
    expect(activeSwitch).toBeDisabled()
  })

  it.each([
    { isActive: true, label: 'Hoạt động', message: 'Khóa tài khoản thành công!' },
    { isActive: false, label: 'Đã khóa', message: 'Mở khóa tài khoản thành công!' },
  ])('hiển thị đúng thông báo $message', async ({ isActive, label, message }) => {
    const account = {
      user_id: 2,
      username: 'manager.ts',
      full_name: null,
      is_active: isActive,
      roles: ['ADMISSIONS_MANAGER'],
      departments: [],
    }
    vi.mocked(adminClient.listAccounts).mockResolvedValue([account])
    vi.mocked(adminClient.updateAccountAccess).mockResolvedValue(undefined)
    renderView()

    fireEvent.click(await screen.findByRole('button', { name: 'Sửa quyền' }))
    fireEvent.click(screen.getByRole('checkbox', { name: label }))
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await waitFor(() => {
      expect(adminClient.updateAccountAccess).toHaveBeenCalledWith(
        account,
        ['ADMISSIONS_MANAGER'],
        !isActive
      )
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(message)
    })
  })

  it('cho phép chuyển tab sang Quyền phê duyệt dữ liệu và ẩn tab Cơ cấu tổ chức & Phân công', async () => {
    renderView()

    expect(screen.queryByRole('tab', { name: /Cơ cấu tổ chức/i })).not.toBeInTheDocument()

    const ownersTab = screen.getByRole('tab', { name: /Quyền phê duyệt dữ liệu/i })
    fireEvent.click(ownersTab)

    expect(
      await screen.findByRole('heading', { name: 'Quyền phê duyệt dữ liệu' })
    ).toBeInTheDocument()
    expect(await screen.findByText('Phụ trách duyệt dữ liệu tuyển sinh')).toBeInTheDocument()
    expect(screen.queryByText(/grant-ts/i)).not.toBeInTheDocument()
  })

  it('cho phép xem tab Nhật ký kiểm toán IAM', async () => {
    renderView()

    const auditTab = screen.getByRole('tab', { name: /Nhật ký thay đổi quyền/i })
    fireEvent.click(auditTab)

    expect(
      await screen.findByRole('heading', { name: 'Nhật ký thay đổi quyền' })
    ).toBeInTheDocument()
    expect(await screen.findByText('Tạo tài khoản')).toBeInTheDocument()
    expect(screen.getByText('Thành công')).toBeInTheDocument()
  })

  it('hiển thị cảnh báo chưa phân công đơn vị khi đã gán NV nhưng chưa có assignment và cho phép phân công ngay trên dòng', async () => {
    vi.mocked(adminClient.listAccounts).mockResolvedValue([
      {
        user_id: 9,
        username: 'hr_staff',
        full_name: 'Trần Hoàng Bình',
        is_active: true,
        roles: ['HR_STAFF'],
        departments: [],
        employee_id: 2,
      },
    ])
    vi.mocked(adminClient.getOrganization).mockResolvedValue({
      departments: [{ department_id: 3, department_code: 'PNS', department_name: 'Phòng Nhân sự' }],
      positions: [{ position_id: 2, position_code: 'NV', position_name: 'Nhân viên' }],
    })
    vi.mocked(adminClient.createAssignment).mockResolvedValue({ status: 'created' })

    renderView()

    expect(await screen.findByTestId('admin-todos')).toHaveTextContent(
      '1 tài khoản có vai trò nhưng chưa phân công phòng ban'
    )
    expect(screen.getAllByText('Chưa phân công phòng ban').length).toBeGreaterThan(0)
    expect(
      screen.getAllByText('Chưa vào được trang nghiệp vụ. Cần phân công vào Phòng Nhân sự.').length
    ).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Phân công' }))

    expect(await screen.findByText('Phân công đơn vị: hr_staff')).toBeInTheDocument()
    expect(await screen.findByText(/chưa có bản ghi phân công nào/i)).toBeInTheDocument()

    const deptSelect = screen.getByLabelText('Phòng ban hoạt động')
    const posSelect = screen.getByLabelText('Chức vụ')
    await waitFor(() => {
      expect(deptSelect).toHaveValue('3')
      expect(posSelect).toHaveValue('2')
    })

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận phân công' }))

    await waitFor(() => {
      expect(adminClient.createAssignment).toHaveBeenCalledWith(
        expect.objectContaining({
          employee_id: 2,
          department_id: 3,
          position_id: 2,
          is_primary: true,
        })
      )
      expect(toast.success).toHaveBeenCalledWith('Tạo phân công nhân sự thành công!')
    })
  })

  it('báo riêng khi lưu phân công Manager thành công nhưng chưa cấp được quyền', async () => {
    vi.mocked(adminClient.listAccounts).mockResolvedValue([
      {
        user_id: 9,
        username: 'hr_manager',
        full_name: 'Trần Hoàng Bình',
        is_active: true,
        roles: ['HR_MANAGER'],
        departments: [],
        employee_id: 2,
      },
    ])
    vi.mocked(adminClient.getOrganization).mockResolvedValue({
      departments: [{ department_id: 3, department_code: 'PNS', department_name: 'Phòng Nhân sự' }],
      positions: [{ position_id: 2, position_code: 'TP', position_name: 'Trưởng phòng' }],
    })
    vi.mocked(adminClient.createAssignment).mockResolvedValue({ status: 'created' })
    vi.mocked(domainOwnersApi.grantDomainOwner).mockRejectedValueOnce(new Error('Unavailable'))
    renderView()
    fireEvent.click(await screen.findByRole('button', { name: 'Phân công' }))
    const optIn = await screen.findByRole('checkbox', {
      name: 'Cấp quyền phê duyệt quy tắc dữ liệu',
    })
    expect(optIn).not.toBeChecked()
    fireEvent.click(optIn)
    fireEvent.change(screen.getByLabelText('Lý do cấp quyền'), {
      target: { value: 'Phụ trách duyệt quy tắc nhân sự' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận phân công' }))
    expect(await screen.findByText(/Đã lưu phân công. Chưa cấp được quyền/)).toBeInTheDocument()
    expect(adminClient.createAssignment).toHaveBeenCalledTimes(1)
    expect(domainOwnersApi.grantDomainOwner).toHaveBeenCalledExactlyOnceWith(
      'hr',
      9,
      'Phụ trách duyệt quy tắc nhân sự'
    )
  })

  it('tự động phân công theo vai trò khi tạo tài khoản có hồ sơ nhân sự', async () => {
    vi.mocked(adminClient.listEmployees).mockResolvedValue([
      { employee_id: 20, employee_code: 'NV20', full_name: 'Nguyễn Minh An' },
    ])
    vi.mocked(adminClient.createAccount).mockResolvedValue({ user_id: 105 })

    renderView()
    fireEvent.click(screen.getByRole('button', { name: /Tạo tài khoản mới/i }))
    fireEvent.change(screen.getByPlaceholderText(/nguyen.van.a/i), {
      target: { value: 'hr.onboard' },
    })
    fireEvent.change(screen.getByPlaceholderText(/ít nhất 8 ký tự/i), {
      target: { value: 'SecretPassword123!' },
    })
    fireEvent.click(screen.getByText('Nhân viên Nhân sự'))

    expect(screen.getByText('Hồ sơ nhân sự (bắt buộc)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tạo tài khoản/i }))
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng chọn hồ sơ nhân sự')
    expect(adminClient.createAccount).not.toHaveBeenCalled()

    fireEvent.click(await screen.findByRole('button', { name: /NV20/ }))
    expect(
      screen.getByText(/tự động phân công theo vai trò khi tạo tài khoản/i)
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Phòng ban phân công ban đầu')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tạo tài khoản/i }))

    await waitFor(() => {
      expect(adminClient.createAccount).toHaveBeenCalledWith(
        'hr.onboard',
        'SecretPassword123!',
        ['HR_STAFF'],
        20
      )
    })
  })
})
