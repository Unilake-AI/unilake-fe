import { WorkersView } from '@/views/data/workers-view'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export const metadata = { title: 'Giám sát Worker | UniLake AI' }

export default function WorkersPage() {
  return (
    <div className="space-y-4">
      <WorkspaceSections area="operations" current="/data/workers" />
      <WorkersView />
    </div>
  )
}
