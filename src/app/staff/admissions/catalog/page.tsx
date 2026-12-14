import { Suspense } from 'react'

import { AdmissionsCatalogView } from '@/views/staff/admissions-catalog-view'

export const metadata = { title: 'Danh mục tuyển sinh | UniLake AI' }

export default function AdmissionsCatalogPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <AdmissionsCatalogView />
    </Suspense>
  )
}
