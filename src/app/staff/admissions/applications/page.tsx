import { Suspense } from 'react'

import { AdmissionsApplicationsView } from '@/views/staff/admissions-applications-view'

export const metadata = { title: 'Xét tuyển | UniLake AI' }

export default function AdmissionsApplicationsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <AdmissionsApplicationsView />
    </Suspense>
  )
}
