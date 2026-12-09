import { Suspense } from 'react'

import { ManagerSupervisionView } from '@/views/manager/manager-supervision-view'

export const metadata = { title: 'Giám sát dữ liệu | UniLake AI' }

export default function ManagerSupervisionPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải…</div>}>
      <ManagerSupervisionView />
    </Suspense>
  )
}
