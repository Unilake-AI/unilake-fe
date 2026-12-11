'use client'

import { Suspense } from 'react'
import type { ComponentType } from 'react'

import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  ClipboardCheck,
  Database,
  FileText,
  FileWarning,
  GitBranch,
  History,
  Layers,
  LayoutDashboard,
  ScrollText,
  Settings,
  ShieldCheck,
  Upload,
  UserCircle,
  Users,
  Workflow,
} from 'lucide-react'

import { ROLE_MENUS } from '@/config/menu'
import { ROLE_DEFINITIONS, getWorkspaceForRole } from '@/config/roles'
import type { AppShellProps } from '@/types/layout/app-shell'
import type { RoleWorkspace } from '@/types/roles'

import { DomainSelector } from './domain-selector'
import { ManagerWorkspaceLayout } from './manager-workspace-layout'
import { StaffWorkspaceLayout } from './staff-workspace-layout'
import { WorkspaceShell } from './workspace-shell'
import type { WorkspaceNavGroup } from './workspace-shell'

const ICON_BY_NAME: Record<string, ComponentType<{ className?: string }>> = {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  ClipboardCheck,
  Database,
  File: FileText,
  FileWarning,
  GitBranch,
  History,
  Layers,
  LayoutDashboard,
  ScrollText,
  Settings,
  ShieldCheck,
  Upload,
  User: UserCircle,
  Users,
  Workflow,
}

// Quản lý không hiện nhãn phụ tiếng Anh trên thanh trên cùng (chỉ còn tên phòng).
const WORKSPACE_LABELS: Record<RoleWorkspace, string | undefined> = {
  ADMIN: 'Admin Workspace',
  DATA_ADMIN: 'Data Workspace',
  MANAGER: undefined,
  STAFF: undefined,
  VIEWER: 'Viewer Workspace',
}

function mapMenuGroups(workspace: RoleWorkspace): WorkspaceNavGroup[] {
  return ROLE_MENUS[workspace].map((group) => ({
    title: group.groupTitle,
    items: group.items.map((item) => ({
      title: item.title,
      href: item.href,
      icon: ICON_BY_NAME[item.iconName] ?? LayoutDashboard,
      badge: item.badge,
    })),
  }))
}

export function AppShell({ role, children, showSkipLink = true }: AppShellProps) {
  const workspace = getWorkspaceForRole(role)

  if (workspace === 'STAFF') {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-[#F5F6FA]" />}>
        <StaffWorkspaceLayout role={role} showSkipLink={showSkipLink}>
          {children}
        </StaffWorkspaceLayout>
      </Suspense>
    )
  }

  if (workspace === 'MANAGER') {
    return (
      <ManagerWorkspaceLayout role={role} showSkipLink={showSkipLink}>
        {children}
      </ManagerWorkspaceLayout>
    )
  }

  const definition = ROLE_DEFINITIONS[role]
  const groups = mapMenuGroups(workspace)
  const showNotifications = workspace !== 'VIEWER' && workspace !== 'ADMIN'
  const headerActions =
    workspace === 'VIEWER' ? (
      <div className="w-44 rounded-lg border border-slate-200 bg-white sm:w-52">
        <DomainSelector />
      </div>
    ) : undefined

  return (
    <WorkspaceShell
      role={role}
      homeHref={definition.homePath}
      subtitle={definition.name}
      workspaceLabel={WORKSPACE_LABELS[workspace]}
      navLabel={`Điều hướng ${definition.name}`}
      groups={groups}
      showNotifications={showNotifications}
      headerActions={headerActions}
      showSkipLink={showSkipLink}
    >
      {children}
    </WorkspaceShell>
  )
}
