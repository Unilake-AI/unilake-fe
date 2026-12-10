'use client'

import type { ReactNode } from 'react'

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
  Network,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCircle,
  Users,
} from 'lucide-react'

import { API_ManagerAiCapabilities } from '@/api/manager/analytics'
import { API_ReviewQueue } from '@/api/manager/reviews'
import type { RoleCode } from '@/types/roles'

import { WorkspaceShell } from './workspace-shell'
import type { WorkspaceNavGroup, WorkspaceNavItem } from './workspace-shell'

const MANAGER_DEPARTMENT_LABELS: Partial<Record<RoleCode, string>> = {
  ACADEMIC_MANAGER: 'Quản lý Phòng Đào tạo',
  ADMISSIONS_MANAGER: 'Quản lý Phòng Tuyển sinh',
  HR_MANAGER: 'Quản lý Phòng Nhân sự',
}

const BUSINESS_ITEMS_BY_ROLE: Partial<Record<RoleCode, WorkspaceNavItem[]>> = {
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
): WorkspaceNavGroup[] {
  const businessItems = BUSINESS_ITEMS_BY_ROLE[role] ?? []
  const supervisionItems: WorkspaceNavItem[] = [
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
  showSkipLink = true,
  children,
}: {
  role: RoleCode
  showSkipLink?: boolean
  children: ReactNode
}) {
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

  return (
    <WorkspaceShell
      role={role}
      homeHref="/manager"
      subtitle={departmentName}
      workspaceLabel="Manager Workspace"
      navLabel="Điều hướng Manager"
      groups={groups}
      showNotifications
      showSkipLink={showSkipLink}
    >
      {children}
    </WorkspaceShell>
  )
}
