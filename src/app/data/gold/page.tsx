import { GoldView } from '@/views/data/gold-view'
import { WorkspaceSections } from '@/views/data/workspace-sections'

export const metadata = { title: 'Báo cáo Gold | UniLake AI' }

export default function GoldPage() {
  return (
    <div className="space-y-4">
      <WorkspaceSections area="operations" current="/data/gold" />
      <GoldView />
    </div>
  )
}
