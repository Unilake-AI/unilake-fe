import { AcademicTeachingView } from '@/views/staff/academic-teaching-view'

export const metadata = { title: 'Tổ chức giảng dạy | UniLake AI' }

export default async function TeachingPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string }>
}) {
  const { semester } = await searchParams
  return <AcademicTeachingView initialSemester={semester} />
}
