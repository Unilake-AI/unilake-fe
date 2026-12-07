import { StaffWorkspaceView } from '@/views/staff/staff-workspace-view'

export const metadata = { title: 'Dữ liệu nghiệp vụ | UniLake AI' }

export default function Page() {
  return <StaffWorkspaceView mode="business" dataAdmin />
}
