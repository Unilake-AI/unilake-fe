'use client'

import { useRef, useState } from 'react'
import type { ReactNode } from 'react'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

import {
  Activity,
  BookOpen,
  BriefcaseBusiness,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FileWarning,
  FolderOpen,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Upload,
  UserCircle,
  UserPlus,
  Users,
  X,
} from 'lucide-react'

import { DomainProvider } from '@/hooks/use-domain'
import { cn } from '@/lib/utils'
import type { RoleCode } from '@/types/roles'

import { WorkspaceNotifications } from './notifications'
import { UserMenu } from './user-menu'
import logo from '../../../public/logo.png'

type NavItem = {
  title: string
  href?: string
  icon: typeof LayoutDashboard
  matchEntity?: string
  children?: NavItem[]
}

type NavGroup = {
  title: string
  items: NavItem[]
}

const DEPARTMENT_LABELS: Partial<Record<RoleCode, string>> = {
  ACADEMIC_STAFF: 'Phòng Đào tạo',
  ADMISSIONS_STAFF: 'Phòng Tuyển sinh',
  HR_STAFF: 'Phòng Nhân sự',
}

const BUSINESS_ENTITIES_BY_ROLE: Partial<Record<RoleCode, NavItem[]>> = {
  ACADEMIC_STAFF: [
    {
      title: 'Sinh viên',
      href: '/staff/academic/structure',
      icon: Users,
    },
    {
      title: 'Chương trình đào tạo',
      href: '/staff/academic/curriculum',
      icon: BookOpen,
    },
    {
      title: 'Tổ chức giảng dạy',
      href: '/staff/academic/teaching',
      icon: ClipboardCheck,
    },
    {
      title: 'Kết quả học tập',
      href: '/staff/academic/grades',
      icon: GraduationCap,
    },
  ],
  ADMISSIONS_STAFF: [
    {
      title: 'Hồ sơ thí sinh',
      href: '/staff/business?domain=admissions&entity=applicants',
      icon: Users,
      matchEntity: 'applicants',
    },
    {
      title: 'Danh mục tuyển sinh',
      icon: Layers,
      children: [
        { title: 'Năm tuyển sinh', href: '/staff/business?domain=admissions&entity=years', icon: History, matchEntity: 'years' },
        { title: 'Phương thức xét tuyển', href: '/staff/business?domain=admissions&entity=methods', icon: Layers, matchEntity: 'methods' },
      ],
    },
    {
      title: 'Xét tuyển & Nhập học',
      icon: UserPlus,
      children: [
        { title: 'Hồ sơ đăng ký xét tuyển', href: '/staff/business?domain=admissions&entity=applications', icon: UserPlus, matchEntity: 'applications' },
        { title: 'Kết quả xét tuyển', href: '/staff/business?domain=admissions&entity=results', icon: ClipboardCheck, matchEntity: 'results' },
        { title: 'Xác nhận nhập học', href: '/staff/business?domain=admissions&entity=enrollment', icon: ShieldCheck, matchEntity: 'enrollment' },
      ],
    },
  ],
  HR_STAFF: [
    {
      title: 'Hồ sơ nhân sự',
      icon: Users,
      children: [
        { title: 'Hồ sơ nhân viên', href: '/staff/business?domain=hr&entity=employees', icon: Users, matchEntity: 'employees' },
        { title: 'Hồ sơ giảng viên', href: '/staff/business?domain=hr&entity=lecturers', icon: GraduationCap, matchEntity: 'lecturers' },
      ],
    },
    {
      title: 'Tổ chức & Chức danh',
      icon: BriefcaseBusiness,
      children: [
        { title: 'Chức vụ', href: '/staff/business?domain=hr&entity=positions', icon: BriefcaseBusiness, matchEntity: 'positions' },
        { title: 'Trình độ chuyên môn', href: '/staff/business?domain=hr&entity=employee-qualifications', icon: BookOpen, matchEntity: 'employee-qualifications' },
        { title: 'Danh mục trình độ', href: '/staff/business?domain=hr&entity=qualifications', icon: Layers, matchEntity: 'qualifications' },
      ],
    },
    {
      title: 'Phân công nhân sự',
      href: '/staff/business?domain=hr&entity=assignments',
      icon: ClipboardCheck,
      matchEntity: 'assignments',
    },
  ],
}

function getNavGroups(role: RoleCode): NavGroup[] {
  const businessItems = BUSINESS_ENTITIES_BY_ROLE[role] ?? []
  return [
    {
      title: 'Không gian làm việc',
      items: [
        { title: 'Tổng quan', href: '/staff', icon: LayoutDashboard },
        { title: 'Công việc cần xử lý', href: '/staff/quality-issues', icon: ClipboardCheck },
      ],
    },
    {
      title: 'Dữ liệu nghiệp vụ',
      items: businessItems,
    },
    {
      title: 'Quản lý dữ liệu',
      items: [
        { title: 'Nhập dữ liệu', href: '/staff/upload', icon: Upload },
        { title: 'Quản lý dữ liệu nguồn', href: '/staff/files', icon: FolderOpen },
        { title: 'Chất lượng dữ liệu', href: '/staff/quality', icon: FileWarning },
      ],
    },
    {
      title: 'Tài khoản',
      items: [{ title: 'Hồ sơ cá nhân', href: '/staff/profile', icon: UserCircle }],
    },
  ]
}

