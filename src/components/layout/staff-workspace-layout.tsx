'use client'

import type { ReactNode } from 'react'

import { usePathname, useSearchParams } from 'next/navigation'

import {
  BookOpen,
  ClipboardCheck,
  FileWarning,
  FolderOpen,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Network,
  Sparkles,
  Upload,
  UserCheck,
  UserCircle,
  Users,
} from 'lucide-react'

import type { RoleCode } from '@/types/roles'

import { WorkspaceShell } from './workspace-shell'
import type { WorkspaceNavGroup, WorkspaceNavItem } from './workspace-shell'

const DEPARTMENT_LABELS: Partial<Record<RoleCode, string>> = {
  ACADEMIC_STAFF: 'Phòng Đào tạo',
  ADMISSIONS_STAFF: 'Phòng Tuyển sinh',
  HR_STAFF: 'Phòng Nhân sự',
}

const BUSINESS_ENTITIES_BY_ROLE: Partial<Record<RoleCode, WorkspaceNavItem[]>> = {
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
      href: '/staff/admissions/applicants',
      icon: Users,
    },
    {
      title: 'Danh mục tuyển sinh',
      href: '/staff/admissions/catalog',
      icon: Layers,
    },
    {
      title: 'Xét tuyển',
      href: '/staff/admissions/applications',
      icon: ClipboardCheck,
    },
    {
      title: 'Nhập học',
      href: '/staff/admissions/enrollment',
      icon: UserCheck,
    },
  ],
  HR_STAFF: [
    {
      title: 'Hồ sơ nhân sự',
      href: '/staff/hr/employees',
      icon: Users,
    },
    {
      title: 'Cơ cấu tổ chức',
      href: '/staff/hr/organization',
      icon: Network,
    },
    {
      title: 'Trình độ chuyên môn',
      href: '/staff/hr/qualifications',
      icon: GraduationCap,
    },
    {
      title: 'Phân công nhân sự',
      href: '/staff/hr/assignments',
      icon: ClipboardCheck,
    },
  ],
}

export function getStaffNavGroups(role: RoleCode): WorkspaceNavGroup[] {
  const businessItems = BUSINESS_ENTITIES_BY_ROLE[role] ?? []
  return [
    {
      title: 'Không gian làm việc',
      items: [
        { title: 'Tổng quan', href: '/staff', icon: LayoutDashboard },
        { title: 'Công việc cần xử lý', href: '/staff/quality-issues', icon: ClipboardCheck },
        { title: 'Hỏi AI', href: '/staff/ask', icon: Sparkles },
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
  showSkipLink = true,
  children,
}: {
  role: RoleCode
  showSkipLink?: boolean
  children: ReactNode
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const currentEntity = searchParams.get('entity')
  const departmentName = DEPARTMENT_LABELS[role] ?? 'Phòng ban'
  const groups = getStaffNavGroups(role)

  const isItemActive = (item: WorkspaceNavItem): boolean => {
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
    const baseHref = item.href.split('?')[0] ?? item.href
    if (baseHref === '/staff/business') {
      return pathname === '/staff/business' && !currentEntity
    }
    return pathname === baseHref || pathname.startsWith(`${baseHref}/`)
  }

  return (
    <WorkspaceShell
      role={role}
      homeHref="/staff"
      subtitle={departmentName}
      workspaceLabel="Staff Workspace"
      navLabel="Điều hướng Staff"
      groups={groups}
      isItemActive={isItemActive}
      defaultOpenGroups={{
        'Quản lý nhập liệu': true,
        'Danh mục đào tạo': true,
      }}
      showNotifications
      showSkipLink={showSkipLink}
    >
      {children}
    </WorkspaceShell>
  )
}
