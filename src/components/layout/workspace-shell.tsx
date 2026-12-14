'use client'

import { useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { ChevronDown, ChevronRight, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'

import { getWorkspaceForRole } from '@/config/roles'
import { DomainProvider } from '@/hooks/use-domain'
import { cn } from '@/lib/utils'
import type { RoleCode } from '@/types/roles'

import { WorkspaceNotifications } from './notifications'
import { UserMenu } from './user-menu'
import logo from '../../../public/logo.png'

export interface WorkspaceNavItem {
  title: string
  href?: string
  icon: ComponentType<{ className?: string }>
  badge?: string
  matchEntity?: string
  children?: WorkspaceNavItem[]
}

export interface WorkspaceNavGroup {
  title?: string
  items: WorkspaceNavItem[]
}

export interface WorkspaceShellProps {
  role: RoleCode
  homeHref: string
  subtitle: string
  /** Nhãn phụ sau dấu "/" trên thanh trên cùng; bỏ trống thì chỉ hiện tiêu đề. */
  workspaceLabel?: string
  navLabel: string
  groups: WorkspaceNavGroup[]
  isItemActive?: (item: WorkspaceNavItem) => boolean
  defaultOpenGroups?: Record<string, boolean>
  showNotifications?: boolean
  headerActions?: ReactNode
  showSkipLink?: boolean
  children: ReactNode
}

export function WorkspaceShell({
  role,
  homeHref,
  subtitle,
  workspaceLabel,
  navLabel,
  groups,
  isItemActive: customIsItemActive,
  defaultOpenGroups,
  showNotifications = false,
  headerActions,
  showSkipLink = true,
  children,
}: WorkspaceShellProps) {
  const notificationFallback = useRef<HTMLButtonElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(defaultOpenGroups ?? {})
  const pathname = usePathname()
  const workspace = getWorkspaceForRole(role)

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  const defaultIsItemActive = (item: WorkspaceNavItem): boolean => {
    if (item.children) {
      return item.children.some(defaultIsItemActive)
    }
    if (!item.href) return false
    const baseHref = item.href.split('?')[0] ?? item.href
    if (baseHref === homeHref) {
      return pathname === homeHref
    }
    return pathname === baseHref || pathname.startsWith(`${baseHref}/`)
  }

  const isItemActive = customIsItemActive ?? defaultIsItemActive

  const sidebarContent = (
    <div className="workspace-sidebar flex h-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-sidebar-border',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        {!collapsed && (
          <Link
            href={homeHref}
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <Image
              src={logo}
              alt="UniLake AI"
              width={32}
              height={32}
              className="size-8 shrink-0 object-contain"
              priority
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-sidebar-primary-foreground">
                UniLake AI
              </p>
              <p className="truncate text-[11px] font-medium text-sidebar-foreground">{subtitle}</p>
            </div>
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className="hidden rounded-lg p-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:inline-flex"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Đóng menu"
          className="rounded-lg p-1.5 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:hidden"
        >
          <X className="size-5" />
        </button>
      </div>

      <nav
        aria-label={navLabel}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {groups.map((group, groupIndex) => (
          <div key={group.title ?? `group-${groupIndex}`}>
            {!collapsed && group.title && (
              <div className="mb-1.5 px-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground">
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
                            ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                            : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <Icon
                            className={cn(
                              'size-4 shrink-0',
                              active ? 'text-sidebar-ring' : 'opacity-90'
                            )}
                            aria-hidden="true"
                          />
                          {!collapsed && <span className="truncate">{item.title}</span>}
                        </span>
                        {!collapsed &&
                          (isOpen ? (
                            <ChevronDown className="size-3.5 shrink-0 text-sidebar-foreground" />
                          ) : (
                            <ChevronRight className="size-3.5 shrink-0 text-sidebar-foreground" />
                          ))}
                      </button>
                      {!collapsed && isOpen && (
                        <ul className="ml-4 mt-0.5 space-y-0.5 border-l border-sidebar-border pl-3">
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
                                      ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground shadow-[inset_3px_0_0_hsl(var(--sidebar-ring))]'
                                      : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                                  )}
                                >
                                  <ChildIcon
                                    className={cn(
                                      'size-3.5 shrink-0',
                                      childActive ? 'text-sidebar-ring' : 'opacity-90'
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
                        'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                        collapsed && 'justify-center px-0',
                        active
                          ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground shadow-[inset_3px_0_0_hsl(var(--sidebar-ring))]'
                          : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon
                          className={cn(
                            'size-4 shrink-0',
                            active ? 'text-sidebar-ring' : 'opacity-90'
                          )}
                          aria-hidden="true"
                        />
                        {!collapsed && <span className="truncate">{item.title}</span>}
                      </span>
                      {!collapsed && item.badge && (
                        <span className="shrink-0 text-[11px] font-normal text-sidebar-foreground">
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
      <div className="min-h-dvh bg-[#F5F6FA] text-[#172033]">
        {showSkipLink && (
          <a
            href="#workspace-content"
            data-workspace-surface=""
            className="sr-only z-[70] focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:rounded-md focus:bg-white focus:p-3 focus:text-sm focus:font-medium focus:shadow-md"
          >
            Chuyển đến nội dung
          </a>
        )}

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
            <aside className="relative z-10 h-full w-[248px] max-w-[85vw]">{sidebarContent}</aside>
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
                <span className="truncate font-semibold text-[#BE123C]">{subtitle}</span>
                {workspaceLabel && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      /
                    </span>
                    <span className="truncate font-medium text-[#64748B]">{workspaceLabel}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
              {showNotifications && workspace !== 'VIEWER' && (
                <WorkspaceNotifications
                  workspace={workspace}
                  fallbackFocus={notificationFallback}
                />
              )}
              <UserMenu role={role} />
            </div>
          </header>

          <main
            id="workspace-content"
            tabIndex={-1}
            className="dashboard-content workspace-main min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8"
          >
            <div className="mx-auto w-full max-w-[1600px]">{children}</div>
          </main>
        </div>
      </div>
    </DomainProvider>
  )
}
