'use client'

import { useState } from 'react'

import { filterControlClassName } from '@/components/page/filter-bar'
import { EmptyState } from '@/components/page/page-parts'
import { Workspace, WorkspaceNotificationsView } from '@/views/staff/staff-workspace-view'
import type { WorkspaceMode } from '@/views/staff/staff-workspace-view'

import { ManagerGate } from './report-parts'

export function ManagerWorkspaceView({ mode }: { mode: WorkspaceMode }) {
  const [chosen, setChosen] = useState('')
  return (
    <ManagerGate>
      {(context) => {
        const domain =
          context.domains.find((item) => item.domain === chosen)?.domain ??
          context.default_domain ??
          context.domains[0]?.domain
        if (!domain) return <EmptyState title="Chưa có phòng phụ trách" />
        return (
          <div className="space-y-4">
            {context.domains.length > 1 && (
              <select
                aria-label="Lĩnh vực"
                value={domain}
                onChange={(e) => setChosen(e.target.value)}
                className={filterControlClassName}
              >
                {context.domains.map((entry) => (
                  <option key={entry.domain} value={entry.domain}>
                    {entry.name}
                  </option>
                ))}
              </select>
            )}
            <Workspace
              key={JSON.stringify([context.user_id, domain, mode])}
              domain={domain}
              mode={mode}
              manager
              managerUserId={context.user_id}
              canCorrectAdmissions={
                domain === 'admissions' && context.roles.includes('ADMISSIONS_MANAGER')
              }
            />
          </div>
        )
      }}
    </ManagerGate>
  )
}

export function ManagerNotificationsView() {
  return <ManagerGate>{() => <WorkspaceNotificationsView manager />}</ManagerGate>
}
