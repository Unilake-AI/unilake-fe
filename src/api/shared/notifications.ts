import { http } from '@/api/http'
import type { components } from '@/api/schema'
import type { RoleWorkspace } from '@/types/roles'

export type NotificationPage = Omit<components['schemas']['NotificationPage'], 'items'> & {
  items: Notification[]
}
export type NotificationWorkspace = 'ADMIN' | 'DATA_ADMIN' | 'MANAGER' | 'STAFF'
export type Notification = Omit<components['schemas']['NotificationRead'], 'issue_id'> & {
  issue_id: string | null
  value_mapping_request_id?: number | null
  href?: string | null
}

export async function API_ListNotifications(
  workspace: Exclude<RoleWorkspace, 'VIEWER'>,
  offset: number
): Promise<NotificationPage> {
  const { data } = await http.get<NotificationPage>('/notifications', {
    params: { workspace, offset, limit: 20 },
  })
  return data
}

export async function API_MarkNotificationsRead(
  eventIds: number[],
  mappingRequestIds: number[] = []
): Promise<void> {
  await http.post('/notifications/read', {
    event_ids: eventIds,
    ...(mappingRequestIds.length ? { value_mapping_request_ids: mappingRequestIds } : {}),
  })
}

export async function API_MarkStaffNotificationRead(notificationId: number): Promise<void> {
  await http.post(`/notifications/${notificationId}/read`)
}

export const API_Notifications = async (params: {
  workspace: NotificationWorkspace
  unread_only: boolean
  limit: number
  offset: number
}) => (await http.get<components['schemas']['NotificationPage']>('/notifications', { params })).data

export const API_ReadNotifications = async (event_ids: number[]) => {
  await http.post('/notifications/read', { event_ids })
}

export function issueNotificationHref(workspace: NotificationWorkspace, issueId: string): string {
  // Yêu cầu xử lý lỗi không thuộc admin; tài khoản kiêm quản trị dữ liệu mở ở /data/quality.
  const root =
    workspace === 'MANAGER'
      ? '/manager/quality-issues'
      : workspace === 'STAFF'
        ? '/staff/quality-issues'
        : '/data/quality'
  return `${root}/${encodeURIComponent(issueId)}`
}
