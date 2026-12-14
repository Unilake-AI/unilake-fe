import { StaffFileDetailPageView } from '@/views/staff/staff-file-detail-page-view'

export const metadata = { title: 'Chi tiết tệp dữ liệu | UniLake AI' }

export default async function StaffFileDetailPage({
  params,
}: {
  params: Promise<{ jobId: string }>
}) {
  const { jobId } = await params
  return <StaffFileDetailPageView jobId={decodeURIComponent(jobId)} />
}
