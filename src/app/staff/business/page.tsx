import { redirect } from 'next/navigation'

import { StaffWorkspaceView } from '@/views/staff/staff-workspace-view'

export const metadata = { title: 'Hồ sơ và danh mục | UniLake AI' }

function buildForwardQuery(initial: Record<string, string>, extra: Record<string, string> = {}) {
  const query = new URLSearchParams()
  for (const [k, v] of Object.entries(initial)) {
    if (k !== 'domain' && k !== 'entity' && v) {
      query.set(k, v)
    }
  }
  for (const [k, v] of Object.entries(extra)) {
    query.set(k, v)
  }
  const qs = query.toString()
  return qs ? `?${qs}` : ''
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const initial = Object.fromEntries(
    Object.entries(params).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string'
    )
  )

  if (initial.domain === 'admissions') {
    switch (initial.entity) {
      case 'applicants':
        return redirect(`/staff/admissions/applicants${buildForwardQuery(initial)}`)
      case 'years':
        return redirect(`/staff/admissions/catalog${buildForwardQuery(initial, { tab: 'years' })}`)
      case 'methods':
        return redirect(`/staff/admissions/catalog${buildForwardQuery(initial, { tab: 'methods' })}`)
      case 'applications':
        return redirect(`/staff/admissions/applications${buildForwardQuery(initial)}`)
      case 'results':
        return redirect(`/staff/admissions/applications${buildForwardQuery(initial, { tab: 'results' })}`)
      case 'enrollment':
        return redirect(`/staff/admissions/enrollment${buildForwardQuery(initial)}`)
    }
  }

  if (initial.domain === 'hr') {
    switch (initial.entity) {
      case 'employees':
        return redirect(`/staff/hr/employees${buildForwardQuery(initial)}`)
      case 'lecturers':
        return redirect(`/staff/hr/employees${buildForwardQuery(initial, { tab: 'lecturers' })}`)
      case 'positions':
        return redirect(`/staff/hr/organization${buildForwardQuery(initial, { tab: 'positions' })}`)
      case 'departments':
      case 'faculties':
        return redirect(`/staff/hr/organization${buildForwardQuery(initial)}`)
      case 'employee-qualifications':
        return redirect(`/staff/hr/qualifications${buildForwardQuery(initial)}`)
      case 'qualifications':
        return redirect(`/staff/hr/qualifications${buildForwardQuery(initial, { tab: 'catalog' })}`)
      case 'assignments':
        return redirect(`/staff/hr/assignments${buildForwardQuery(initial)}`)
    }
  }

  return <StaffWorkspaceView mode="business" initial={initial} />
}
