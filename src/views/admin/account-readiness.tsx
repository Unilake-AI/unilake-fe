'use client'

import { AlertTriangle, CheckCircle2 } from 'lucide-react'

import type { Account } from '@/api/admin/client'
import type { ApprovalCandidate, ManagedApprovalGrant } from '@/api/shared/domain-owners'
import { Button } from '@/components/ui/button'
import { ROLE_DEFINITIONS } from '@/config/roles'
import type { StatusTone } from '@/types/page/page-parts'
import type { RoleCode } from '@/types/roles'

/** Phòng ban mà vai trò nghiệp vụ cần được phân công vào mới dùng được trang nghiệp vụ. */
export const ROLE_DEPARTMENT: Partial<Record<RoleCode, { code: string; name: string }>> = {
  HR_MANAGER: { code: 'PNS', name: 'Phòng Nhân sự' },
  HR_STAFF: { code: 'PNS', name: 'Phòng Nhân sự' },
  ACADEMIC_MANAGER: { code: 'PDT', name: 'Phòng Đào tạo' },
  ACADEMIC_STAFF: { code: 'PDT', name: 'Phòng Đào tạo' },
  ADMISSIONS_MANAGER: { code: 'PTS', name: 'Phòng Tuyển sinh' },
  ADMISSIONS_STAFF: { code: 'PTS', name: 'Phòng Tuyển sinh' },
}

/** Lĩnh vực phê duyệt dữ liệu của từng phòng. */
export const APPROVAL_DOMAINS = [
  { domain: 'admissions', name: 'Phòng Tuyển sinh' },
  { domain: 'academic', name: 'Phòng Đào tạo' },
  { domain: 'hr', name: 'Phòng Nhân sự' },
] as const

export const EXPIRING_DAYS = 30

export type ReadinessState =
  'locked' | 'no_role' | 'no_profile' | 'no_assignment' | 'wrong_department' | 'expiring' | 'ready'

export interface Readiness {
  state: ReadinessState
  label: string
  detail?: string
  tone: StatusTone
  /** Việc admin cần làm; không có nghĩa là không có việc. */
  fix?: 'edit' | 'link' | 'assign'
}

/** Thứ tự đưa tài khoản có vấn đề lên đầu bảng. */
export const READINESS_ORDER: Record<ReadinessState, number> = {
  wrong_department: 0,
  no_assignment: 1,
  no_profile: 2,
  no_role: 3,
  expiring: 4,
  ready: 5,
  locked: 6,
}

export function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-')
  return `${day}/${month}/${year}`
}

function daysUntil(date: string, today: string) {
  return Math.round((Date.parse(date.slice(0, 10)) - Date.parse(today)) / 86_400_000)
}

function neededDepartments(roles: string[]) {
  const needed = new Map<string, string>()
  for (const role of roles) {
    const department = ROLE_DEPARTMENT[role as RoleCode]
    if (department) needed.set(department.code, department.name)
  }
  return needed
}

function matchesDepartment(
  department: Account['departments'][number],
  code: string,
  name: string
): boolean {
  return department.department_code
    ? department.department_code === code
    : department.department_name === name
}

/** Tài khoản đã đủ vai trò và phân công để vào trang làm việc chưa. */
export function accountReadiness(account: Account, today: string): Readiness {
  if (!account.is_active) return { state: 'locked', label: 'Đã khóa', tone: 'slate' }
  if (account.roles.length === 0) {
    return {
      state: 'no_role',
      label: 'Chưa có vai trò',
      detail: 'Đăng nhập được nhưng không vào được trang nào.',
      tone: 'amber',
      fix: 'edit',
    }
  }
  const needed = neededDepartments(account.roles)
  if (needed.size === 0) return { state: 'ready', label: 'Sẵn sàng', tone: 'emerald' }
  const neededNames = [...needed.values()].join(', ')
  if (!account.employee_id) {
    return {
      state: 'no_profile',
      label: 'Chưa gắn hồ sơ nhân sự',
      detail: `Cần gắn hồ sơ rồi phân công vào ${neededNames}.`,
      tone: 'amber',
      fix: 'link',
    }
  }
  const departments = account.departments ?? []
  if (departments.length === 0) {
    return {
      state: 'no_assignment',
      label: 'Chưa phân công phòng ban',
      detail: `Chưa vào được trang nghiệp vụ. Cần phân công vào ${neededNames}.`,
      tone: 'amber',
      fix: 'assign',
    }
  }
  const missing = [...needed].filter(
    ([code, name]) => !departments.some((department) => matchesDepartment(department, code, name))
  )
  if (missing.length > 0) {
    return {
      state: 'wrong_department',
      label: 'Lệch phòng ban',
      detail: `Vai trò cần ${missing.map(([, name]) => name).join(', ')}, đang phân công ${departments
        .map((department) => department.department_name)
        .join(', ')}.`,
      tone: 'rose',
      fix: 'assign',
    }
  }
  const ending = departments
    .filter((department) =>
      [...needed].some(([code, name]) => matchesDepartment(department, code, name))
    )
    .map((department) => department.end_date)
    .filter((end): end is string => Boolean(end))
    .sort()[0]
  if (ending && daysUntil(ending, today) <= EXPIRING_DAYS) {
    return {
      state: 'expiring',
      label: `Hết hạn ${formatDate(ending)}`,
      detail: `Phân công hết hạn sau ${Math.max(daysUntil(ending, today), 0)} ngày, sau đó sẽ mất quyền.`,
      tone: 'amber',
      fix: 'assign',
    }
  }
  return { state: 'ready', label: 'Sẵn sàng', tone: 'emerald' }
}

