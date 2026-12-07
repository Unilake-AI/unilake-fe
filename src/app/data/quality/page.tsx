import { QualityOverview } from '@/views/data/governance-overview'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export const metadata = { title: 'Chất lượng dữ liệu | UniLake AI' }

export default function QualityPage() {
  return (
    <div className="space-y-4">
      <WorkspaceSections area="quality" current="/data/quality" />
      <QualityOverview />
    </div>
  )
}
