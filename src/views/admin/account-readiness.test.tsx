import { describe, expect, it } from 'vitest'

import type { Account } from '@/api/admin/client'
import type { ManagedApprovalGrant } from '@/api/shared/domain-owners'

import { accountReadiness, adminTodos, assignmentMismatch } from './account-readiness'

const TODAY = '2026-12-11'

function account(overrides: Partial<Account>): Account {
  return {
    user_id: 1,
    username: 'duc',
    full_name: null,
    is_active: true,
    roles: ['ACADEMIC_STAFF'],
    employee_id: 4,
    departments: [
      {
        department_id: 2,
        department_code: 'PDT',
        department_name: 'Phòng Đào tạo',
        end_date: null,
      },
    ],
    ...overrides,
  }
}

function grant(domain: string): ManagedApprovalGrant {
  return {
    grant_id: domain,
    domain,
    user_id: 9,
    username: 'x',
    granted_by_name: null,
    granted_at: TODAY,
    reason: 'r',
    effective: true,
  }
}

describe('accountReadiness', () => {
  it('nhân viên có vai trò và phân công đúng phòng là sẵn sàng', () => {
    expect(accountReadiness(account({}), TODAY).state).toBe('ready')
  })

  it('quản trị viên không cần phân công phòng ban', () => {
    expect(
      accountReadiness(account({ roles: ['ADMIN'], employee_id: null, departments: [] }), TODAY)
        .state
    ).toBe('ready')
  })

  it('báo thiếu hồ sơ, thiếu phân công, lệch phòng và sắp hết hạn', () => {
    expect(accountReadiness(account({ employee_id: null, departments: [] }), TODAY).state).toBe(
      'no_profile'
    )
    expect(accountReadiness(account({ departments: [] }), TODAY).state).toBe('no_assignment')
    const wrong = accountReadiness(
      account({
        departments: [
          { department_id: 3, department_code: 'PNS', department_name: 'Phòng Nhân sự' },
        ],
      }),
      TODAY
    )
    expect(wrong.state).toBe('wrong_department')
    expect(wrong.detail).toBe('Vai trò cần Phòng Đào tạo, đang phân công Phòng Nhân sự.')
    const expiring = accountReadiness(
      account({
        departments: [
          {
            department_id: 2,
            department_code: 'PDT',
            department_name: 'Phòng Đào tạo',
            end_date: '2026-12-31',
          },
        ],
      }),
      TODAY
    )
    expect(expiring).toMatchObject({ state: 'expiring', label: 'Hết hạn 31/12/2026' })
    expect(accountReadiness(account({ is_active: false }), TODAY).state).toBe('locked')
  })
})

describe('adminTodos', () => {
  it('gom tài khoản theo vấn đề và báo phòng chưa có người phê duyệt', () => {
    const todos = adminTodos(
      [account({}), account({ user_id: 2, username: 'toanhl', departments: [] })],
      [grant('academic'), grant('hr')],
      TODAY
    )
    expect(todos.map((todo) => todo.text)).toEqual([
      '1 tài khoản có vai trò nhưng chưa phân công phòng ban: toanhl',
      'Phòng Tuyển sinh chưa có người phê duyệt dữ liệu, cấu hình nạp mới của phòng sẽ không được duyệt',
    ])
    expect(todos[0]).toMatchObject({ fix: 'assign', account: { username: 'toanhl' } })
  })
})

describe('assignmentMismatch', () => {
  it('cảnh báo khi chọn phòng không khớp vai trò', () => {
    expect(assignmentMismatch(['ACADEMIC_STAFF'], 'PDT')).toBeNull()
    expect(assignmentMismatch(['ADMIN'], 'PNS')).toBeNull()
    expect(assignmentMismatch(['ACADEMIC_STAFF'], 'PNS')).toContain(
      'chỉ làm việc với Phòng Đào tạo'
    )
  })
})
