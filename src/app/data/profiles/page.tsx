import { Settings } from 'lucide-react'

import { PageHeader } from '@/components/page/page-parts'
import { ImportMappingView } from '@/views/data/import-mapping-view'
import { ProfilesView } from '@/views/data/profiles-view'

export const metadata = { title: 'Cấu hình xử lý dữ liệu | UniLake AI' }

export default async function ProfilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = await searchParams
  // Tệp phòng ban nạp lên tự dựng quy tắc làm sạch theo mẫu nghiệp vụ, nên trang mở thẳng vào
  // ánh xạ. Profile làm sạch tự cấu hình chỉ cần cho nguồn ngoài mẫu: ẩn khỏi menu, vẫn mở được
  // qua ?tab=profiles (Quản lý phê duyệt dẫn tới đây).
  if (query.tab === 'profiles') return <ProfilesView />
  const dataset =
    typeof query.dataset_id === 'string' && /^\d+$/.test(query.dataset_id) ? query.dataset_id : ''
  const workflow = typeof query.workflow === 'string' ? query.workflow : ''
  const source = query.source_type === 'EXCEL' ? 'EXCEL' : 'CSV'
  return (
    <div className="space-y-5">
      <PageHeader
        icon={<Settings />}
        title="Cấu hình xử lý"
        breadcrumb={['Quản trị dữ liệu', 'Cấu hình xử lý']}
        description="Ánh xạ tên cột và giá trị trong tệp của phòng ban sang mẫu nghiệp vụ, và duyệt các giá trị mới phòng ban đề nghị thêm."
      />
      <div id="value-mapping-requests" className="scroll-mt-24">
        <ImportMappingView
          key={`${dataset}:${source}:${workflow}`}
          initialDataset={dataset}
          initialSourceType={source}
          initialWorkflow={workflow}
        />
      </div>
    </div>
  )
}
