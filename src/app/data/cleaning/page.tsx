import { CleaningView } from '@/views/data/cleaning-view'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export const metadata = { title: 'Làm sạch & Kiểm tra | UniLake AI' }

export default async function CleaningPage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>
}) {
  const params = await searchParams
  const parsed = params.jobId ? Number(params.jobId) : NaN
  const initialJobId = Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
  return (
    <div className="space-y-4">
      <WorkspaceSections area="operations" current="/data/cleaning" />
      <CleaningView initialJobId={initialJobId} />
    </div>
  )
}
