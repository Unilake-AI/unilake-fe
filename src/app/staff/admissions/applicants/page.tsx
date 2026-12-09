import { Suspense } from 'react'

import { AdmissionsApplicantsView } from '@/views/staff/admissions-applicants-view'

export const metadata = { title: 'Hồ sơ thí sinh | UniLake AI' }

export default function AdmissionsApplicantsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <AdmissionsApplicantsView />
    </Suspense>
  )
}
