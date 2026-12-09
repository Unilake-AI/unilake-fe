import { Suspense } from 'react'

import { HrEmployeesView } from '@/views/staff/hr-employees-view'

export const metadata = { title: 'Hồ sơ nhân sự | UniLake AI' }

export default function HrEmployeesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <HrEmployeesView />
    </Suspense>
  )
}
