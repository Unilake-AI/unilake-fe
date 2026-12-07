import Link from 'next/link'

import { PageHeader } from '@/components/page/page-parts'
import { StaffIngestionView } from '@/views/staff/staff-ingestion-view'

export const metadata = { title: 'Lịch sử hoạt động | UniLake AI' }

export default function StaffActivityPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Lịch sử hoạt động"
        breadcrumb={['Không gian cán bộ', 'Lịch sử hoạt động']}
        actions={
          <Link href="/staff/history" className="text-primary underline">
            Lịch sử truy vấn
          </Link>
        }
      />
      <StaffIngestionView />
    </div>
  )
}
