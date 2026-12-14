import { Suspense } from 'react'

import { AcademicGradesView } from '@/views/staff/academic-grades-view'

export const metadata = { title: 'Bảng điểm | UniLake AI' }

export default function AcademicGradesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <AcademicGradesView />
    </Suspense>
  )
}
