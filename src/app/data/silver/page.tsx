import { SilverView } from '@/views/data/silver-view'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export const metadata = { title: 'Phiên bản Silver (Snapshots) | UniLake AI' }

export default function SilverPage() {
  return (
    <div className="space-y-4">
      <WorkspaceSections area="operations" current="/data/silver" />
      <SilverView />
    </div>
  )
}
