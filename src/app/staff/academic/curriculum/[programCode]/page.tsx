import { AcademicProgramDetailView } from '@/views/staff/academic-program-detail-view'

export const metadata = { title: 'Chi tiết chương trình đào tạo | UniLake AI' }

export default async function AcademicProgramDetailPage({
  params,
}: {
  params: Promise<{ programCode: string }>
}) {
  const { programCode } = await params
  return <AcademicProgramDetailView programCode={decodeURIComponent(programCode)} />
}
