'use client'

/**
 * Trang "Hồ sơ cá nhân" của nhân viên, dùng chung cho cả 3 phòng ban (Đào tạo, Tuyển sinh, Nhân sự).
 *
 * Thứ tự trên trang:
 *   1. Thẻ danh tính: tên, vai trò, phòng ban, mảng dữ liệu được phép.
 *   2. "Bạn được làm gì": các quyền viết bằng lời thường (dấu tích xám = được, chữ đỏ = chưa được),
 *      kèm quy định tệp nạp lên trên một dòng.
 *   3. "Dữ liệu bạn phụ trách": các bộ dữ liệu của phòng ban; bộ đang lỗi hoặc lâu chưa cập nhật
 *      ghi đỏ. Số việc đang được giao.
 *   4. "Nơi đang đăng nhập": thiết bị, thời gian, địa chỉ IP; thu hồi có bước xác nhận.
 *
 * Màu: đỏ thương hiệu cho biểu tượng, nút, link; chữ đỏ chỉ ở chỗ có vấn đề.
 */

import { useState } from 'react'
import type { ReactNode } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, CircleUser, Database, LogOut, MonitorSmartphone, X } from 'lucide-react'

import { API_ListSessions, API_RevokeSession } from '@/api/auth/sessions'
import { getApiErrorMessage } from '@/api/http'
import { API_GetStaffWorkboard } from '@/api/staff/dashboard'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { ROLE_DEFINITIONS, toRoleCode } from '@/config/roles'
import { useAuth } from '@/hooks/use-auth'
import { cn } from '@/lib/utils'
import type { StaffContext } from '@/types/staff-context'
import { formatUserAgent } from '@/views/admin/sessions-panel'

import { DepartmentAssignmentBanner, StaffContextGate } from './staff-context-gate'
import { RED_LINK, RED_TEXT } from './staff-page-parts'

const VISIBLE = 10

function roleName(role: string) {
  const code = toRoleCode(role)
  return code ? ROLE_DEFINITIONS[code].name : role
}

/** 52428800 → "50 MB"; 1572864 → "1,5 MB". */
export function fileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  const mb = bytes / 1024 / 1024
  if (mb >= 1) return `${mb.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`
  return `${(bytes / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} KB`
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return (parts.length > 1 ? `${parts[0]![0]}${parts.at(-1)![0]}` : name.slice(0, 2)).toUpperCase()
}

export function StaffProfileView() {
  return (
    <StaffContextGate showAssignmentBanner={false}>
      {(context) => <ProfileContent context={context} />}
    </StaffContextGate>
  )
}

