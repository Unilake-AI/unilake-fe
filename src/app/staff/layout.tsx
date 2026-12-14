import { Suspense } from 'react'
import type { ReactNode } from 'react'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { StaffWorkspaceLayout } from '@/components/layout/staff-workspace-layout'
import { extractRolesFromToken, getRoleForWorkspace } from '@/config/roles'
import { StaffUploadDialog } from '@/views/staff/staff-upload-view'

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const token = (await cookies()).get('access_token')?.value
  const roles = token ? extractRolesFromToken(token) : []
  const role = getRoleForWorkspace(roles, 'STAFF')
  if (!role) redirect('/login')

  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#F5F6FA]" />}>
      <StaffWorkspaceLayout role={role}>
        {children}
        <StaffUploadDialog />
      </StaffWorkspaceLayout>
    </Suspense>
  )
}
