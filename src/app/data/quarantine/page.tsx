import { QuarantineView } from '@/views/data/quarantine-view'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export const metadata = { title: 'Hồ sơ cách ly (Quarantine) | UniLake AI' }

export default function QuarantinePage() {
  return (
    <div className="space-y-4">
      <WorkspaceSections area="quality" current="/data/quarantine" />
      <QuarantineView />
    </div>
  )
}