export function StaffWorkspaceLayout({
  role,
  children,
}: {
  role: RoleCode
  children: ReactNode
}) {
  const notificationFallback = useRef<HTMLButtonElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Quản lý nhập liệu': true,
    'Danh mục đào tạo': true,
  })
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const currentEntity = searchParams.get('entity')
  const departmentName = DEPARTMENT_LABELS[role] ?? 'Phòng ban'
  const groups = getNavGroups(role)

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  const isItemActive = (item: NavItem): boolean => {
    if (item.children) {
      return item.children.some(isItemActive)
    }
    if (item.matchEntity) {
      return pathname === '/staff/business' && currentEntity === item.matchEntity
    }
    if (!item.href) return false
    if (item.href === '/staff') {
      return pathname === '/staff'
    }
    const baseHref = item.href.split('?')[0]
    if (baseHref === '/staff/business') {
      return pathname === '/staff/business' && !currentEntity
    }
    return pathname === baseHref || pathname.startsWith(`${baseHref}/`)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
        <Link href="/staff" className="flex items-center gap-2.5 overflow-hidden">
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
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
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
        aria-label="Điều hướng Staff"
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
                const active = isItemActive(item)

                if (item.children && item.children.length > 0) {
                  const isOpen = Boolean(openGroups[item.title] ?? active)
                  return (
                    <li key={item.title}>
                      <button
                        type="button"
                        onClick={() => (collapsed ? setCollapsed(false) : toggleGroup(item.title))}
                        title={collapsed ? item.title : undefined}
                        aria-expanded={isOpen}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                          collapsed && 'justify-center px-0',
                          active
                            ? 'bg-[#FFF1F2]/70 font-semibold text-[#BE123C]'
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
                        {!collapsed &&
                          (isOpen ? (
                            <ChevronDown className="size-3.5 shrink-0 text-slate-400" />
                          ) : (
                            <ChevronRight className="size-3.5 shrink-0 text-slate-400" />
                          ))}
                      </button>
                      {!collapsed && isOpen && (
                        <ul className="ml-4 mt-0.5 space-y-0.5 border-l border-slate-200 pl-3">
                          {item.children.map((child) => {
                            const ChildIcon = child.icon
                            const childActive = isItemActive(child)
                            return (
                              <li key={child.href ?? child.title}>
                                <Link
                                  href={child.href ?? '#'}
                                  onClick={() => setMobileOpen(false)}
                                  aria-current={childActive ? 'page' : undefined}
                                  className={cn(
                                    'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors',
                                    childActive
                                      ? 'bg-[#FFF1F2] font-semibold text-[#BE123C]'
                                      : 'text-[#475569] hover:bg-slate-100 hover:text-[#172033]'
                                  )}
                                >
                                  <ChildIcon
                                    className={cn(
                                      'size-3.5 shrink-0',
                                      childActive ? 'text-[#BE123C]' : 'text-[#64748B]'
                                    )}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{child.title}</span>
                                </Link>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </li>
                  )
                }

                return (
                  <li key={item.href ?? item.title}>
                    <Link
                      href={item.href ?? '#'}
                      title={collapsed ? item.title : undefined}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                        collapsed && 'justify-center px-0',
                        active
                          ? 'bg-[#FFF1F2] font-semibold text-[#BE123C]'
                          : 'text-[#172033] hover:bg-slate-100'
                      )}
                    >
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          active ? 'text-[#BE123C]' : 'text-[#64748B]'
                        )}
                        aria-hidden="true"
                      />
                      {!collapsed && <span className="truncate">{item.title}</span>}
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
      <div className="min-h-dvh bg-[#F5F6FA] text-[#172033]">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block',
            collapsed ? 'w-[72px]' : 'w-[248px]'
          )}
        >
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-[248px] max-w-[85vw]">{sidebarContent}</aside>
          </div>
        )}

        {/* Main Shell */}
        <div
          className={cn(
            'flex min-h-dvh flex-col transition-[padding] duration-200',
            collapsed ? 'lg:pl-[72px]' : 'lg:pl-[248px]'
          )}
        >
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                ref={notificationFallback}
                aria-label="Mở menu điều hướng"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="font-semibold text-[#BE123C]">{departmentName}</span>
                <span className="text-slate-300">/</span>
                <span className="truncate font-medium text-[#64748B]">Staff Workspace</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <WorkspaceNotifications workspace="STAFF" fallbackFocus={notificationFallback} />
              <UserMenu role={role} />
            </div>
          </header>

          <main
            id="workspace-content"
            tabIndex={-1}
            className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8"
          >
            <div className="mx-auto w-full max-w-[1600px]">{children}</div>
          </main>
        </div>
      </div>
    </DomainProvider>
  )
}
