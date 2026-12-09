'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { Search, Upload, UserCheck } from 'lucide-react'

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

import {
  formatDateDDMMYYYY,
  getAdmissionStatusMeta,
  getEnrollmentMeta,
  str,
} from './admissions-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { AdmissionsPage } from './admissions-helpers'

const ENROLLMENT_SUBSETS = [
  { value: '', label: 'Tất cả hồ sơ trúng tuyển' },
  { value: 'confirmed', label: 'Đã xác nhận nhập học' },
  { value: 'pending-confirmation', label: 'Đang chờ xác nhận' },
  { value: 'declined', label: 'Từ chối nhập học' },
]

export function EnrollmentWorkspace({
  lockedYearLabel,
  embedded = false,
}: {
  lockedYearLabel?: string
  embedded?: boolean
} = {}) {
  const searchParams = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') ?? '')
  const [yearLabel, setYearLabel] = useState(lockedYearLabel ?? searchParams.get('year_label') ?? '')
  const [subset, setSubset] = useState(searchParams.get('subset') ?? '')
  const [offset, setOffset] = useState(0)
  const limit = 25

  const effectiveYearLabel = lockedYearLabel ?? yearLabel

  const yearsQuery = useQuery({
    queryKey: ['admissions-filter-years'],
    enabled: !lockedYearLabel,
    queryFn: async () =>
      (await http.get<AdmissionsPage>('/staff/business/admissions/years', { params: { limit: 100 } }))
        .data.items,
  })

  const admissionsDashboard = useQuery({
    queryKey: ['admissions-enrollment-dashboard-meta'],
    retry: false,
    staleTime: 60_000,
    queryFn: () => API_GetStaffDashboard('admissions', {}),
  })

  const datasetId = admissionsDashboard.data?.dataset_id ?? null

  const query = useQuery({
    queryKey: ['admissions-enrollment-list', datasetId, search, effectiveYearLabel, offset],
    enabled: !admissionsDashboard.isPending,
    queryFn: async () =>
      (
        await http.get<AdmissionsPage>('/staff/business/admissions/applications', {
          params: {
            limit,
            offset,
            admission_status: 'ACCEPTED',
            ...(datasetId ? { dataset_id: datasetId } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(effectiveYearLabel ? { year_label: effectiveYearLabel } : {}),
          },
        })
      ).data,
  })

  const rawItems = query.data?.items ?? []
  const items = !subset
    ? rawItems
    : rawItems.filter((row) => {
        const meta = getEnrollmentMeta(row)
        if (subset === 'confirmed') return meta.label === 'Đã xác nhận nhập học'
        if (subset === 'declined') return meta.label === 'Từ chối nhập học'
        return meta.label === 'Chờ xác nhận'
      })
  const total = query.data?.total ?? 0
  const showStudentLink = items.some((r) => Boolean(str(r.student_code)))

  return (
    <div className="space-y-4">
      {!embedded && (
        <PageHeader
          icon={<UserCheck />}
          title="Nhập học"
          subtitle="Theo dõi xác nhận nhập học của thí sinh trúng tuyển."
          actions={
            <Link
              href="/staff/upload?domain=admissions&import_type=admissions_enrollment"
              className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
            >
              <Upload className="size-4" aria-hidden="true" />
              Nhập dữ liệu
            </Link>
          }
        />
      )}

      <div className={embedded ? 'space-y-4 p-4' : 'space-y-4 rounded-xl border border-slate-200 bg-white p-4'}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setOffset(0)
              }}
              placeholder="Tìm mã thí sinh, họ tên…"
              aria-label="Tìm kiếm"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
            />
          </div>

          {!lockedYearLabel && (
            <select
              aria-label="Năm tuyển sinh"
              className={filterControlClassName}
              value={yearLabel}
              onChange={(e) => {
                setYearLabel(e.target.value)
                setOffset(0)
              }}
            >
              <option value="">Tất cả năm tuyển sinh</option>
              {(yearsQuery.data ?? []).map((y, i) => {
                const label = str(y.year_label || y.name)
                return (
                  <option key={label || i} value={label}>
                    {label}
                  </option>
                )
              })}
            </select>
          )}

          <select
            aria-label="Tình trạng xác nhận"
            className={filterControlClassName}
            value={subset}
            onChange={(e) => {
              setSubset(e.target.value)
              setOffset(0)
            }}
          >
            {ENROLLMENT_SUBSETS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {query.isPending ? (
          <LoadingState label="Đang tải danh sách xác nhận nhập học…" />
        ) : query.isError ? (
          <ErrorState
            message={getApiErrorMessage(query.error, 'Không thể tải dữ liệu xác nhận nhập học.')}
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState title="Chưa có hồ sơ xác nhận nhập học phù hợp" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 pr-4">Thí sinh</th>
                  <th className="px-3 py-2.5">Năm</th>
                  <th className="px-3 py-2.5">Ngành trúng tuyển</th>
                  <th className="px-3 py-2.5">Kết quả xét tuyển</th>
                  <th className="px-3 py-2.5">Ngày xác nhận</th>
                  {showStudentLink && <th className="px-3 py-2.5">Mã sinh viên</th>}
                  <th className="py-2.5 pl-3 text-right">Tình trạng nhập học</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row, idx) => {
                  const statusMeta = getAdmissionStatusMeta(row.admission_status)
                  const enrollMeta = getEnrollmentMeta(row)
                  const studentCode = str(row.student_code)
                  const key = str(row.admission_id || row.applicant_code || idx)
                  return (
                    <tr key={key} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-[#172033]">
                          {str(row.full_name || row.applicant_name) || str(row.applicant_code) || '—'}
                        </p>
                        {str(row.applicant_code) && (
                          <p className="font-mono text-xs text-slate-500">
                            {str(row.applicant_code)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{str(row.year_label) || '—'}</td>
                      <td className="px-3 py-2.5 font-medium text-[#172033]">
                        {str(row.major_name || row.major_code) || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        {statusMeta ? <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag> : '—'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-slate-600">
                        {formatDateDDMMYYYY(row.confirmed_at ?? row.enrollment_confirmed_at)}
                      </td>
                      {showStudentLink && (
                        <td className="px-3 py-2.5 font-mono text-xs text-[#BE123C]">
                          {studentCode || '—'}
                        </td>
                      )}
                      <td className="py-2.5 pl-3 text-right">
                        <Tag tone={enrollMeta.tone}>{enrollMeta.label}</Tag>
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
            <span>{formatNumber(total)} hồ sơ</span>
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

export function AdmissionsEnrollmentView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <EnrollmentWorkspace />}</StaffContextGate>
    </div>
  )
}
