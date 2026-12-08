import { AcademicClassDetailView } from '@/views/staff/academic-class-detail-view'

export const metadata = { title: 'Chi tiết lớp học phần | UniLake AI' }

export default async function AcademicClassDetailPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const { classId } = await params
  return <AcademicClassDetailView classId={decodeURIComponent(classId)} />
}
