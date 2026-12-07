import { StaffWorkspaceView } from '@/views/staff/staff-workspace-view'

export const metadata = { title: 'Lịch sử hoạt động | UniLake AI' }

export default function Page() {
  return <StaffWorkspaceView mode="activity" dataAdmin />
}
