import { redirect } from 'next/navigation'

/** Giữ link cũ trong thông báo: chuyển sang trang yêu cầu của quản trị dữ liệu. */
export default async function AdminIssuePage({ params }: { params: Promise<{ issueId: string }> }) {
  const { issueId } = await params
  redirect(`/data/quality/${encodeURIComponent(issueId)}`)
}
