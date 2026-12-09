import { Suspense } from 'react'

import { HrQualificationsView } from '@/views/staff/hr-qualifications-view'

export const metadata = { title: 'Trình độ chuyên môn | UniLake AI' }

export default function HrQualificationsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <HrQualificationsView />
    </Suspense>
  )
}
