'use client'

import { useRef, useState } from 'react'
import type { ReactNode } from 'react'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react'

import { API_ManagerAiCapabilities } from '@/api/manager/analytics'
import { API_ReviewQueue } from '@/api/manager/reviews'
import { DomainProvider } from '@/hooks/use-domain'
import { cn } from '@/lib/utils'
import type { RoleCode } from '@/types/roles'

import { WorkspaceNotifications } from './notifications'
import { UserMenu } from './user-menu'
import logo from '../../../public/logo.png'

interface NavItem {
  title: string
  href: string
  icon: typeof LayoutDashboard
  badge?: string
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const MANAGER_DEPARTMENT_LABELS: Partial<Record<RoleCode, string>> = {
  ACADEMIC_MANAGER: 'Quản lý Phòng Đào tạo',
  ADMISSIONS_MANAGER: 'Quản lý Phòng Tuyển sinh',
  HR_MANAGER: 'Quản lý Phòng Nhân sự',
}

const BUSINESS_ITEMS_BY_ROLE: Partial<Record<RoleCode, NavItem[]>> = {
  ACADEMIC_MANAGER: [
    { title: 'Quy mô đào tạo', href: '/manager/academic/scale', icon: Users },
    { title: 'Chương trình đào tạo', href: '/manager/academic/curriculum', icon: BookOpen },
    { title: 'Tổ chức giảng dạy', href: '/manager/academic/teaching', icon: Calendar },
    { title: 'Kết quả học tập', href: '/manager/academic/grades', icon: GraduationCap },
  ],
  ADMISSIONS_MANAGER: [
    { title: 'Phân tích tuyển sinh', href: '/manager/admissions/analytics', icon: BarChart3 },
    { title: 'Kết quả xét tuyển', href: '/manager/admissions/results', icon: ClipboardList },
    { title: 'Phân tích nhập học', href: '/manager/admissions/enrollment', icon: UserCheck },
  ],
  HR_MANAGER: [
    { title: 'Cơ cấu nhân sự', href: '/manager/hr/structure', icon: Network },
    { title: 'Đội ngũ giảng viên', href: '/manager/hr/lecturers', icon: Users },
    { title: 'Trình độ chuyên môn', href: '/manager/hr/qualifications', icon: GraduationCap },
    { title: 'Phân bổ nhân sự', href: '/manager/hr/assignments', icon: ClipboardList },
  ],
}

export function getManagerNavGroups(
  role: RoleCode,
  options: { hasGovernanceGrant?: boolean; aiConfigured?: boolean } = {}
): NavGroup[] {
  const businessItems = BUSINESS_ITEMS_BY_ROLE[role] ?? []
  const supervisionItems: NavItem[] = [
    { title: 'Giám sát dữ liệu', href: '/manager/supervision', icon: ShieldCheck },
    { title: 'Báo cáo', href: '/manager/reports', icon: FileBarChart2 },
  ]
  if (options.hasGovernanceGrant) {
    supervisionItems.push({
      title: 'Phê duyệt quy tắc',
      href: '/manager/review-queue',
      icon: ClipboardCheck,
    })
  }

  return [
    {
      title: 'Không gian quản lý',
      items: [
        { title: 'Tổng quan', href: '/manager', icon: LayoutDashboard },
        { title: 'Vấn đề cần xử lý', href: '/manager/issues', icon: ClipboardList },
        {
          title: 'Hỏi AI',
          href: '/manager/ask',
          icon: Sparkles,
          badge: options.aiConfigured === false ? 'Chưa sẵn sàng' : undefined,
        },
      ],
    },
    {
      title: 'Phân tích nghiệp vụ',
      items: businessItems,
    },
    {
      title: 'Giám sát & Báo cáo',
      items: supervisionItems,
    },
    {
      title: 'Tài khoản',
      items: [{ title: 'Hồ sơ cá nhân', href: '/manager/profile', icon: UserCircle }],
    },
  ]
}

export function ManagerWorkspaceLayout({
  role,
  children,
}: {
  role: RoleCode
  children: ReactNode
}) {
  const notificationFallback = useRef<HTMLButtonElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()

  const reviewQueue = useQuery({
    queryKey: ['manager', 'reviews', 'sidebar-grant'],
    queryFn: API_ReviewQueue,
    retry: false,
    staleTime: 60_000,
  })

  const aiCaps = useQuery({
    queryKey: ['manager', 'ai-capabilities'],
    queryFn: API_ManagerAiCapabilities,
    retry: false,
    staleTime: 60_000,
  })

  const hasGovernanceGrant = Boolean(reviewQueue.data?.grants?.length)
  const aiConfigured = aiCaps.data ? aiCaps.data.configured : undefined
  const departmentName = MANAGER_DEPARTMENT_LABELS[role] ?? 'Quản lý phòng ban'
  const groups = getManagerNavGroups(role, { hasGovernanceGrant, aiConfigured })

  const isItemActive = (href: string) => {
    if (href === '/manager') return pathname === '/manager'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
        <Link href="/manager" className="flex items-center gap-2.5 overflow-hidden">
          <Image src={logo} alt="UniLake AI" className="size-8 shrink-0 object-contain" priority />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#172033]">UniLake AI</p>
              <p className="truncate text-[11px] font-medium text-[#64748B]">{departmentName}</p>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:inline-flex"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Đóng menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="size-5" />
        </button>
      </div>

      <nav
        aria-label="Điều hướng Manager"
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4 [scrollbar-width:thin]"
      >
        {groups.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <div className="mb-1.5 px-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {group.title}
                </span>
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = isItemActive(item.href)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.title : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                        collapsed && 'justify-center px-0',
                        active
                          ? 'bg-[#FFF1F2] font-semibold text-[#BE123C]'
                          : 'text-[#172033] hover:bg-slate-100'
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon
                          className={cn(
                            'size-4 shrink-0',
                            active ? 'text-[#BE123C]' : 'text-[#64748B]'
                          )}
                          aria-hidden="true"
                        />
                        {!collapsed && <span className="truncate">{item.title}</span>}
                      </span>
                      {!collapsed && item.badge && (
                        <span className="shrink-0 text-[11px] font-normal text-slate-400">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  )

  return (
    <DomainProvider role={role}>
      <div className="min-h-dvh bg-[#F8FAFC] text-[#172033]">
        <a
          href="#workspace-content"
          className="sr-only z-[70] focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:rounded-md focus:bg-white focus:p-3 focus:text-sm focus:font-medium focus:shadow-md"
        >
          Chuyển đến nội dung
        </a>

        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block',
            collapsed ? 'w-[68px]' : 'w-[260px]'
          )}
        >
          {sidebarContent}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-[260px] max-w-[85vw]">{sidebarContent}</aside>
          </div>
        )}

        <div
          className={cn(
            'flex min-h-dvh flex-col transition-[padding-left] duration-200',
            collapsed ? 'lg:pl-[68px]' : 'lg:pl-[260px]'
          )}
        >
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Mở menu"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500">
                <span className="truncate font-semibold text-[#BE123C]">{departmentName}</span>
                <span aria-hidden="true">/</span>
                <span className="truncate">Manager Workspace</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <WorkspaceNotifications
                show
                open={false}
                fallbackRef={notificationFallback}
                onOpen={() => {}}
                onClose={() => {}}
              />
              <UserMenu role={role} />
            </div>
          </header>

          <main id="workspace-content" tabIndex={-1} className="min-w-0 flex-1 p-4 sm:p-6">
            <div className="w-full">{children}</div>
          </main>
        </div>
      </div>
    </DomainProvider>
  )
}
