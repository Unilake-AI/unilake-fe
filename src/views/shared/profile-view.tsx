'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CircleUser,
  Lock,
  Mail,
  Shield,
} from 'lucide-react'

import { API_ManagerContext } from '@/api/manager/reports'
import { Card, ErrorState, LoadingState, PageHeader, Tag } from '@/components/page/page-parts'
import {
  ROLE_DEFINITIONS,
  ROLE_PRIORITY,
  ROLE_ROUTE_PREFIXES,
  getWorkspaceForRole,
} from '@/config/roles'
import { useAuth } from '@/hooks/use-auth'
import type { RoleCode } from '@/types/roles'
import { SessionsPanel } from '@/views/admin/sessions-panel'
import { StaffProfileView } from '@/views/staff/staff-profile-view'

function getInitials(name?: string | null, username?: string | null) {
  const source = (name || username || 'U').trim()
  const parts = source.split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function getRoleCapabilities(role: RoleCode): string[] {
  const workspace = getWorkspaceForRole(role)
  if (workspace === 'STAFF') {
    return [
      'Nạp dữ liệu thuộc phạm vi phòng ban được phân công',
      'Kiểm tra cấu trúc tệp và đối chiếu danh mục tham chiếu',
      'Tiếp nhận và gửi lại dữ liệu cho các yêu cầu xử lý lỗi',
      'Theo dõi tiến độ xử lý và lịch sử các lần nạp dữ liệu',
    ]
  }
  if (workspace === 'MANAGER') {
    return [
      'Theo dõi tổng quan dữ liệu và chất lượng dữ liệu phòng ban',
      'Xem báo cáo tổng hợp theo phạm vi quản lý',
      'Phê duyệt hoặc phân công xử lý các yêu cầu dữ liệu lỗi',
    ]
  }
  if (role === 'DATA_ADMIN') {
    return [
      'Quản lý nguồn dữ liệu, bộ dữ liệu và quy tắc kiểm tra',
      'Giám sát tiến trình nạp, làm sạch và đồng bộ dữ liệu',
      'Xử lý dữ liệu cần kiểm tra lại và quản lý danh mục',
    ]
  }
  if (role === 'ADMIN') {
    return [
      'Quản lý tài khoản người dùng và phân quyền hệ thống',
      'Giám sát phiên đăng nhập và nhật ký hoạt động',
      'Cấu hình tham số vận hành toàn hệ thống',
    ]
  }
  return [
    'Tra cứu và xem báo cáo dữ liệu tổng hợp theo phạm vi được cấp',
    'Đặt câu hỏi và khai thác thông tin qua trợ lý AI',
  ]
}

type Shortcut = { label: string; href: string }

/** Việc trưởng phòng làm được, kèm đường tới đúng trang. */
const MANAGER_SHORTCUTS: Shortcut[] = [
  { label: 'Xem tổng quan và các trang phân tích của phòng', href: '/manager' },
  { label: 'Theo dõi và phân công xử lý vấn đề dữ liệu', href: '/manager/issues' },
  { label: 'Giám sát chất lượng và độ đầy đủ dữ liệu', href: '/manager/supervision' },
  { label: 'Lập báo cáo định kỳ, xuất danh sách', href: '/manager/reports' },
  { label: 'Hỏi AI về số liệu của phòng', href: '/manager/ask' },
]

function InfoRow({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium text-foreground">
        {value || <span className="font-normal text-muted-foreground">Chưa có</span>}
      </dd>
    </div>
  )
}

export function ProfileView({ role, roles }: { role: RoleCode; roles: RoleCode[] }) {
  const { user, isLoading } = useAuth()
  const switchableRoles = ROLE_PRIORITY.filter((item) => roles.includes(item))
  const workspace = getWorkspaceForRole(role)
  const roleName = ROLE_DEFINITIONS[role].name
  const capabilities = getRoleCapabilities(role)
  const isManager = workspace === 'MANAGER'
  const context = useQuery({
    queryKey: ['manager', 'context'],
    queryFn: API_ManagerContext,
    enabled: isManager,
    retry: false,
  })
  const departments = (context.data?.departments ?? []).map((d) => d.department_name)

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        icon={<CircleUser />}
        title="Hồ sơ cá nhân"
        description="Thông tin tài khoản, phạm vi được giao và các phiên đăng nhập."
      />

      <section
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6"
        aria-label="Tài khoản"
      >
        <div className="flex min-w-0 items-center gap-5">
          <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#BE123C] to-[#7F1D1D] text-xl font-semibold text-white shadow-sm">
            {getInitials(user?.fullName, user?.username)}
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="truncate text-xl font-semibold text-foreground">
              {user?.fullName || user?.username || 'Tài khoản hệ thống'}
            </h2>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <BadgeCheck className="size-4 text-[#BE123C]" aria-hidden="true" />
                {roleName}
              </span>
              {departments.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="size-4" aria-hidden="true" />
                  {departments.join(', ')}
                </span>
              )}
              {user?.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="size-4" aria-hidden="true" />
                  {user.email}
                </span>
              )}
            </p>
          </div>
        </div>
        <Tag tone="emerald">Đang hoạt động</Tag>
      </section>

      {workspace === 'STAFF' ? (
        <StaffProfileView />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Thông tin tài khoản">
            {isLoading ? (
              <LoadingState label="Đang tải hồ sơ cá nhân…" />
            ) : user ? (
              <>
                <dl className="divide-y divide-border">
                  <InfoRow label="Họ và tên" value={user.fullName} />
                  <InfoRow label="Tên đăng nhập" value={user.username} />
                  <InfoRow label="Email" value={user.email} />
                  <InfoRow label="Vai trò" value={roleName} />
                  {isManager && (
                    <InfoRow
                      label="Phòng ban phụ trách"
                      value={context.isPending ? 'Đang tải…' : departments.join(', ') || undefined}
                    />
                  )}
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">
                  Thông tin tài khoản do quản trị hệ thống quản lý. Cần sửa thì liên hệ quản trị hệ
                  thống.
                </p>
              </>
            ) : (
              <ErrorState message="Không tải được thông tin tài khoản." />
            )}
          </Card>

          <Card
            title={isManager ? 'Bạn có thể làm gì' : 'Quyền sử dụng hệ thống'}
            subtitle={`Theo vai trò ${roleName}`}
          >
            {isManager ? (
              <ul className="divide-y divide-border" data-testid="profile-shortcuts">
                {MANAGER_SHORTCUTS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group flex items-center justify-between gap-3 py-2.5 text-sm text-foreground hover:text-[#BE123C]"
                    >
                      <span className="flex items-center gap-2.5">
                        <CheckCircle2
                          className="size-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        {item.label}
                      </span>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground group-hover:text-[#BE123C]"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {capabilities.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span className="text-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {switchableRoles.length > 1 && (
        <Card title="Chuyển không gian làm việc">
          <ul className="grid gap-2 sm:grid-cols-2">
            {switchableRoles.map((item) => (
              <li key={item}>
                <Link
                  href={ROLE_ROUTE_PREFIXES[item]}
                  className="flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm hover:bg-muted"
                >
                  <Shield className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="flex-1">{ROLE_DEFINITIONS[item].name}</span>
                  {item === role && <span className="text-xs text-muted-foreground">Đang mở</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section aria-label="Bảo mật" className="space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Lock className="size-4" aria-hidden="true" />
          Bảo mật
        </h2>
        <SessionsPanel />
      </section>
    </div>
  )
}
