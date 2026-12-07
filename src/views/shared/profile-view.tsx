'use client'

import Link from 'next/link'

import { CheckCircle2, CircleUser, Lock, Shield, UserRound } from 'lucide-react'

import { Card, ErrorState, LoadingState, PageHeader, Tag } from '@/components/page/page-parts'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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

export function ProfileView({ role, roles }: { role: RoleCode; roles: RoleCode[] }) {
  const { user, isLoading } = useAuth()
  const switchableRoles = ROLE_PRIORITY.filter((item) => roles.includes(item))
  const workspace = getWorkspaceForRole(role)
  const roleName = ROLE_DEFINITIONS[role].name
  const capabilities = getRoleCapabilities(role)

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        icon={<CircleUser />}
        title="Hồ sơ cá nhân"
        description="Quản lý thông tin tài khoản, quyền hạn và bảo mật đăng nhập."
      />

      {/* Profile Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
            {getInitials(user?.fullName, user?.username)}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-foreground">
              {user?.fullName || user?.username || 'Tài khoản hệ thống'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {user?.username ? `@${user.username} · ` : ''}
              {roleName}
            </p>
          </div>
        </div>
        <Tag tone="emerald">Đang hoạt động</Tag>
      </div>

      {/* 3 Tabs */}
      <Tabs defaultValue="info" className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="info" className="gap-1.5">
            <UserRound className="size-3.5" aria-hidden="true" />
            Thông tin cá nhân
          </TabsTrigger>
          <TabsTrigger value="permissions" className="gap-1.5">
            <Shield className="size-3.5" aria-hidden="true" />
            Quyền hạn
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5">
            <Lock className="size-3.5" aria-hidden="true" />
            Bảo mật
          </TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="space-y-4">
          {workspace === 'STAFF' ? (
            <StaffProfileView />
          ) : isLoading ? (
            <LoadingState label="Đang tải hồ sơ cá nhân…" />
          ) : user ? (
            <Card title="Thông tin tài khoản">
              <dl className="grid gap-4 break-words text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Tên đăng nhập</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{user.username}</dd>
                </div>
                {user.fullName && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Họ và tên</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{user.fullName}</dd>
                  </div>
                )}
                {user.email && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Email</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{user.email}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-muted-foreground">Vai trò hiện tại</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{roleName}</dd>
                </div>
              </dl>
            </Card>
          ) : (
            <ErrorState message="Không tải được thông tin tài khoản." />
          )}

          {switchableRoles.length > 1 && (
            <Card title="Chuyển không gian làm việc">
              <ul className="space-y-1">
                {switchableRoles.map((item) => (
                  <li key={item}>
                    <Link
                      href={ROLE_ROUTE_PREFIXES[item]}
                      className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-muted"
                    >
                      <Shield className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="flex-1">{ROLE_DEFINITIONS[item].name}</span>
                      {item === role && (
                        <span className="text-xs text-muted-foreground">Đang mở</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="permissions" className="space-y-4">
          <Card title="Quyền sử dụng hệ thống" subtitle={`Áp dụng cho vai trò: ${roleName}`}>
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
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <SessionsPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