export interface AdminTodo {
  key: string
  text: string
  /** Tài khoản đầu tiên cần sửa, để nút bấm mở thẳng hộp thoại. */
  account?: Account
  fix?: Readiness['fix'] | 'approvers'
}

const TODO_TEXT: Partial<Record<ReadinessState, (count: number) => string>> = {
  wrong_department: (n) => `${n} tài khoản có vai trò không khớp với phòng ban đang phân công`,
  no_assignment: (n) => `${n} tài khoản có vai trò nhưng chưa phân công phòng ban`,
  no_profile: (n) => `${n} tài khoản có vai trò nghiệp vụ nhưng chưa gắn hồ sơ nhân sự`,
  no_role: (n) => `${n} tài khoản chưa có vai trò`,
  expiring: (n) => `${n} phân công hết hạn trong ${EXPIRING_DAYS} ngày tới`,
}

/** Các việc admin cần làm: tài khoản chưa dùng được và phòng chưa có người phê duyệt. */
export function adminTodos(
  accounts: Account[],
  grants: ManagedApprovalGrant[] | undefined,
  today: string,
  candidates: ApprovalCandidate[] = []
): AdminTodo[] {
  const groups = new Map<ReadinessState, Account[]>()
  for (const account of accounts) {
    const { state } = accountReadiness(account, today)
    if (TODO_TEXT[state]) groups.set(state, [...(groups.get(state) ?? []), account])
  }
  const todos: AdminTodo[] = [...groups]
    .sort(([a], [b]) => READINESS_ORDER[a] - READINESS_ORDER[b])
    .map(([state, list]) => {
      const first = list[0]
      const names = list.map((account) => account.username).join(', ')
      return {
        key: state,
        text: `${TODO_TEXT[state]?.(list.length) ?? ''}: ${names}`,
        account: first,
        fix: first ? accountReadiness(first, today).fix : undefined,
      }
    })
  if (grants) {
    const covered = new Set(grants.filter((grant) => grant.effective).map((grant) => grant.domain))
    for (const { domain, name } of APPROVAL_DOMAINS) {
      if (!covered.has(domain)) {
        const suggested = candidates
          .filter((candidate) => candidate.domain === domain)
          .map((candidate) => candidate.username)
        todos.push({
          key: `approver-${domain}`,
          text: `${name} chưa có người phê duyệt dữ liệu, cấu hình nạp mới của phòng sẽ không được duyệt${
            suggested.length > 0 ? `. Có thể cấp cho ${suggested.join(', ')}` : ''
          }`,
          fix: 'approvers',
        })
      }
    }
  }
  return todos
}

const FIX_LABEL: Record<NonNullable<AdminTodo['fix']>, string> = {
  edit: 'Sửa quyền',
  link: 'Gắn hồ sơ',
  assign: 'Phân công',
  approvers: 'Cấp quyền phê duyệt',
}

/** Khối "việc cần xử lý" ở đầu trang quản trị tài khoản. */
export function AdminTodoList({
  todos,
  onFix,
}: {
  todos: AdminTodo[]
  onFix: (todo: AdminTodo) => void
}) {
  if (todos.length === 0) {
    return (
      <div
        className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        data-testid="admin-todos"
      >
        <CheckCircle2 className="size-4 shrink-0" />
        Mọi tài khoản đã đủ vai trò và phân công, các phòng đều có người phê duyệt dữ liệu.
      </div>
    )
  }
  return (
    <section
      className="rounded-lg border border-amber-200 bg-amber-50/60 p-4"
      data-testid="admin-todos"
    >
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <AlertTriangle className="size-4 text-amber-600" />
        {todos.length} việc cần xử lý
      </h2>
      <ul className="mt-2 divide-y divide-amber-100">
        {todos.map((todo) => (
          <li key={todo.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0 flex-1 text-sm text-slate-700">{todo.text}</span>
            {todo.fix && (
              <Button size="sm" variant="outline" onClick={() => onFix(todo)}>
                {FIX_LABEL[todo.fix]}
                {todo.account && todo.fix !== 'approvers' ? ` ${todo.account.username}` : ''}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Ghi chú gợi ý cho hộp thoại phân công khi phòng chọn không khớp vai trò. */
export function assignmentMismatch(roles: string[], departmentCode: string | undefined) {
  if (!departmentCode) return null
  const needed = neededDepartments(roles)
  if (needed.size === 0 || needed.has(departmentCode)) return null
  const roleNames = roles
    .filter((role) => ROLE_DEPARTMENT[role as RoleCode])
    .map((role) => ROLE_DEFINITIONS[role as RoleCode]?.name ?? role)
    .join(', ')
  return `Vai trò ${roleNames} chỉ làm việc với ${[...needed.values()].join(', ')}. Phân công vào phòng này sẽ không mở được trang nghiệp vụ.`
}
