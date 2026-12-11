'use client'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import {
  ArrowRight,
  Briefcase,
  Database,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Link as LinkIcon,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'

import {
  createAccount,
  createAssignment,
  getAccountSummary,
  getOrganization,
  linkEmployee,
  listAccounts,
  listAuditEvents,
  listEmployeeAssignments,
  listEmployees,
  parseValidationErrors,
  updateAccountAccess,
} from '@/api/admin/client'
import type {
  Account,
  EmployeeItem,
  InitialAssignmentPayload,
  OrganizationData,
  ValidationErrorItem,
} from '@/api/admin/client'
import { getApiErrorCode, getApiErrorMessage } from '@/api/http'
import {
  approvalManagementKey,
  getApprovalManagement,
  grantDomainOwner,
} from '@/api/shared/domain-owners'
import { DomainOwners } from '@/components/page/domain-owners'
import { FilterForm, filterControlClassName } from '@/components/page/filter-bar'
import { KpiItem, KpiStrip } from '@/components/page/kpi-strip'
import { Card, EmptyState, PageHeader, Tag, formatNumber } from '@/components/page/page-parts'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ROLE_DEFINITIONS, ROLE_PRIORITY } from '@/config/roles'
import { useAuth } from '@/hooks/use-auth'
import type { StatusTone } from '@/types/page/page-parts'
import type { RoleCode } from '@/types/roles'

import { AccountEmployeePicker } from './account-employee-picker'
import {
  AdminTodoList,
  READINESS_ORDER,
  accountReadiness,
  adminTodos,
  assignmentMismatch,
  formatDate,
} from './account-readiness'
import { SessionsPanel } from './sessions-panel'

import type { AdminTodo } from './account-readiness'

const ROLE_TONE: Record<RoleCode, StatusTone> = {
  ADMIN: 'indigo',
  DATA_ADMIN: 'indigo',
  VIEWER: 'slate',
  ADMISSIONS_MANAGER: 'amber',
  ADMISSIONS_STAFF: 'emerald',
  ACADEMIC_MANAGER: 'amber',
  ACADEMIC_STAFF: 'emerald',
  HR_MANAGER: 'amber',
  HR_STAFF: 'emerald',
}

const ROLE_INFERRED_DEPARTMENT_CODE: Partial<Record<RoleCode, string>> = {
  HR_MANAGER: 'PNS',
  HR_STAFF: 'PNS',
  ACADEMIC_MANAGER: 'PDT',
  ACADEMIC_STAFF: 'PDT',
  ADMISSIONS_MANAGER: 'PTS',
  ADMISSIONS_STAFF: 'PTS',
}

function suggestDepartmentId(roles: string[], org?: OrganizationData): string {
  if (!org) return ''
  for (const role of roles) {
    const code = ROLE_INFERRED_DEPARTMENT_CODE[role as RoleCode]
    if (!code) continue
    const match = org.departments.find((d) => d.department_code === code)
    if (match) return String(match.department_id)
  }
  return ''
}

function suggestPositionId(roles: string[], org?: OrganizationData): string {
  if (!org) return ''
  const preferredCodes = roles.some((r) => r.endsWith('_MANAGER'))
    ? ['TP']
    : roles.some((r) => r.endsWith('_STAFF'))
      ? ['NV']
      : []
  for (const code of preferredCodes) {
    const match = org.positions.find((p) => p.position_code === code)
    if (match) return String(match.position_id)
  }
  return ''
}

const AUDIT_ACTIONS: Record<string, string> = {
  LOGIN: 'Đăng nhập',
  ACCOUNT_CREATED: 'Tạo tài khoản',
  ACCOUNT_LOCKED: 'Khóa tài khoản',
  ACCOUNT_UNLOCKED: 'Mở khóa tài khoản',
  ROLES_UPDATED: 'Đổi vai trò',
  ACCOUNT_ACCESS_UPDATED: 'Cập nhật quyền truy cập',
  GRANTED: 'Cấp quyền phê duyệt',
  REVOKED: 'Thu hồi quyền phê duyệt',
  EMPLOYEE_LINKED: 'Liên kết hồ sơ nhân viên',
  ASSIGNMENT_CREATED: 'Tạo phân công nhân sự',
}

