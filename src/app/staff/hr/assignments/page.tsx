import { Suspense } from 'react'

import { HrAssignmentsView } from '@/views/staff/hr-assignments-view'

export const metadata = { title: 'Phân công nhân sự | UniLake AI' }

export default function HrAssignmentsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <HrAssignmentsView />
    </Suspense>
  )
}
