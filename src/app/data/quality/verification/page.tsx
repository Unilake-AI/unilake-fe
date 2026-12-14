import { QualityView } from '@/views/data/quality-view'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export default function Page() {
  return (
    <div className="space-y-4">
      <WorkspaceSections area="quality" current="/data/quality/verification" />
      <QualityView initialStatus="PENDING_VERIFICATION" />
    </div>
  )
}
