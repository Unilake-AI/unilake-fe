import { StaffWorkspaceView } from '@/views/staff/staff-workspace-view'

export const metadata = { title: 'Hồ sơ và danh mục | UniLake AI' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const initial = Object.fromEntries(
    Object.entries(params).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string'
    )
  )
  return <StaffWorkspaceView mode="business" initial={initial} />
}
