import { Suspense } from 'react'

import { HrOrganizationView } from '@/views/staff/hr-organization-view'

export const metadata = { title: 'Cơ cấu tổ chức | UniLake AI' }

export default function HrOrganizationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <HrOrganizationView />
    </Suspense>
  )
}
