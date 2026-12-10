import type { RoleCode } from '@/types/roles'

export interface MockAccount {
  id: number
  username: string
  email: string
  full_name: string
  role: RoleCode
  label: string
  department_id?: number
  department_code?: string
  department_name?: string
  domain?: 'academic' | 'admissions' | 'hr'
}

export const MOCK_ACCOUNTS: MockAccount[] = [
  {
    id: 1,
    username: 'data_admin',
    email: 'data.admin@dtu.edu.vn',
    full_name: 'Nguyễn Minh Quân',
    role: 'DATA_ADMIN',
    label: 'Quản trị Dữ liệu',
  },
  {
    id: 2,
    username: 'academic_manager',
    email: 'dt.manager@dtu.edu.vn',
    full_name: 'TS. Trần Thu Hà',
    role: 'ACADEMIC_MANAGER',
    label: 'TP Đào tạo',
    department_id: 101,
    department_code: 'PDT',
    department_name: 'Phòng Đào tạo',
    domain: 'academic',
  },
  {
    id: 3,
    username: 'admissions_manager',
    email: 'ts.manager@dtu.edu.vn',
    full_name: 'ThS. Lê Hoàng Nam',
    role: 'ADMISSIONS_MANAGER',
    label: 'TP Tuyển sinh',
    department_id: 102,
    department_code: 'PTS',
    department_name: 'Phòng Tuyển sinh',
    domain: 'admissions',
  },
  {
    id: 4,
    username: 'hr_manager',
    email: 'ns.manager@dtu.edu.vn',
    full_name: 'ThS. Phạm Ngọc Anh',
    role: 'HR_MANAGER',
    label: 'TP Nhân sự',
    department_id: 103,
    department_code: 'PNS',
    department_name: 'Phòng Tổ chức - Nhân sự',
    domain: 'hr',
  },
  {
    id: 5,
    username: 'academic_staff',
    email: 'dt.staff@dtu.edu.vn',
    full_name: 'Đỗ Thanh Tùng',
    role: 'ACADEMIC_STAFF',
    label: 'NV Đào tạo',
    department_id: 101,
    department_code: 'PDT',
    department_name: 'Phòng Đào tạo',
    domain: 'academic',
  },
  {
    id: 6,
    username: 'admissions_staff',
    email: 'ts.staff@dtu.edu.vn',
    full_name: 'Võ Thị Mai Lan',
    role: 'ADMISSIONS_STAFF',
    label: 'NV Tuyển sinh',
    department_id: 102,
    department_code: 'PTS',
    department_name: 'Phòng Tuyển sinh',
    domain: 'admissions',
  },
  {
    id: 7,
    username: 'hr_staff',
    email: 'ns.staff@dtu.edu.vn',
    full_name: 'Huỳnh Gia Bảo',
    role: 'HR_STAFF',
    label: 'NV Nhân sự',
    department_id: 103,
    department_code: 'PNS',
    department_name: 'Phòng Tổ chức - Nhân sự',
    domain: 'hr',
  },
  {
    id: 8,
    username: 'viewer',
    email: 'bgh@dtu.edu.vn',
    full_name: 'PGS.TS. Nguyễn Đức Thắng',
    role: 'VIEWER',
    label: 'Ban Giám hiệu',
  },
  {
    id: 9,
    username: 'admin',
    email: 'admin@dtu.edu.vn',
    full_name: 'Quản trị Hệ thống',
    role: 'ADMIN',
    label: 'Quản trị Hệ thống',
  },
]

function toBase64Url(obj: unknown): string {
  const json = JSON.stringify(obj)
  return Buffer.from(json, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

export function createMockJwt(account: MockAccount): string {
  const header = toBase64Url({ alg: 'HS256', typ: 'JWT' })
  const payload = toBase64Url({
    sub: String(account.id),
    username: account.username,
    email: account.email,
    full_name: account.full_name,
    role: account.role,
    roles: [account.role],
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  })
  return `${header}.${payload}.mock_sig_v1`
}

export function findMockAccount(identifier: string): MockAccount {
  const normalized = identifier.trim().toLowerCase()
  const exact = MOCK_ACCOUNTS.find(
    (acc) =>
      acc.username.toLowerCase() === normalized ||
      acc.email.toLowerCase() === normalized ||
      acc.role.toLowerCase() === normalized
  )
  if (exact) return exact

  if (normalized.includes('viewer') || normalized.includes('bgh')) {
    return MOCK_ACCOUNTS.find((a) => a.role === 'VIEWER')!
  }
  if (normalized.includes('admissions') || normalized.includes('tuyen')) {
    return normalized.includes('staff') || normalized.includes('nv')
      ? MOCK_ACCOUNTS.find((a) => a.role === 'ADMISSIONS_STAFF')!
      : MOCK_ACCOUNTS.find((a) => a.role === 'ADMISSIONS_MANAGER')!
  }
  if (normalized.includes('hr') || normalized.includes('nhan')) {
    return normalized.includes('staff') || normalized.includes('nv')
      ? MOCK_ACCOUNTS.find((a) => a.role === 'HR_STAFF')!
      : MOCK_ACCOUNTS.find((a) => a.role === 'HR_MANAGER')!
  }
  if (normalized.includes('academic') || normalized.includes('dao')) {
    return normalized.includes('staff') || normalized.includes('nv')
      ? MOCK_ACCOUNTS.find((a) => a.role === 'ACADEMIC_STAFF')!
      : MOCK_ACCOUNTS.find((a) => a.role === 'ACADEMIC_MANAGER')!
  }
  if (normalized.includes('staff')) {
    return MOCK_ACCOUNTS.find((a) => a.role === 'ACADEMIC_STAFF')!
  }
  if (normalized.includes('manager')) {
    return MOCK_ACCOUNTS.find((a) => a.role === 'ACADEMIC_MANAGER')!
  }
  if (normalized === 'admin') {
    return MOCK_ACCOUNTS.find((a) => a.role === 'ADMIN')!
  }
  return MOCK_ACCOUNTS[0]!
}

export function getAccountFromToken(token?: string | null): MockAccount {
  if (!token) return MOCK_ACCOUNTS[0]!
  try {
    const parts = token.split('.')
    if (parts.length !== 3 || !parts[1]) return MOCK_ACCOUNTS[0]!
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(Buffer.from(base64, 'base64').toString('utf-8')) as Record<
      string,
      unknown
    >
    const username = typeof payload.username === 'string' ? payload.username : ''
    const role = typeof payload.role === 'string' ? payload.role : ''
    return findMockAccount(username || role)
  } catch {
    return MOCK_ACCOUNTS[0]!
  }
}

export function buildMockLoginResponse(account: MockAccount) {
  const access_token = createMockJwt(account)
  return {
    access_token,
    refresh_token: `mock_refresh_${account.username}`,
    token_type: 'bearer',
    user: {
      id: account.id,
      user_id: account.id,
      username: account.username,
      email: account.email,
      full_name: account.full_name,
      role: account.role,
      roles: [account.role],
      is_active: true,
    },
  }
}
