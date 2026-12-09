import { Suspense } from 'react'

import { AdmissionsEnrollmentView } from '@/views/staff/admissions-enrollment-view'

export const metadata = { title: 'Nhập học | UniLake AI' }

export default function AdmissionsEnrollmentPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <AdmissionsEnrollmentView />
    </Suspense>
  )
}
