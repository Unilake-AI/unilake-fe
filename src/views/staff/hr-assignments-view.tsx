'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { ClipboardCheck, Search, Upload } from 'lucide-react'

import { getApiErrorMessage, http } from '@/api/http'
import { API_GetStaffDashboard } from '@/api/staff/dashboard'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'

import { formatDateDDMMYYYY, getAssignmentStatusMeta, str } from './hr-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { HrPage } from './hr-helpers'

const ASSIGNMENT_STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'ACTIVE', label: 'Đang phân công' },
  { value: 'ENDED', label: 'Đã kết thúc' },
  { value: 'INACTIVE', label: 'Ngừng áp dụng' },
]

function AssignmentsWorkspace() {
  const searchParams = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') ?? '')
  const [departmentCode, setDepartmentCode] = useState(searchParams.get('department_code') ?? '')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? '')
  const [offset, setOffset] = useState(0)
  const limit = 25

  const hrDashboard = useQuery({
    queryKey: ['hr-assignments-dashboard-meta'],
    retry: false,
    staleTime: 60_000,
    queryFn: () => API_GetStaffDashboard('hr', {}),
  })

  const departmentOptions =
    hrDashboard.data?.filters.find((f) => f.key === 'department_code')?.options ?? []

  const query = useQuery({
    queryKey: ['hr-assignments-list', search, departmentCode, statusFilter, offset],
    queryFn: async () =>
      (
        await http.get<HrPage>('/staff/business/hr/assignments', {
          params: {
            limit,
            offset,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(departmentCode ? { department_code: departmentCode } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
          },
        })
      ).data,
  })

  const items = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const hasFilters = Boolean(search || departmentCode || statusFilter)

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<ClipboardCheck />}
        title="Phân công nhân sự"
        subtitle="Theo dõi phân công đơn vị, chức vụ và lịch sử nhiệm vụ (tách biệt với phân công giảng dạy)."
        actions={
          <Link
            href="/staff/upload?domain=hr&import_type=hr_assignments"
            className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
          >
            <Upload className="size-4" aria-hidden="true" />
            Nhập dữ liệu
          </Link>
        }
      />

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setOffset(0)
              }}
              placeholder="Tìm nhân sự, đơn vị, chức vụ…"
              aria-label="Tìm kiếm"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
            />
          </div>

          <select
            aria-label="Đơn vị công tác"
            className={filterControlClassName}
            value={departmentCode}
            onChange={(e) => {
              setDepartmentCode(e.target.value)
              setOffset(0)
            }}
          >
            <option value="">Tất cả đơn vị</option>
            {departmentOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label || opt.value}
              </option>
            ))}
          </select>

          <select
            aria-label="Trạng thái phân công"
            className={filterControlClassName}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setOffset(0)
            }}
          >
            {ASSIGNMENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <Button
              variant="outline"
              onClick={() => {
                setSearch('')
                setDepartmentCode('')
                setStatusFilter('')
                setOffset(0)
              }}
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>

        {query.isPending ? (
          <LoadingState label="Đang tải danh sách phân công nhân sự…" />
        ) : query.isError ? (
          <ErrorState
            message={getApiErrorMessage(query.error, 'Không thể tải danh sách phân công.')}
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState title="Không có dữ liệu phân công phù hợp" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 pr-4">Nhân sự</th>
                  <th className="px-3 py-2.5">Đơn vị công tác</th>
                  <th className="px-3 py-2.5">Chức vụ / Nhiệm vụ</th>
                  <th className="px-3 py-2.5">Ngày bắt đầu</th>
                  <th className="px-3 py-2.5">Ngày kết thúc</th>
                  <th className="py-2.5 pl-3 text-right">Trạng thái phân công</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row, idx) => {
                  const empId = str(row.employee_id || row.employee_code)
                  const empName = str(row.full_name || row.employee_name || row.employee_code)
                  const statusMeta = getAssignmentStatusMeta(row.assignment_status ?? row.status)
                  return (
                    <tr key={str(row.assignment_id || idx)} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4">
                        {empId ? (
                          <Link
                            href={`/staff/hr/employees?employee_id=${encodeURIComponent(empId)}`}
                            className="font-semibold text-[#BE123C] hover:underline"
                          >
                            {empName || empId}
                          </Link>
                        ) : (
                          <span className="font-medium text-[#172033]">{empName || '—'}</span>
                        )}
                        {str(row.employee_code) && (
                          <p className="font-mono text-xs text-slate-500">
                            {str(row.employee_code)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {str(row.department_name || row.unit_name) || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#172033]">
                        {str(row.position_name || row.role_name) || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                        {formatDateDDMMYYYY(row.start_date)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                        {formatDateDDMMYYYY(row.end_date)}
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
        )}

        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>{formatNumber(total)} lượt phân công</span>
            <div className="flex items-center gap-3">
              <span>
                {offset + 1}–{Math.min(offset + limit, total)} trên {formatNumber(total)}
              </span>
              {total > limit && (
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
                    disabled={offset + limit >= total}
                    onClick={() => setOffset(offset + limit)}
                  >
                    Trang sau
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function HrAssignmentsView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <AssignmentsWorkspace />}</StaffContextGate>
    </div>
  )
}