function ProfileContent({ context }: { context: StaffContext }) {
  const { user } = useAuth()
  const name = user?.fullName || context.username
  const department = context.departments.map((d) => d.department_name).join(', ')
  return (
    <div className="space-y-4">
      <PageHeader
        icon={<CircleUser />}
        title="Hồ sơ cá nhân"
        description="Tài khoản của bạn, việc bạn được làm và các nơi đang đăng nhập."
      />
      {context.needs_department_assignment && <DepartmentAssignmentBanner note={context.note} />}

      <section
        aria-label="Thông tin tài khoản"
        className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center"
      >
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-rose-50 text-lg font-bold text-[#BE123C]"
        >
          {initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold text-[#172033]">{name}</p>
          <p className="text-sm text-slate-600">
            {context.roles.map(roleName).join(', ')}
            {department && ` · ${department}`}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:text-right">
          <dt className="text-slate-500">Tên đăng nhập</dt>
          <dd className="font-medium text-slate-800">{context.username}</dd>
          <dt className="text-slate-500">Mảng dữ liệu</dt>
          <dd className="font-medium text-slate-800">
            {context.domains.map((d) => d.name).join(', ') || '—'}
          </dd>
          <dt className="text-slate-500">Phòng ban</dt>
          <dd className={cn('font-medium', department ? 'text-slate-800' : RED_TEXT)}>
            {context.departments.map((d) => d.department_code).join(', ') || 'Chưa được phân công'}
          </dd>
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Permissions context={context} />
        <OwnedData context={context} />
      </div>

      <Sessions />
    </div>
  )
}

function Permission({ ok, children, hint }: { ok: boolean; children: ReactNode; hint?: string }) {
  return (
    <li className="flex items-start gap-2.5 py-2.5">
      <span
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full',
          ok ? 'bg-slate-100 text-slate-600' : 'bg-rose-50 text-[#BE123C]'
        )}
        aria-hidden="true"
      >
        {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
      </span>
      <div>
        <p className={cn('text-sm', ok ? 'text-slate-800' : RED_TEXT)}>
          {children}
          <span className="sr-only">{ok ? ' (được phép)' : ' (chưa được phép)'}</span>
        </p>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>
    </li>
  )
}

function Permissions({ context }: { context: StaffContext }) {
  const area = context.domains.map((d) => d.name.toLocaleLowerCase('vi')).join(', ') || 'phòng ban'
  const types = context.accepted_extensions.join(', ')
  return (
    <Card
      title="Bạn được làm gì"
      subtitle="Quyền do quản trị hệ thống cấp theo vai trò và phòng ban."
    >
      <div className="px-4 pb-3">
        <ul className="divide-y divide-slate-100" data-testid="permissions">
          <Permission
            ok={context.can_upload}
            hint={
              context.can_upload
                ? `Tệp ${types} · tối đa ${fileSize(context.max_file_bytes)} · tối đa ${formatNumber(context.max_records)} dòng mỗi tệp`
                : 'Liên hệ quản trị hệ thống nếu bạn cần nạp dữ liệu.'
            }
          >
            Nạp tệp dữ liệu {area}
          </Permission>
          <Permission
            ok={context.can_resolve_issues}
            hint="Chỉ những lỗi được giao cho bạn; người khác kiểm tra lại trước khi đóng."
          >
            Sửa lỗi dữ liệu được giao
          </Permission>
          <Permission ok={context.can_manage_silver} hint="Sửa trực tiếp bảng dữ liệu đã làm sạch.">
            Chỉnh sửa dữ liệu nguồn
          </Permission>
        </ul>
        {context.can_upload && (
          <Link href="/staff/upload" className={cn('mt-1 inline-block text-xs', RED_LINK)}>
            Đi tới Nạp dữ liệu
          </Link>
        )}
      </div>
    </Card>
  )
}

function OwnedData({ context }: { context: StaffContext }) {
  const domain = context.default_domain ?? context.domains[0]?.domain
  const board = useQuery({
    queryKey: ['staff-workboard', domain],
    queryFn: () => API_GetStaffWorkboard(domain!),
    enabled: Boolean(domain),
  })
  const datasets = [...(board.data?.datasets ?? [])].sort(
    (a, b) =>
      Number(b.has_open_failure || b.is_stale) - Number(a.has_open_failure || a.is_stale) ||
      a.dataset_name.localeCompare(b.dataset_name, 'vi')
  )
  const bad = datasets.filter((d) => d.has_open_failure || d.is_stale).length
  return (
    <Card
      title="Dữ liệu bạn phụ trách"
      subtitle={
        board.data
          ? `${formatNumber(datasets.length)} bộ dữ liệu${bad ? `, ${formatNumber(bad)} bộ cần xử lý` : ', đều ổn'}.`
          : undefined
      }
    >
      <div className="space-y-3 px-4 pb-4" data-testid="owned-data">
        {!domain ? (
          <EmptyState title="Bạn chưa được giao mảng dữ liệu nào" />
        ) : board.isPending ? (
          <LoadingState />
        ) : board.isError ? (
          <ErrorState message="Không tải được bộ dữ liệu." onRetry={() => void board.refetch()} />
        ) : (
          <>
            <ul className="flex flex-wrap gap-1.5">
              {datasets.slice(0, VISIBLE).map((d) => {
                const problem = d.has_open_failure
                  ? 'lần nạp gần nhất bị lỗi'
                  : d.is_stale
                    ? `${formatNumber(d.days_since_success ?? 0)} ngày chưa cập nhật`
                    : ''
                return (
                  <li
                    key={d.dataset_id}
                    title={problem || undefined}
                    className={cn(
                      'rounded-md border px-2 py-1 text-xs',
                      problem
                        ? 'border-rose-200 bg-rose-50 font-medium text-[#881337]'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    )}
                  >
                    {d.dataset_name}
                    {problem && <span className="font-normal"> · {problem}</span>}
                  </li>
                )
              })}
              {datasets.length > VISIBLE && (
                <li className="p-1 text-xs text-slate-500">
                  và {formatNumber(datasets.length - VISIBLE)} khác
                </li>
              )}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
              <span className="flex items-center gap-2 text-slate-700">
                <Database className="size-4 text-[#BE123C]" aria-hidden="true" />
                Việc đang được giao:{' '}
                <strong className={board.data.issues_assigned ? RED_TEXT : 'text-slate-800'}>
                  {formatNumber(board.data.issues_assigned)}
                </strong>
              </span>
              <span className="flex gap-3 text-xs">
                <Link href="/staff/quality-issues" className={RED_LINK}>
                  Công việc cần xử lý
                </Link>
                <Link href="/staff" className={RED_LINK}>
                  Tổng quan
                </Link>
              </span>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}

function Sessions() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = ['auth', 'sessions', user?.id] as const
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const sessions = useQuery({
    queryKey,
    queryFn: API_ListSessions,
    enabled: user?.id !== undefined,
  })
  const revoke = useMutation({
    mutationFn: API_RevokeSession,
    onSuccess: async () => {
      setConfirmId(null)
      await queryClient.invalidateQueries({ queryKey })
    },
  })
  const list = [...(sessions.data ?? [])].sort((a, b) => b.login_at.localeCompare(a.login_at))
  return (
    <Card
      title="Nơi đang đăng nhập"
      subtitle={
        sessions.data
          ? `${formatNumber(list.length)} phiên đang hoạt động. Thấy thiết bị lạ thì thu hồi và đổi mật khẩu.`
          : undefined
      }
    >
      <div className="px-4 pb-3" data-testid="sessions">
        {sessions.isPending ? (
          <LoadingState />
        ) : sessions.isError ? (
          <ErrorState
            message="Không tải được phiên đăng nhập."
            onRetry={() => void sessions.refetch()}
          />
        ) : !list.length ? (
          <EmptyState title="Không có phiên đang hoạt động" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((s) => (
              <li
                key={s.login_session_id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <MonitorSmartphone
                    className="size-4 shrink-0 text-[#BE123C]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#172033]">
                      {formatUserAgent(s.user_agent)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Đăng nhập {formatDateTime(s.login_at)}
                      {s.ip_address && ` · IP ${s.ip_address}`}
                    </p>
                  </div>
                </div>
                {confirmId === s.login_session_id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600">
                      Nếu đây là phiên bạn đang dùng, bạn sẽ bị đăng xuất.
                    </span>
                    <Button disabled={revoke.isPending} onClick={() => setConfirmId(null)}>
                      Hủy
                    </Button>
                    <button
                      type="button"
                      disabled={revoke.isPending}
                      onClick={() => revoke.mutate(s.login_session_id)}
                      className="rounded-lg bg-[#BE123C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9F1239] disabled:opacity-60"
                    >
                      {revoke.isPending ? 'Đang thu hồi…' : 'Xác nhận thu hồi'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={revoke.isPending}
                    onClick={() => {
                      revoke.reset()
                      setConfirmId(s.login_session_id)
                    }}
                    className={cn('inline-flex items-center gap-1 text-xs', RED_LINK)}
                  >
                    <LogOut className="size-3.5" aria-hidden="true" />
                    Thu hồi
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {revoke.isError && (
          <p role="alert" className={cn('mt-2 text-xs', RED_TEXT)}>
            {getApiErrorMessage(revoke.error, 'Không thu hồi được phiên đăng nhập.')}
          </p>
        )}
      </div>
    </Card>
  )
}
