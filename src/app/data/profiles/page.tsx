import { DomainOwners } from '@/components/page/domain-owners'
import { ImportMappingView } from '@/views/data/import-mapping-view'
import { ProfilesView } from '@/views/data/profiles-view'

export const metadata = { title: 'Cấu hình Silver (Profiles) | UniLake AI' }

export default async function ProfilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = await searchParams
  const dataset =
    typeof query.dataset_id === 'string' && /^\d+$/.test(query.dataset_id) ? query.dataset_id : ''
  const workflow = typeof query.workflow === 'string' ? query.workflow : ''
  const source = query.source_type === 'EXCEL' ? 'EXCEL' : 'CSV'
  return (
    <div className="space-y-5">
      <ProfilesView />
      <div id="value-mapping-requests" className="scroll-mt-24">
        <ImportMappingView
          key={`${dataset}:${source}:${workflow}`}
          initialDataset={dataset}
          initialSourceType={source}
          initialWorkflow={workflow}
        />
      </div>
      <DomainOwners />
    </div>
  )
}
