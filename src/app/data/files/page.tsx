import { StaffWorkspaceView } from '@/views/staff/staff-workspace-view'

export const metadata = { title: 'Quản lý tệp | UniLake AI' }

export default function Page() {
  return <StaffWorkspaceView mode="files" dataAdmin />
}