/** Form tạo tài khoản mới (POST /users) */
function CreateAccountModal({
  onOpenChange,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void
  onCreated: (userId: number) => void
}) {
  const queryClient = useQueryClient()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [selectedRoles, setSelectedRoles] = useState<RoleCode[]>([])
  const [employee, setEmployee] = useState<EmployeeItem | null>(null)
  const [employeeError, setEmployeeError] = useState('')
  const [assignDepartment, setAssignDepartment] = useState(false)
  const [departmentId, setDepartmentId] = useState('')
  const [positionId, setPositionId] = useState('')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [endDate, setEndDate] = useState('')
  const [isPrimary, setIsPrimary] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [validationErrors, setValidationErrors] = useState<ValidationErrorItem[] | null>(null)

  const passwordLength = Array.from(password).length
  const passwordValid =
    passwordLength >= 8 &&
    passwordLength <= 256 &&
    /\p{Lu}/u.test(password) &&
    /\p{Ll}/u.test(password) &&
    /[\p{P}\p{S}]/u.test(password)
  const passwordRequirements = 'Từ 8 đến 256 ký tự, gồm chữ hoa, chữ thường và ký tự đặc biệt.'

  const autoAssign = selectedRoles.some((role) => ROLE_INFERRED_DEPARTMENT_CODE[role])
  const [profileRequiredError, setProfileRequiredError] = useState(false)

  const orgQuery = useQuery({
    queryKey: ['admin', 'organization'],
    queryFn: getOrganization,
    enabled: employee !== null && !autoAssign,
  })

  function toggleRole(role: RoleCode) {
    if (selectedRoles.includes(role)) {
      setSelectedRoles(selectedRoles.filter((r) => r !== role))
    } else {
      setSelectedRoles([...selectedRoles, role])
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!username.trim()) {
      setError('Vui lòng nhập tên đăng nhập.')
      return
    }
    if (!passwordValid) {
      setError(passwordRequirements)
      return
    }
    if (selectedRoles.length === 0) {
      setError('Vui lòng chọn ít nhất một vai trò.')
      return
    }

    if (autoAssign && !employee) {
      setProfileRequiredError(true)
      return
    }

    let assignment: InitialAssignmentPayload | undefined
    if (employee && assignDepartment && !autoAssign) {
      if (!departmentId || !positionId || !startDate) {
        setError('Vui lòng chọn đầy đủ phòng ban, chức vụ và ngày bắt đầu phân công.')
        return
      }
      if (endDate.trim() && endDate.trim() < startDate) {
        setError('Ngày kết thúc phân công phải từ ngày bắt đầu trở đi.')
        return
      }
      assignment = {
        department_id: Number(departmentId),
        position_id: Number(positionId),
        start_date: startDate,
        end_date: endDate.trim() ? endDate.trim() : null,
        is_primary: isPrimary,
      }
    }

    setPending(true)
    setError('')
    setValidationErrors(null)
    setEmployeeError('')

    try {
      const result = assignment
        ? await createAccount(
            username.trim(),
            password,
            selectedRoles,
            employee?.employee_id,
            assignment
          )
        : await createAccount(username.trim(), password, selectedRoles, employee?.employee_id)
      onCreated(result.user_id)
      onOpenChange(false)
    } catch (cause: unknown) {
      const code = getApiErrorCode(cause)
      const field = isAxiosError<{ error?: { details?: { field?: string } } }>(cause)
        ? cause.response?.data?.error?.details?.field
        : undefined
      const vErrors = parseValidationErrors(cause)
      if (code === 'ACCOUNT_EMPLOYEE_NOT_FOUND') {
        setEmployeeError(
          'Hồ sơ đã chọn không tồn tại hoặc đã ngừng hoạt động. Vui lòng chọn hồ sơ khác.'
        )
        void queryClient.invalidateQueries({ queryKey: ['admin', 'employees', 'unlinked'] })
      } else if (code === 'ACCOUNT_CONFIGURATION_CONFLICT' && field === 'employee_id') {
        setEmployeeError('Hồ sơ đã được gán cho tài khoản khác. Vui lòng chọn hồ sơ khác.')
        void queryClient.invalidateQueries({ queryKey: ['admin', 'employees', 'unlinked'] })
      } else if (vErrors?.some((item) => item.loc.includes('employee_id'))) {
        setEmployeeError('Mã hồ sơ nhân sự không hợp lệ. Vui lòng chọn hồ sơ khác.')
      } else if (vErrors && vErrors.length > 0) {
        setValidationErrors(vErrors)
        setError('Dữ liệu không hợp lệ. Vui lòng kiểm tra lại theo thông báo lỗi bên dưới.')
      } else {
        toast.error(getApiErrorMessage(cause, 'Không thể tạo tài khoản.'))
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !pending && onOpenChange(open)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="size-5 text-rose-700" />
            Tạo tài khoản người dùng mới
          </DialogTitle>
          <DialogDescription>Chọn vai trò hệ thống cho tài khoản mới.</DialogDescription>
        </DialogHeader>

        <form className="space-y-4 pt-2" onSubmit={(e) => void handleSubmit(e)}>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Tên đăng nhập</label>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="vd. nguyen.van.a"
              required
              minLength={3}
              maxLength={100}
              autoComplete="off"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="account-initial-password"
                className="text-xs font-semibold text-slate-700"
              >
                Mật khẩu ban đầu
              </label>
              <span className="text-[11px] text-slate-500">{passwordLength}/256 ký tự</span>
            </div>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                id="account-initial-password"
                placeholder="Nhập ít nhất 8 ký tự"
                required
                aria-describedby="account-password-requirements"
                aria-invalid={passwordLength > 0 && !passwordValid}
                autoComplete="new-password"
                className="pr-10"
              />
              <button
                type="button"
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <p
              id="account-password-requirements"
              className={`text-[11px] ${passwordLength > 0 && !passwordValid ? 'text-rose-600' : 'text-slate-600'}`}
            >
              {passwordRequirements}
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700">Gán vai trò hệ thống</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROLE_PRIORITY.map((role) => {
                const def = ROLE_DEFINITIONS[role]
                const checked = selectedRoles.includes(role)
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRole(role)}
                    className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-all ${
                      checked
                        ? 'border-rose-500 bg-rose-50/50 shadow-sm'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRole(role)}
                      className="size-4 rounded text-rose-600"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">{def.name}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <AccountEmployeePicker
            employee={employee}
            error={
              autoAssign && !employee && profileRequiredError
                ? 'Vui lòng chọn hồ sơ nhân sự để tự động phân công theo vai trò.'
                : employeeError
            }
            disabled={pending}
            required={autoAssign}
            onChange={(choice) => {
              setEmployee(choice)
              setEmployeeError('')
              setProfileRequiredError(false)
              if (!choice) {
                setAssignDepartment(false)
                setDepartmentId('')
                setPositionId('')
              }
            }}
          />
          {autoAssign && (
            <p className="text-xs text-slate-600">
              Phòng ban và chức vụ được tự động phân công theo vai trò khi tạo tài khoản.
            </p>
          )}
          {employee && !autoAssign && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={assignDepartment}
                  onChange={(e) => setAssignDepartment(e.target.checked)}
                  className="size-4 rounded text-indigo-600"
                />
                Phân công phòng ban luôn khi tạo (tùy chọn)
              </label>

              {assignDepartment && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Phòng ban</label>
                      <select
                        aria-label="Phòng ban phân công ban đầu"
                        value={departmentId}
                        onChange={(e) => setDepartmentId(e.target.value)}
                        className="block h-9 w-full rounded-md border bg-background px-2 text-sm"
                      >
                        <option value="">-- Chọn phòng ban --</option>
                        {orgQuery.data?.departments?.map((d) => (
                          <option key={d.department_id} value={d.department_id}>
                            {d.department_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Chức vụ</label>
                      <select
                        aria-label="Chức vụ phân công ban đầu"
                        value={positionId}
                        onChange={(e) => setPositionId(e.target.value)}
                        className="block h-9 w-full rounded-md border bg-background px-2 text-sm"
                      >
                        <option value="">-- Chọn chức vụ --</option>
                        {orgQuery.data?.positions?.map((p) => (
                          <option key={p.position_id} value={p.position_id}>
                            {p.position_code
                              ? `${p.position_name} (${p.position_code})`
                              : p.position_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Ngày bắt đầu</label>
                      <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Ngày kết thúc (tùy chọn)
                      </label>
                      <Input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isPrimary}
                      onChange={(e) => setIsPrimary(e.target.checked)}
                      className="size-4 rounded text-indigo-600"
                    />
                    Phân công chính
                  </label>
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
            >
              <p className="font-semibold">{error}</p>
              {validationErrors && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                  {validationErrors.map((v, i) => (
                    <li key={i}>
                      Vị trí: <code className="font-mono">{v.loc.join('.')}</code> · Loại lỗi:{' '}
                      <code className="font-mono">{v.type}</code> ({v.msg})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" variant="positive" disabled={pending || !passwordValid}>
              {pending ? 'Đang tạo…' : 'Xác nhận tạo tài khoản'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Form cập nhật quyền truy cập và khóa/mở khóa (PATCH /users/{user_id}/access) */
function EditAccessModal({
  account,
  currentUserId,
  onOpenChange,
  onSaved,
}: {
  account: Account
  currentUserId?: number | string
  onOpenChange: (open: boolean) => void
  onSaved: (message: string) => void
}) {
  const [selectedRoles, setSelectedRoles] = useState<RoleCode[]>(() =>
    account.roles.filter((role): role is RoleCode => ROLE_PRIORITY.includes(role as RoleCode))
  )
  const [isActive, setIsActive] = useState(account.is_active)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const isEditingSelf = String(account.user_id) === String(currentUserId)

  function toggleRole(role: RoleCode) {
    if (isEditingSelf && role === 'ADMIN') return // Chặn tự gỡ ADMIN
    if (selectedRoles.includes(role)) {
      setSelectedRoles(selectedRoles.filter((r) => r !== role))
    } else {
      setSelectedRoles([...selectedRoles, role])
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selectedRoles.length === 0) {
      setError('Tài khoản phải có ít nhất một vai trò.')
      return
    }

    setPending(true)
    setError('')

    const nextIsActive = isEditingSelf || isActive
    try {
      await updateAccountAccess(account, selectedRoles, nextIsActive)
      let message = 'Cập nhật quyền truy cập thành công!'
      if (nextIsActive !== account.is_active) {
        message = nextIsActive ? 'Mở khóa tài khoản thành công!' : 'Khóa tài khoản thành công!'
      }
      onSaved(message)
      onOpenChange(false)
    } catch (cause: unknown) {
      toast.error(
        getApiErrorMessage(
          cause,
          'Không thể cập nhật quyền. Có thể tài khoản đã thay đổi hoặc thao tác làm mất quyền quản trị.'
        )
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !pending && onOpenChange(open)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="size-5 text-rose-700" />
            Phân quyền: {account.username} (#{account.user_id})
          </DialogTitle>
          <DialogDescription>
            Cập nhật vai trò, khóa hoặc mở khóa tài khoản với cơ chế bảo vệ quản trị viên.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4 pt-2" onSubmit={(e) => void handleSubmit(e)}>
          {isEditingSelf && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <p>
                <span className="font-semibold">Bạn đang chỉnh sửa chính tài khoản của mình:</span>{' '}
                Hệ thống chặn tự khóa và tự gỡ vai trò ADMIN để đảm bảo luôn có tài khoản quản trị
                hợp lệ đang hoạt động.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700">Vai trò phân công</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROLE_PRIORITY.map((role) => {
                const def = ROLE_DEFINITIONS[role]
                const checked = selectedRoles.includes(role)
                const disabled = isEditingSelf && role === 'ADMIN'
                return (
                  <button
                    key={role}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleRole(role)}
                    className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-all ${
                      checked
                        ? 'border-rose-500 bg-rose-50/50 shadow-sm'
                        : 'border-slate-200 hover:bg-slate-50'
                    } ${disabled ? 'cursor-not-allowed opacity-80' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleRole(role)}
                      className="size-4 rounded text-rose-600"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">{def.name}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-900">Trạng thái hoạt động</p>
                <p className="text-[11px] text-slate-500">
                  Khóa tài khoản sẽ vô hiệu hóa tất cả access token và refresh token thuộc các phiên
                  đang hoạt động.
                </p>
              </div>
              <label className="relative inline-flex cursor-pointer items-center">
                <input
                  type="checkbox"
                  checked={isEditingSelf ? true : isActive}
                  disabled={isEditingSelf}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="size-4 rounded text-rose-600"
                />
                <span className="ml-2 text-xs font-medium">
                  {isActive ? 'Hoạt động' : 'Đã khóa'}
                </span>
              </label>
            </div>
            {!isActive && !isEditingSelf && (
              <p className="text-[11px] text-rose-600">
                Lưu ý: Sau khi mở khóa, người dùng sẽ cần đăng nhập lại từ đầu.
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Đang lưu…' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Modal liên kết tài khoản với hồ sơ nhân viên (PATCH /users/{user_id}/employee) */
function LinkEmployeeModal({
  account,
  onOpenChange,
  onLinked,
}: {
  account: Account
  onOpenChange: (open: boolean) => void
  onLinked: () => void
}) {
  const [employeeId, setEmployeeId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const employeesQuery = useQuery({
    queryKey: ['admin', 'employees', search],
    queryFn: () => listEmployees(search, 0, 20),
  })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const id = Number(employeeId)
    if (!id || id <= 0) {
      setError('Vui lòng chọn hoặc nhập mã nhân viên hợp lệ.')
      return
    }

    setPending(true)
    setError('')
    try {
      await linkEmployee(account.user_id, id, account.employee_id ?? null)
      onLinked()
      onOpenChange(false)
    } catch (cause: unknown) {
      toast.error(getApiErrorMessage(cause, 'Không thể liên kết hồ sơ nhân viên.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !pending && onOpenChange(open)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <LinkIcon className="size-5 text-indigo-600" />
            Liên kết hồ sơ nhân sự: {account.username}
          </DialogTitle>
          <DialogDescription>
            Gắn tài khoản với hồ sơ nhân viên thực tế để tính toán phân công và quyền phụ trách
            phòng ban.
          </DialogDescription>
        </DialogHeader>

        <FilterForm autoSubmit={false} onSubmit={() => setSearch(searchInput.trim())}>
          <label className="min-w-0 flex-1 space-y-1">
            <span className="sr-only">Tìm kiếm nhân viên</span>
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên hoặc mã nhân viên…"
            />
          </label>
        </FilterForm>

        <form className="space-y-4 pt-2" onSubmit={(e) => void handleSubmit(e)}>
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2 text-xs">
            {employeesQuery.isPending && <p className="text-slate-500">Đang tìm nhân viên…</p>}
            {employeesQuery.data?.map((emp) => (
              <button
                key={emp.employee_id}
                type="button"
                onClick={() => setEmployeeId(String(emp.employee_id))}
                className={`flex w-full items-center justify-between rounded p-1.5 text-left transition-colors ${
                  employeeId === String(emp.employee_id)
                    ? 'bg-indigo-100 font-semibold text-indigo-900'
                    : 'hover:bg-slate-100'
                }`}
              >
                <span>
                  {emp.full_name} {emp.employee_code && `(${emp.employee_code})`}
                </span>
                <span className="font-mono text-slate-500">#{emp.employee_id}</span>
              </button>
            ))}
            {employeesQuery.data?.length === 0 && (
              <p className="text-slate-500">Không tìm thấy nhân viên phù hợp.</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Mã nhân viên (ID)</label>
            <Input
              type="number"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              placeholder="vd. 102"
              required
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={pending || !employeeId}>
              {pending ? 'Đang liên kết…' : 'Xác nhận liên kết'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Modal tạo phân công nhân sự (POST /users/assignments) */
function CreateAssignmentModal({
  onOpenChange,
  onCreated,
  initialAccount,
}: {
  onOpenChange: (open: boolean) => void
  onCreated: () => void
  initialAccount?: Account | null
}) {
  const client = useQueryClient()
  const [grantApproval, setGrantApproval] = useState(false)
  const [grantReason, setGrantReason] = useState('')
  const [assignmentSaved, setAssignmentSaved] = useState(false)
  const [employeeId, setEmployeeId] = useState(
    initialAccount?.employee_id ? String(initialAccount.employee_id) : ''
  )
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeItem | null>(
    initialAccount?.employee_id
      ? {
          employee_id: initialAccount.employee_id,
          full_name: initialAccount.full_name ?? initialAccount.username,
        }
      : null
  )
  const [departmentId, setDepartmentId] = useState('')
  const [positionId, setPositionId] = useState('')
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10))
  const [endDate, setEndDate] = useState('')
  const [isPrimary, setIsPrimary] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const orgQuery = useQuery({ queryKey: ['admin', 'organization'], queryFn: getOrganization })
  const departmentCode = orgQuery.data?.departments.find(
    (department) => String(department.department_id) === departmentId
  )?.department_code
  const mismatch = initialAccount ? assignmentMismatch(initialAccount.roles, departmentCode) : null
  const approvalDomain =
    departmentCode === 'PNS' && initialAccount?.roles.includes('HR_MANAGER')
      ? 'hr'
      : departmentCode === 'PDT' && initialAccount?.roles.includes('ACADEMIC_MANAGER')
        ? 'academic'
        : departmentCode === 'PTS' && initialAccount?.roles.includes('ADMISSIONS_MANAGER')
          ? 'admissions'
          : null
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date()
  )
  const eligibleAssignment = Boolean(
    approvalDomain && startDate <= today && (!endDate || endDate >= today)
  )
  const employeesQuery = useQuery({
    queryKey: ['admin', 'employees', 'assignment-picker', employeeSearch],
    queryFn: () => listEmployees(employeeSearch.trim(), 0, 20),
    enabled: !initialAccount?.employee_id && !selectedEmployee,
  })
  const existingAssignments = useQuery({
    queryKey: ['admin', 'employees', employeeId, 'assignments'],
    queryFn: () => listEmployeeAssignments(Number(employeeId)),
    enabled: Boolean(employeeId) && Number(employeeId) > 0,
  })

  useEffect(() => {
    if (!orgQuery.data || !initialAccount) return
    if (!departmentId) {
      const suggestedDept = suggestDepartmentId(initialAccount.roles, orgQuery.data)
      if (suggestedDept) setDepartmentId(suggestedDept)
    }
    if (!positionId) {
      const suggestedPos = suggestPositionId(initialAccount.roles, orgQuery.data)
      if (suggestedPos) setPositionId(suggestedPos)
    }
  }, [orgQuery.data, initialAccount, departmentId, positionId])

  useEffect(() => {
    if (
      existingAssignments.data?.some((a) => a.is_primary && a.status.toUpperCase() === 'ACTIVE')
    ) {
      setIsPrimary(false)
    }
  }, [existingAssignments.data])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (assignmentSaved) return
    if (!employeeId || !departmentId || !positionId || !startDate) {
      setError('Vui lòng điền đầy đủ các thông tin bắt buộc.')
      return
    }
    if (endDate.trim() && endDate.trim() < startDate) {
      setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.')
      return
    }

    if (grantApproval && (!eligibleAssignment || grantReason.trim().length < 10)) {
      setError('Chọn phân công có hiệu lực hôm nay và nhập lý do cấp quyền từ 10 ký tự.')
      return
    }

    setPending(true)
    setError('')
    try {
      await createAssignment({
        employee_id: Number(employeeId),
        department_id: Number(departmentId),
        position_id: Number(positionId),
        start_date: startDate,
        end_date: endDate.trim() ? endDate.trim() : null,
        is_primary: isPrimary,
      })
      onCreated()
      if (grantApproval && approvalDomain && initialAccount) {
        try {
          await grantDomainOwner(approvalDomain, initialAccount.user_id, grantReason.trim())
          void client.invalidateQueries({ queryKey: approvalManagementKey })
          void client.invalidateQueries({ queryKey: ['admin', 'approval-history'] })
          void client.invalidateQueries({ queryKey: ['manager', 'reviews'] })
          toast.success('Đã cấp quyền phê duyệt quy tắc dữ liệu.')
        } catch {
          setAssignmentSaved(true)
          setError(
            'Đã lưu phân công. Chưa cấp được quyền phê duyệt. Có thể kiểm tra và cấp lại từ mục Quyền phê duyệt dữ liệu.'
          )
          return
        }
      }
      onOpenChange(false)
    } catch (cause: unknown) {
      const msg = getApiErrorMessage(cause, 'Không thể tạo phân công.')
      setError(msg)
      toast.error(msg)
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !pending && onOpenChange(open)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Briefcase className="size-5 text-indigo-600" />
            {initialAccount
              ? `Phân công đơn vị: ${initialAccount.username}`
              : 'Tạo phân công nhân sự mới'}
          </DialogTitle>
          <DialogDescription>
            Phân công nhân viên vào phòng ban và chức vụ đang hiệu lực để mở quyền xử lý nghiệp vụ
            theo đơn vị.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4 pt-2" onSubmit={(e) => void handleSubmit(e)}>
          {selectedEmployee ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-slate-50 p-3 text-xs">
              <div>
                <p className="font-semibold text-slate-900">
                  {selectedEmployee.full_name}
                  {selectedEmployee.employee_code && (
                    <span className="ml-2 font-mono text-slate-600">
                      ({selectedEmployee.employee_code})
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-500">Mã hồ sơ: #{employeeId}</p>
              </div>
              {!initialAccount?.employee_id && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedEmployee(null)
                    setEmployeeId('')
                  }}
                >
                  Đổi nhân viên
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">Tìm và chọn nhân viên</label>
              <Input
                type="search"
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc mã nhân viên…"
              />
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border p-1.5 text-xs">
                {employeesQuery.isPending && (
                  <p className="text-slate-500">Đang tải danh sách nhân viên…</p>
                )}
                {employeesQuery.data?.map((emp) => (
                  <button
                    key={emp.employee_id}
                    type="button"
                    onClick={() => {
                      setSelectedEmployee(emp)
                      setEmployeeId(String(emp.employee_id))
                    }}
                    className="flex w-full items-center justify-between rounded p-1.5 text-left hover:bg-slate-100"
                  >
                    <span>
                      {emp.full_name} {emp.employee_code && `(${emp.employee_code})`}
                    </span>
                    <span className="font-mono text-slate-500">#{emp.employee_id}</span>
                  </button>
                ))}
                {employeesQuery.data?.length === 0 && (
                  <p className="text-slate-500">Không tìm thấy nhân viên phù hợp.</p>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">
                  Hoặc nhập mã nhân viên (ID)
                </label>
                <Input
                  type="number"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="vd. 1"
                  required
                />
              </div>
            </div>
          )}

          {employeeId && (
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <p className="text-xs font-semibold text-slate-700">Phân công hiện có</p>
              {existingAssignments.isPending ? (
                <p className="text-[11px] text-slate-500">Đang kiểm tra phân công…</p>
              ) : existingAssignments.data && existingAssignments.data.length > 0 ? (
                <ul className="space-y-1 text-xs">
                  {existingAssignments.data.map((a) => (
                    <li
                      key={a.assignment_id}
                      className="shadow-2xs flex flex-wrap items-center justify-between gap-2 rounded bg-white px-2 py-1.5"
                    >
                      <span>
                        <span className="font-medium text-slate-900">{a.department_name}</span> ·{' '}
                        {a.position_name}
                        {a.is_primary && (
                          <span className="ml-1.5 rounded bg-indigo-50 px-1 py-0.5 text-[10px] font-medium text-indigo-700">
                            Chính
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {a.start_date}
                        {a.end_date ? ` → ${a.end_date}` : ' → nay'} ({a.status})
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-amber-700">
                  Nhân viên này chưa có bản ghi phân công nào.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Phòng ban hoạt động</label>
              <select
                aria-label="Phòng ban hoạt động"
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value)
                  setGrantApproval(false)
                }}
                required
                className="block h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">-- Chọn phòng ban --</option>
                {orgQuery.data?.departments?.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.department_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Chức vụ</label>
              <select
                aria-label="Chức vụ"
                value={positionId}
                onChange={(e) => setPositionId(e.target.value)}
                required
                className="block h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">-- Chọn chức vụ --</option>
                {orgQuery.data?.positions?.map((p) => (
                  <option key={p.position_id} value={p.position_id}>
                    {p.position_code ? `${p.position_name} (${p.position_code})` : p.position_name}
                  </option>
                ))}
              </select>
              {orgQuery.data && orgQuery.data.positions.length === 0 && (
                <p className="text-[11px] text-amber-700">
                  Chưa có chức vụ nào trong danh mục (cần nạp dữ liệu HR hoặc seed).
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Ngày bắt đầu</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">
                Ngày kết thúc (tùy chọn)
              </label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="size-4 rounded text-indigo-600"
            />
            Phân công chính
          </label>

          {mismatch && (
            <p
              className="rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800"
              data-testid="assignment-mismatch"
            >
              {mismatch}
            </p>
          )}

          {approvalDomain && !assignmentSaved && (
            <div className="space-y-2 rounded-lg border p-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={grantApproval}
                  onChange={(e) => setGrantApproval(e.target.checked)}
                />
                Cấp quyền phê duyệt quy tắc dữ liệu
              </label>
              {grantApproval && (
                <label className="grid gap-1 text-sm">
                  Lý do cấp quyền
                  <Input
                    required
                    minLength={10}
                    maxLength={2000}
                    value={grantReason}
                    onChange={(e) => setGrantReason(e.target.value)}
                  />
                </label>
              )}
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="rounded border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              {assignmentSaved ? 'Đóng' : 'Hủy'}
            </Button>
            <Button type="submit" disabled={pending || assignmentSaved}>
              {pending ? 'Đang tạo…' : mismatch ? 'Vẫn phân công' : 'Xác nhận phân công'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Main Admin View */
export function UsersView() {
  const { user, roles } = useAuth()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'accounts' | 'owners' | 'audit' | 'sessions'>(
    'accounts'
  )

  // Search & Pagination
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 20

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [linkingAccount, setLinkingAccount] = useState<Account | null>(null)
  const [assigningAccount, setAssigningAccount] = useState<Account | null>(null)

  // Audit filter state
  const [auditOffset, setAuditOffset] = useState(0)

  // Has both ADMIN and DATA_ADMIN
  const hasAdmin = roles.includes('ADMIN')
  const hasDataAdmin = roles.includes('DATA_ADMIN')
  const canSwitchWorkspace = hasAdmin && hasDataAdmin

  // Queries
  const summary = useQuery({ queryKey: ['admin', 'summary'], queryFn: getAccountSummary })
  const accounts = useQuery({
    queryKey: ['admin', 'accounts', search, offset],
    queryFn: () => listAccounts(search, offset, limit),
  })
  // Toàn bộ tài khoản (tối đa 100) để tìm việc cần xử lý, không phụ thuộc trang đang xem.
  const allAccounts = useQuery({
    queryKey: ['admin', 'accounts', 'all'],
    queryFn: () => listAccounts('', 0, 100),
  })
  const approvals = useQuery({ queryKey: approvalManagementKey, queryFn: getApprovalManagement })
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
  const todos = allAccounts.data
    ? adminTodos(allAccounts.data, approvals.data?.grants, today, approvals.data?.candidates)
    : []
  const readinessCounts = (allAccounts.data ?? []).reduce(
    (counts, account) => {
      const { state } = accountReadiness(account, today)
      if (state === 'ready') counts.ready += 1
      else if (state === 'locked') counts.locked += 1
      else counts.issues += 1
      return counts
    },
    { ready: 0, issues: 0, locked: 0 }
  )
  const [readinessFilter, setReadinessFilter] = useState<'all' | 'issues' | 'locked'>('all')
  const visibleAccounts = (accounts.data ?? [])
    .map((account) => ({ account, readiness: accountReadiness(account, today) }))
    .filter(({ readiness }) =>
      readinessFilter === 'all'
        ? true
        : readinessFilter === 'locked'
          ? readiness.state === 'locked'
          : readiness.state !== 'ready' && readiness.state !== 'locked'
    )
    .sort((a, b) => READINESS_ORDER[a.readiness.state] - READINESS_ORDER[b.readiness.state])

  function fixTodo(todo: AdminTodo) {
    if (todo.fix === 'approvers') setActiveTab('owners')
    else if (todo.account && todo.fix === 'edit') setEditingAccount(todo.account)
    else if (todo.account && todo.fix === 'link') setLinkingAccount(todo.account)
    else if (todo.account && todo.fix === 'assign') setAssigningAccount(todo.account)
  }

  const auditLogs = useQuery({
    queryKey: ['admin', 'audit-events', auditOffset],
    queryFn: () => listAuditEvents(auditOffset, 20),
    enabled: activeTab === 'audit',
  })

  function handleAccountCreated(userId: number) {
    notifySuccess(`Tạo tài khoản thành công! Mã tài khoản: #${userId}`)
  }

  function notifySuccess(message: string) {
    toast.success(message)
    void queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  function handleEmployeeLinked() {
    notifySuccess('Liên kết hồ sơ nhân viên thành công!')
  }

  function handleAssignmentCreated() {
    notifySuccess('Tạo phân công nhân sự thành công!')
    void queryClient.invalidateQueries({ queryKey: approvalManagementKey })
    void queryClient.invalidateQueries({ queryKey: ['manager', 'reviews'] })
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={<Users />}
        breadcrumb={['Quản trị hệ thống', 'Quản lý tài khoản & phân quyền']}
        title="Quản trị tài khoản & Phân quyền"
        description="Tạo tài khoản, gán vai trò và phân công phòng ban để nhân viên vào được trang làm việc."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="positive" onClick={() => setShowCreateModal(true)}>
              <UserPlus className="mr-1.5 size-4" />
              Tạo tài khoản mới
            </Button>
          </div>
        }
      />

      {/* Workspace Switcher Banner for dual-role users (ADMIN + DATA_ADMIN) */}
      {canSwitchWorkspace && (
        <div className="shadow-xs flex flex-col items-start justify-between gap-3 rounded-lg border border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/80 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white">
              <Database className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Không gian làm việc kép
                </span>
                <Tag tone="indigo">ADMIN & DATA_ADMIN</Tag>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Tài khoản của bạn có đủ quyền vận hành nguồn dữ liệu, dataset hoặc pipeline. Chuyển
                sang không gian Quản trị Dữ liệu để thực hiện.
              </p>
            </div>
          </div>
          <Link href="/data">
            <Button size="sm" className="bg-indigo-600 text-white hover:bg-indigo-700">
              Chuyển sang Quản trị Dữ liệu
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
          </Link>
        </div>
      )}

      {allAccounts.data && <AdminTodoList todos={todos} onFix={fixTodo} />}

      {summary.data && (
        <KpiStrip label="Chỉ số tài khoản">
          <KpiItem label="Tổng số tài khoản" value={formatNumber(summary.data.total)} />
          <KpiItem
            label="Sẵn sàng làm việc"
            value={formatNumber(readinessCounts.ready)}
            tone="success"
          />
          <KpiItem
            label="Chưa dùng được"
            value={formatNumber(readinessCounts.issues)}
            tone={readinessCounts.issues > 0 ? 'warning' : undefined}
          />
          <KpiItem label="Đã khóa" value={formatNumber(summary.data.total - summary.data.active)} />
        </KpiStrip>
      )}

      {/* Main Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as typeof activeTab)}>
        <TabsList className="h-11 w-full justify-start overflow-x-auto rounded-lg border bg-slate-100/70 p-1">
          <TabsTrigger
            value="accounts"
            onClick={() => setActiveTab('accounts')}
            className="gap-2 text-xs font-semibold"
          >
            <Users className="size-4" />
            Tài khoản ({summary.data?.total ?? accounts.data?.length ?? '…'})
          </TabsTrigger>
          <TabsTrigger
            value="owners"
            onClick={() => setActiveTab('owners')}
            className="gap-2 text-xs font-semibold"
          >
            <ShieldCheck className="size-4" />
            Quyền phê duyệt dữ liệu
          </TabsTrigger>
          <TabsTrigger
            value="audit"
            onClick={() => setActiveTab('audit')}
            className="gap-2 text-xs font-semibold"
          >
            <History className="size-4" />
            Nhật ký thay đổi quyền
          </TabsTrigger>
          <TabsTrigger
            value="sessions"
            onClick={() => setActiveTab('sessions')}
            className="gap-2 text-xs font-semibold"
          >
            <Lock className="size-4" />
            Phiên đăng nhập
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: ACCOUNTS LIST */}
        <TabsContent value="accounts" className="space-y-4 pt-2">
          <FilterForm
            autoSubmit={false}
            onSubmit={() => {
              setSearch(searchInput.trim())
              setOffset(0)
            }}
          >
            <label className="relative">
              <span className="sr-only">Tìm theo tên đăng nhập</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-3 size-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                className={`${filterControlClassName} w-64 pl-8`}
                placeholder="Tìm theo tên đăng nhập…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </label>
          </FilterForm>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo tình trạng">
            {(
              [
                ['all', 'Tất cả'],
                ['issues', `Chưa dùng được (${readinessCounts.issues})`],
                ['locked', `Đã khóa (${readinessCounts.locked})`],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                variant={readinessFilter === value ? 'default' : 'outline'}
                aria-pressed={readinessFilter === value}
                onClick={() => setReadinessFilter(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          <Card
            title="Tài khoản"
            subtitle="Tài khoản chưa dùng được xếp lên đầu. Nhân viên cần cả vai trò và phân công đúng phòng."
          >
            <p className="mb-4 text-xs text-slate-500">
              Hiển thị từ {offset + 1} đến {offset + (accounts.data?.length ?? 0)}
            </p>

            {/* Loading & Error States */}
            {accounts.isPending && (
              <p className="py-6 text-center text-sm text-slate-500" role="status">
                Đang tải danh sách tài khoản…
              </p>
            )}
            {accounts.isError && (
              <p className="py-4 text-sm text-rose-700" role="alert">
                {getApiErrorMessage(accounts.error, 'Không thể tải danh sách tài khoản.')}
              </p>
            )}

            {accounts.data?.length === 0 && !accounts.isPending && (
              <EmptyState
                title="Không tìm thấy tài khoản phù hợp"
                description="Thử tìm kiếm với từ khóa khác hoặc tạo tài khoản mới."
              />
            )}

            {/* Table */}
            {accounts.data && accounts.data.length > 0 && visibleAccounts.length === 0 && (
              <EmptyState title="Không có tài khoản nào ở tình trạng này trên trang đang xem" />
            )}
            {visibleAccounts.length > 0 && (
              <div className="rounded-md border">
                <table className="w-full table-fixed text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-700">
                    <tr>
                      <th scope="col" className="w-[22%] p-3">
                        Tài khoản
                      </th>
                      <th scope="col" className="hidden w-[17%] p-3 md:table-cell">
                        Vai trò
                      </th>
                      <th scope="col" className="hidden w-[17%] p-3 lg:table-cell">
                        Phòng ban
                      </th>
                      <th scope="col" className="p-3">
                        Dùng được
                      </th>
                      <th scope="col" className="w-[13%] p-3 text-right">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleAccounts.map(({ account: acc, readiness }) => {
                      const isSelf = String(acc.user_id) === String(user?.id)
                      return (
                        <tr key={acc.user_id} className="align-top hover:bg-slate-50/70">
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-slate-900">{acc.username}</p>
                              {isSelf && <Tag tone="slate">Bạn</Tag>}
                            </div>
                            {acc.full_name && (
                              <p className="truncate text-[11px] text-slate-600">{acc.full_name}</p>
                            )}
                            <p className="text-[11px] text-slate-500">
                              {acc.last_login_at
                                ? `Đăng nhập ${formatDate(acc.last_login_at)}`
                                : 'Chưa đăng nhập lần nào'}
                            </p>
                          </td>
                          <td className="hidden p-3 md:table-cell">
                            <div className="flex flex-wrap gap-1">
                              {acc.roles.length > 0 ? (
                                acc.roles.map((role) => (
                                  <Tag key={role} tone={ROLE_TONE[role as RoleCode] ?? 'slate'}>
                                    {ROLE_DEFINITIONS[role as RoleCode]?.name ?? role}
                                  </Tag>
                                ))
                              ) : (
                                <span className="text-slate-400">Chưa có vai trò</span>
                              )}
                            </div>
                          </td>
                          <td className="hidden p-3 lg:table-cell">
                            {acc.departments.length > 0 ? (
                              <ul className="space-y-0.5">
                                {acc.departments.map((d) => (
                                  <li key={d.department_id} className="text-slate-800">
                                    {d.department_name}
                                    <span className="block text-[11px] text-slate-500">
                                      {d.end_date
                                        ? `đến ${formatDate(d.end_date)}`
                                        : 'không thời hạn'}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-slate-400">
                                {readiness.fix === 'link' || readiness.fix === 'assign'
                                  ? acc.employee_id
                                    ? 'Chưa phân công'
                                    : 'Chưa gắn hồ sơ'
                                  : 'Không cần'}
                              </span>
                            )}
                          </td>
                          <td className="p-3" data-testid={`readiness-${acc.username}`}>
                            <Tag tone={readiness.tone}>
                              {readiness.state === 'ready' ? '✓ ' : ''}
                              {readiness.label}
                            </Tag>
                            {readiness.detail && (
                              <p className="mt-1 text-[11px] text-slate-600">{readiness.detail}</p>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              {!acc.employee_id && (
                                <Button
                                  size="sm"
                                  variant={readiness.fix === 'link' ? 'default' : 'outline'}
                                  onClick={() => setLinkingAccount(acc)}
                                  title="Gắn tài khoản với hồ sơ nhân sự để phân công phòng ban"
                                >
                                  <LinkIcon className="mr-1 size-3.5" />
                                  Gắn hồ sơ
                                </Button>
                              )}
                              {acc.employee_id && (
                                <Button
                                  variant={readiness.fix === 'assign' ? 'default' : 'outline'}
                                  size="sm"
                                  onClick={() => setAssigningAccount(acc)}
                                  title="Xem, thêm hoặc gia hạn phân công phòng ban"
                                >
                                  <Briefcase className="mr-1 size-3.5" />
                                  Phân công
                                </Button>
                              )}
                              <Button
                                variant={readiness.fix === 'edit' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setEditingAccount(acc)}
                                title="Đổi vai trò hoặc khóa/mở khóa tài khoản"
                              >
                                Sửa quyền
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Hiển thị trang {Math.floor(offset / limit) + 1}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - limit))}
                >
                  Trang trước
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(accounts.data?.length ?? 0) < limit}
                  onClick={() => setOffset(offset + limit)}
                >
                  Trang sau
                </Button>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 2: DOMAIN OWNERS */}
        <TabsContent value="owners" className="pt-2">
          <DomainOwners canManage />
        </TabsContent>

        {/* TAB 4: AUDIT LOGS */}
        <TabsContent value="audit" className="space-y-4 pt-2">
          <Card
            title="Nhật ký thay đổi quyền"
            subtitle="Ghi nhận đăng nhập thành công, tạo tài khoản, đổi vai trò, khóa/mở khóa, liên kết hồ sơ và thêm phân công"
          >
            {auditLogs.isPending && (
              <p className="py-6 text-center text-xs text-slate-500">Đang tải nhật ký kiểm toán…</p>
            )}
            {auditLogs.isError && (
              <p className="py-4 text-xs text-rose-700">
                {getApiErrorMessage(auditLogs.error, 'Không thể tải nhật ký kiểm toán.')}
              </p>
            )}
            {auditLogs.data?.length === 0 && !auditLogs.isPending && (
              <EmptyState
                title="Chưa có sự kiện kiểm toán"
                description="Các hành động liên quan đến tài khoản và quyền sẽ được ghi lại tại đây."
              />
            )}

            {auditLogs.data && auditLogs.data.length > 0 && (
              <div className="overflow-x-auto rounded border">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-2.5">Thời điểm</th>
                      <th className="p-2.5">Người thực hiện</th>
                      <th className="p-2.5">Hành động</th>
                      <th className="p-2.5">Mã đối tượng</th>
                      <th className="p-2.5">Kết quả</th>
                      <th className="p-2.5">Chi tiết thay đổi / Mã lỗi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.data.map((evt) => (
                      <tr key={evt.event_id} className="hover:bg-slate-50/60">
                        <td className="p-2.5 text-slate-600">
                          {evt.occurred_at.slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="p-2.5 font-medium text-slate-900">{evt.username}</td>
                        <td className="p-2.5">{AUDIT_ACTIONS[evt.action] ?? evt.action}</td>
                        <td className="p-2.5 font-mono text-slate-600">
                          {evt.target_id ? `#${evt.target_id}` : '—'}
                        </td>
                        <td className="p-2.5">
                          <Tag tone={evt.outcome === 'SUCCESS' ? 'emerald' : 'rose'}>
                            {evt.outcome === 'SUCCESS' ? 'Thành công' : 'Bị từ chối'}
                          </Tag>
                        </td>
                        <td className="p-2.5">
                          {evt.error_code && (
                            <code className="rounded bg-rose-50 px-1 py-0.5 text-rose-700">
                              {evt.error_code}
                            </code>
                          )}
                          {evt.changes && (
                            <details className="mt-1">
                              <summary className="cursor-pointer text-[11px] text-indigo-600 hover:underline">
                                Xem thay đổi
                              </summary>
                              <pre className="mt-1 max-w-xs overflow-auto rounded bg-slate-100 p-2 text-[10px] text-slate-800">
                                {JSON.stringify(evt.changes, null, 2)}
                              </pre>
                            </details>
                          )}
                          {!evt.error_code && !evt.changes && '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Hiển thị trang {Math.floor(auditOffset / 20) + 1}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={auditOffset === 0}
                  onClick={() => setAuditOffset(Math.max(0, auditOffset - 20))}
                >
                  Trang trước
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(auditLogs.data?.length ?? 0) < 20}
                  onClick={() => setAuditOffset(auditOffset + 20)}
                >
                  Trang sau
                </Button>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 5: SESSIONS */}
        <TabsContent value="sessions" className="pt-2">
          <SessionsPanel />
        </TabsContent>
      </Tabs>

      {/* DIALOGS */}
      {showCreateModal && (
        <CreateAccountModal onOpenChange={setShowCreateModal} onCreated={handleAccountCreated} />
      )}

      {editingAccount && (
        <EditAccessModal
          account={editingAccount}
          currentUserId={user?.id}
          onOpenChange={(open) => !open && setEditingAccount(null)}
          onSaved={notifySuccess}
        />
      )}

      {linkingAccount && (
        <LinkEmployeeModal
          account={linkingAccount}
          onOpenChange={(open) => !open && setLinkingAccount(null)}
          onLinked={handleEmployeeLinked}
        />
      )}

      {assigningAccount !== null && (
        <CreateAssignmentModal
          initialAccount={assigningAccount}
          onOpenChange={(open) => {
            if (!open) {
              setAssigningAccount(null)
            }
          }}
          onCreated={handleAssignmentCreated}
        />
      )}
    </div>
  )
}
