import Link from 'next/link'

import { ImportMappingView } from '@/views/data/import-mapping-view'
import { ProfilesView } from '@/views/data/profiles-view'

export const metadata = { title: 'Cấu hình xử lý dữ liệu | UniLake AI' }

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
  const showMapping = Boolean(dataset || workflow || query.tab === 'mapping')
  return (
    <div className="space-y-5">
      <nav
        aria-label="Cấu hình xử lý"
        className="flex flex-wrap gap-2 rounded-lg border bg-card p-2 text-sm"
      >
        <Link
          href="/data/profiles"
          aria-current={!showMapping ? 'page' : undefined}
          className="rounded-md px-3 py-2 hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-primary"
        >
          Quy tắc làm sạch
        </Link>
        <Link
          href="/data/profiles?tab=mapping#value-mapping-requests"
          aria-current={showMapping ? 'page' : undefined}
          className="rounded-md px-3 py-2 hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-primary"
        >
          Ánh xạ tên cột và giá trị
        </Link>
      </nav>
      {showMapping ? (
        <div id="value-mapping-requests" className="scroll-mt-24">
          <ImportMappingView
            key={`${dataset}:${source}:${workflow}`}
            initialDataset={dataset}
            initialSourceType={source}
            initialWorkflow={workflow}
          />
        </div>
      ) : (
        <ProfilesView />
      )}
    </div>
  )
}
