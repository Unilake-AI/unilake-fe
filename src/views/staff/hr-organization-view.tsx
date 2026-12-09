'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { Network, Search, Upload } from 'lucide-react'

import { getApiErrorMessage, http } from '@/api/http'
import { API_GetStaffDashboard } from '@/api/staff/dashboard'
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { getHrStatusMeta, str } from './hr-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { HrPage } from './hr-helpers'

type OrgTab = 'units' | 'positions'

function OrganizationWorkspace() {
  const searchParams = useSearchParams()
  const initialTab: OrgTab = searchParams.get('tab') === 'positions' ? 'positions' : 'units'

  const [tab, setTab] = useState<OrgTab>(initialTab)
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 25

  const hrDashboard = useQuery({
    queryKey: ['hr-org-dashboard-meta'],
    enabled: tab === 'units',
    retry: false,
    staleTime: 60_000,
    queryFn: () => API_GetStaffDashboard('hr', {}),
  })

  const positionsQuery = useQuery({
    queryKey: ['hr-org-positions', search, offset],
    enabled: tab === 'positions',
    queryFn: async () =>
      (
        await http.get<HrPage>('/staff/business/hr/positions', {
          params: {
            limit,
            offset,
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        })
      ).data,
  })

  const unitOptions = (
    hrDashboard.data?.filters.find((f) => f.key === 'department_code')?.options ?? []
  ).filter((opt) => {
    if (!search.trim()) return true
    const q = search.trim().toLowerCase()
    return (
      opt.value.toLowerCase().includes(q) || (opt.label || '').toLowerCase().includes(q)
    )
  })

  const positions = positionsQuery.data?.items ?? []
  const posTotal = positionsQuery.data?.total ?? 0
  const uploadHref = `/staff/upload?domain=hr&import_type=${
    tab === 'positions' ? 'hr_positions' : 'hr_employees'
  }`

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Network />}
        title="Cơ cấu tổ chức"
        subtitle="Danh mục đơn vị công tác, phòng ban, khoa và chức vụ quản lý."
        actions={
          <Link
            href={uploadHref}
            className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
          >
            <Upload className="size-4" aria-hidden="true" />
            Nhập dữ liệu
          </Link>
        }
      />

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex gap-6 border-b border-slate-200 px-4">
          <button
            type="button"
            onClick={() => {
              setTab('units')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'units'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Đơn vị &amp; Phòng ban
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('positions')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'positions'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Chức vụ
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setOffset(0)
              }}
              placeholder={
                tab === 'units' ? 'Tìm mã hoặc tên đơn vị…' : 'Tìm mã hoặc tên chức vụ…'
              }
              aria-label="Tìm kiếm"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
            />
          </div>

          {tab === 'units' ? (
            hrDashboard.isPending ? (
              <LoadingState label="Đang tải danh mục đơn vị…" />
            ) : hrDashboard.isError ? (
              <ErrorState
                message="Không thể tải danh mục đơn vị."
                onRetry={() => void hrDashboard.refetch()}
              />
            ) : unitOptions.length === 0 ? (
              <EmptyState title="Chưa có dữ liệu đơn vị công tác" />
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="py-2.5 pr-4">Mã đơn vị</th>
                        <th className="px-3 py-2.5">Tên đơn vị / Khoa / Phòng ban</th>
                        <th className="py-2.5 pl-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {unitOptions.map((u) => (
                        <tr key={u.value} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#172033]">
                            {u.value}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#172033]">
                            {u.label || u.value}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <Link
                              href={`/staff/hr/employees?department_code=${encodeURIComponent(u.value)}`}
                              className="text-xs font-semibold text-[#BE123C] hover:underline"
                            >
                              Xem nhân sự
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-slate-500">
                  Cấu trúc phân cấp đơn vị cha–con chưa được Backend cung cấp nên danh sách hiển thị
                  dạng phẳng theo đơn vị hiện hành.
                </p>
              </div>
            )
          ) : positionsQuery.isPending ? (
            <LoadingState label="Đang tải danh mục chức vụ…" />
          ) : positionsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(positionsQuery.error, 'Không thể tải danh mục chức vụ.')}
              onRetry={() => void positionsQuery.refetch()}
            />
          ) : positions.length === 0 ? (
            <EmptyState title="Chưa có dữ liệu chức vụ" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-2.5 pr-4">Mã chức vụ</th>
                      <th className="px-3 py-2.5">Tên chức vụ</th>
                      <th className="px-3 py-2.5">Cấp chức vụ</th>
                      <th className="py-2.5 pl-3 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {positions.map((pos, idx) => {
                      const code = str(pos.position_code || pos.position_id)
                      const statusMeta = getHrStatusMeta(pos.status)
                      return (
                        <tr key={code || idx} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#172033]">
                            {code}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#172033]">
                            {str(pos.position_name || pos.name) || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {str(pos.position_level || pos.level) || '—'}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            {statusMeta ? <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag> : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {posTotal > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{formatNumber(posTotal)} chức vụ</span>
                  <div className="flex items-center gap-3">
                    <span>
                      {offset + 1}–{Math.min(offset + limit, posTotal)} trên {formatNumber(posTotal)}
                    </span>
                    {posTotal > limit && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          disabled={!offset}
                          onClick={() => setOffset(Math.max(0, offset - limit))}
                        >
                          Trang trước
                        </Button>
                        <Button
                          variant="outline"
                          disabled={offset + limit >= posTotal}
                          onClick={() => setOffset(offset + limit)}
                        >
                          Trang sau
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function HrOrganizationView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <OrganizationWorkspace />}</StaffContextGate>
    </div>
  )
}
