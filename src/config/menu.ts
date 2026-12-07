import { getWorkspaceForRole } from '@/config/roles'
import type { MenuGroup, MenuItem } from '@/types/navigation'
import type { RoleCode, RoleWorkspace } from '@/types/roles'

/** Sáu role phòng ban dùng hai không gian làm việc theo chức năng. */
export const ROLE_MENUS: Record<RoleWorkspace, MenuGroup[]> = {
  ADMIN: [
    {
      groupTitle: 'Quản trị hệ thống',
      items: [
        { title: 'Người dùng & Phân quyền', href: '/admin', iconName: 'Users' },
        { title: 'Cấu hình hệ thống & AI', href: '/admin/settings', iconName: 'Settings' },
        { title: 'Nhật ký hệ thống', href: '/admin/system-logs', iconName: 'ScrollText' },
        { title: 'Yêu cầu xử lý lỗi', href: '/admin/quality-issues', iconName: 'FileWarning' },
      ],
    },
  ],

  DATA_ADMIN: [
    {
      groupTitle: 'Tổng quan',
      items: [{ title: 'Tổng quan', href: '/data', iconName: 'LayoutDashboard' }],
    },
    {
      groupTitle: 'Quản lý dữ liệu',
      items: [
        { title: 'Bộ dữ liệu', href: '/data/datasets', iconName: 'Layers' },
        { title: 'Nguồn dữ liệu', href: '/data/sources', iconName: 'Database' },
        { title: 'Nạp dữ liệu', href: '/data/upload', iconName: 'Upload' },
        { title: 'Quản lý tệp', href: '/data/files', iconName: 'File' },
        { title: 'Dữ liệu nghiệp vụ', href: '/data/business', iconName: 'BookOpen' },
      ],
    },
    {
      groupTitle: 'Quản trị dữ liệu',
      items: [
        { title: 'Chất lượng dữ liệu', href: '/data/quality', iconName: 'ShieldCheck' },
        { title: 'Cấu hình xử lý', href: '/data/profiles', iconName: 'Settings' },
        { title: 'Quản lý phê duyệt', href: '/data/approvals', iconName: 'ClipboardCheck' },
      ],
    },
    {
      groupTitle: 'Vận hành',
      items: [
        { title: 'Vận hành dữ liệu', href: '/data/pipeline', iconName: 'GitBranch' },
        { title: 'Truy vết dữ liệu', href: '/data/lineage', iconName: 'Workflow' },
      ],
    },
    {
      groupTitle: 'Phân tích',
      items: [{ title: 'Báo cáo và thống kê', href: '/data/reports', iconName: 'BarChart3' }],
    },
    {
      groupTitle: 'Cá nhân',
      items: [
        { title: 'Thông báo', href: '/data/notifications', iconName: 'Bell' },
        { title: 'Lịch sử hoạt động', href: '/data/activity', iconName: 'History' },
        { title: 'Hồ sơ cá nhân', href: '/data/profile', iconName: 'User' },
      ],
    },
  ],

  STAFF: [
    {
      groupTitle: 'Công việc dữ liệu',
      items: [
        { title: 'Tổng quan', href: '/staff', iconName: 'LayoutDashboard' },
        { title: 'Theo dõi nạp dữ liệu', href: '/staff/ingestion', iconName: 'History' },
        {
          title: 'Yêu cầu sửa lỗi',
          href: '/staff/quality-issues',
          iconName: 'ShieldCheck',
        },
      ],
    },
    {
      groupTitle: 'Nghiệp vụ và chất lượng',
      items: [
        { title: 'Quản lý tệp', href: '/staff/files', iconName: 'BookOpen' },
        { title: 'Các đợt nạp', href: '/staff/ingestion/batches', iconName: 'Layers' },
        { title: 'Hồ sơ và danh mục', href: '/staff/business', iconName: 'Database' },
        { title: 'Kiểm tra dữ liệu', href: '/staff/quality', iconName: 'FileWarning' },
        { title: 'Lịch sử hoạt động', href: '/staff/activity', iconName: 'History' },
      ],
    },
    {
      groupTitle: 'HỖ TRỢ PHÂN TÍCH',
      items: [{ title: 'Hỏi AI', href: '/staff/ask', iconName: 'Bot' }],
    },
  ],

  MANAGER: [
    {
      groupTitle: 'Tổng quan',
      items: [{ title: 'Tổng quan phòng ban', href: '/manager', iconName: 'LayoutDashboard' }],
    },
    {
      groupTitle: 'Quản lý phòng ban',
      items: [
        { title: 'Dữ liệu nghiệp vụ', href: '/manager/records', iconName: 'Layers' },
        { title: 'Tệp dữ liệu', href: '/manager/files', iconName: 'Database' },
        { title: 'Theo dõi công việc', href: '/manager/work', iconName: 'History' },
        { title: 'Hoạt động nhân viên', href: '/manager/activity', iconName: 'Users' },
      ],
    },
    {
      groupTitle: 'Quản lý chất lượng',
      items: [
        { title: 'Chất lượng dữ liệu', href: '/manager/catalog', iconName: 'ShieldCheck' },
        {
          title: 'Theo dõi yêu cầu sửa lỗi',
          href: '/manager/quality-issues',
          iconName: 'FileWarning',
        },
        { title: 'Phê duyệt', href: '/manager/review-queue', iconName: 'ClipboardCheck' },
      ],
    },
    {
      groupTitle: 'Báo cáo',
      items: [
        { title: 'Báo cáo và thống kê', href: '/manager/analytics', iconName: 'BarChart3' },
        { title: 'Hỏi UniLake AI', href: '/manager/ai', iconName: 'Bot' },
      ],
    },
  ],

  VIEWER: [
    {
      groupTitle: 'Điều hành',
      items: [
        { title: 'Tổng quan điều hành', href: '/viewer', iconName: 'LayoutDashboard' },
        { title: 'Dashboard theo phân hệ', href: '/viewer/dashboards', iconName: 'BarChart3' },
      ],
    },
  ],
}

export const ASK_AI_PATHS: Partial<Record<RoleWorkspace, string>> = {
  MANAGER: '/manager/ai',
  STAFF: '/staff/ask',
}

export function getMenuItemsForRole(role: RoleCode): MenuItem[] {
  const groups = ROLE_MENUS[getWorkspaceForRole(role)]
  return groups.flatMap((group) => group.items)
}
