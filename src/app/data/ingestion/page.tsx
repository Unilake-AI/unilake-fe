import { IngestionView } from '@/views/data/ingestion-view'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export const metadata = { title: 'Nạp dữ liệu | UniLake AI' }

export default async function IngestionPage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>
}) {
  const params = await searchParams
  const parsed = params.jobId ? Number(params.jobId) : NaN
  const initialJobId = Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
  return (
    <div className="space-y-4">
      <WorkspaceSections area="operations" current="/data/ingestion" />
      <IngestionView initialJobId={initialJobId} />
    </div>
  )
}
