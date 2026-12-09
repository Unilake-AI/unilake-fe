import type { ReactNode } from 'react'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { ManagerWorkspaceLayout } from '@/components/layout/manager-workspace-layout'
import { extractRolesFromToken, getRoleForWorkspace } from '@/config/roles'

export default async function ManagerLayout({ children }: { children: ReactNode }) {
  const token = (await cookies()).get('access_token')?.value
  const roles = token ? extractRolesFromToken(token) : []
  const role = getRoleForWorkspace(roles, 'MANAGER')
  if (!role) redirect('/login')

  return <ManagerWorkspaceLayout role={role}>{children}</ManagerWorkspaceLayout>
}
