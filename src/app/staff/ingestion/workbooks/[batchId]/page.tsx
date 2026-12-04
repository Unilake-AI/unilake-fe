import { WorkbookBatchTracker } from '@/views/staff/staff-workbook-plan'

export default async function WorkbookBatchPage({
  params,
}: {
  params: Promise<{ batchId: string }>
}) {
  const { batchId } = await params
  return <WorkbookBatchTracker batchId={batchId} />
}
