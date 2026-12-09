'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, ClipboardCheck, Clock, Search, Upload } from 'lucide-react'

import { getApiErrorMessage, http } from '@/api/http'
import { API_GetStaffDashboard } from '@/api/staff/dashboard'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import {
  formatDateDDMMYYYY,
  getAdmissionStatusMeta,
  getEnrollmentMeta,
  num,
  str,
} from './admissions-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { AdmissionsPage, AdmissionsRow } from './admissions-helpers'

type SelectionTab = 'applications' | 'results'

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'APPLIED', label: 'Chờ kết quả' },
  { value: 'ACCEPTED', label: 'Trúng tuyển' },
  { value: 'REJECTED', label: 'Không trúng tuyển' },
  { value: 'WAITLISTED', label: 'Danh sách chờ' },
  { value: 'WITHDRAWN', label: 'Đã rút hồ sơ' },
]

function TimelineStep({
  title,
  detail,
  state,
}: {
  title: string
  detail: string
  state: 'done' | 'active' | 'pending'
}) {
  return (
    <li className="flex items-start gap-3">
      <div className="mt-0.5 shrink-0" aria-hidden="true">
        {state === 'done' ? (
          <CheckCircle2 className="size-4 text-emerald-600" />
        ) : state === 'active' ? (
          <Clock className="size-4 text-amber-600" />
        ) : (
          <span className="block size-4 rounded-full bg-slate-300" />
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#172033]">{title}</p>
        <p className="text-xs text-slate-500">{detail}</p>
      </div>
    </li>
  )
}

function ApplicationDetailView({
  row,
  onBack,
}: {
  row: AdmissionsRow
  onBack: () => void
}) {
  const statusMeta = getAdmissionStatusMeta(row.admission_status)
  const enrollMeta = getEnrollmentMeta(row)
  const admissionStatus = str(row.admission_status).trim().toUpperCase()
  const enrollmentStatus = str(row.enrollment_status || row.confirmation_status)
    .trim()
    .toUpperCase()
  const score = num(row.admission_score ?? row.total_score)
  const regDate = formatDateDDMMYYYY(
    row.applied_at ?? row.registration_date ?? row.application_date
  )
  const studentCode = str(row.student_code)
  const fullName = str(row.full_name || row.applicant_name || row.applicant_code)
  const applicantCode = str(row.applicant_code)
  const majorName = str(row.major_name || row.major_code)
  const yearLabel = str(row.year_label)
  const methodName = str(row.admission_method_name || row.method_name || row.method_code)

  const enrollStepState: 'done' | 'active' | 'pending' =
    row.enrollment_confirmed === true ||
    enrollmentStatus === 'CONFIRMED' ||
    enrollmentStatus === 'ENROLLED'
      ? 'done'
      : admissionStatus === 'ACCEPTED'
        ? 'active'
        : 'pending'

  const completedEnrollment = Boolean(studentCode) || enrollmentStatus === 'ENROLLED'

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#BE123C]"
      >
        <ArrowLeft className="size-4" />
        <span>Quay lại Xét tuyển</span>
      </button>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#172033]">{fullName}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {[applicantCode, majorName, yearLabel].filter(Boolean).join(' · ') || '—'}
            </p>
          </div>
          {statusMeta && <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>}
        </div>

        <div className="grid gap-4 pt-3 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Phương thức xét tuyển</p>
            <p className="mt-1 text-sm font-semibold text-[#172033]">{methodName || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Ngày đăng ký</p>
            <p className="mt-1 text-sm font-semibold text-[#172033]">{regDate}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Điểm xét tuyển</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-[#172033]">
              {score != null ? formatNumber(score) : 'Chưa cập nhật'}
            </p>
          </div>
        </div>
      </div>

      <Card title="Tiến trình hồ sơ">
        <ol className="space-y-3.5 p-4">
          <TimelineStep
            title="Đăng ký xét tuyển"
            detail={regDate !== '—' ? regDate : 'Đã tiếp nhận hồ sơ'}
            state="done"
          />
          <TimelineStep
            title="Cập nhật điểm xét tuyển"
            detail={score != null ? `Điểm xét tuyển: ${formatNumber(score)}` : 'Chưa có dữ liệu điểm'}
            state={score != null ? 'done' : 'active'}
          />
          <TimelineStep
            title="Kết quả xét tuyển"
            detail={statusMeta ? statusMeta.label : 'Chưa có kết quả'}
            state={
              admissionStatus === 'ACCEPTED'
                ? 'done'
                : admissionStatus && admissionStatus !== 'APPLIED' && admissionStatus !== 'PENDING'
                  ? 'active'
                  : 'pending'
            }
          />
          <TimelineStep
            title="Xác nhận nhập học"
            detail={enrollMeta.label}
            state={enrollStepState}
          />
          <TimelineStep
            title="Hoàn tất nhập học"
            detail={
              completedEnrollment
                ? studentCode
                  ? `Đã cấp MSSV: ${studentCode}`
                  : 'Đã hoàn tất nhập học'
                : 'Chưa đến giai đoạn'
            }
            state={completedEnrollment ? 'done' : 'pending'}
          />
        </ol>
      </Card>
    </div>
  )
}

export function SelectionWorkspace({
  lockedYearLabel,
  embedded = false,
}: {
  lockedYearLabel?: string
  embedded?: boolean
} = {}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialTab: SelectionTab = searchParams.get('tab') === 'results' ? 'results' : 'applications'
  const [tab, setTab] = useState<SelectionTab>(initialTab)
  const [search, setSearch] = useState(searchParams.get('search') ?? '')
  const [yearLabel, setYearLabel] = useState(lockedYearLabel ?? searchParams.get('year_label') ?? '')
  const [majorCode, setMajorCode] = useState(searchParams.get('major_code') ?? '')
  const [methodCode, setMethodCode] = useState(searchParams.get('method_code') ?? '')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('admission_status') ?? '')
  const [offset, setOffset] = useState(0)
  const [activeRow, setActiveRow] = useState<AdmissionsRow | null>(null)
  const limit = 25

  const effectiveYearLabel = lockedYearLabel ?? yearLabel

  const yearsQuery = useQuery({
    queryKey: ['admissions-filter-years'],
    enabled: !lockedYearLabel,
    queryFn: async () =>
      (await http.get<AdmissionsPage>('/staff/business/admissions/years', { params: { limit: 100 } }))
        .data.items,
  })

  const methodsQuery = useQuery({
    queryKey: ['admissions-filter-methods'],
    queryFn: async () =>
      (
        await http.get<AdmissionsPage>('/staff/business/admissions/methods', {
          params: { limit: 100 },
        })
      ).data.items,
  })

  const admissionsDashboard = useQuery({
    queryKey: ['admissions-selection-dashboard-meta', effectiveYearLabel],
    retry: false,
    staleTime: 60_000,
    queryFn: () =>
      API_GetStaffDashboard(
        'admissions',
        effectiveYearLabel ? { year_label: effectiveYearLabel } : {}
      ),
  })

  const datasetId = admissionsDashboard.data?.dataset_id ?? null

  const majorOptions = (() => {
    const filterDef = admissionsDashboard.data?.filters.find((f) => f.key === 'major_code')
    const fromFilter = (filterDef?.options ?? []).map((opt) => ({
      code: opt.value,
      name: opt.label || opt.value,
    }))
    const byMajorChart = admissionsDashboard.data?.charts.find(
      (c) =>
        ['by_major', 'applications_by_major', 'admissions_by_major'].includes(
          (c.key || c.id || '').toLowerCase()
        ) || /ngành|major/i.test(c.label)
    )
    const fromChart = (byMajorChart?.points ?? [])
      .map((p) => ({
        code: str(p.drilldown.params.major_code || p.drilldown.params.major_id),
        name: p.label || str(p.drilldown.params.major_code),
      }))
      .filter((m) => m.code)

    const merged = new Map<string, string>()
    for (const m of [...fromFilter, ...fromChart]) {
      if (m.code && !merged.has(m.code)) merged.set(m.code, m.name)
    }
    if (majorCode && !merged.has(majorCode)) {
      merged.set(majorCode, majorCode)
    }
    return Array.from(merged.entries()).map(([code, name]) => ({ code, name }))
  })()

  const listQuery = useQuery({
    queryKey: [
      'admissions-selection-list',
      tab,
      datasetId,
      search,
      effectiveYearLabel,
      majorCode,
      methodCode,
      statusFilter,
      offset,
    ],
    enabled: !activeRow && !admissionsDashboard.isPending,
    queryFn: async () =>
      (
        await http.get<AdmissionsPage>('/staff/business/admissions/applications', {
          params: {
            limit,
            offset,
            ...(datasetId ? { dataset_id: datasetId } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(effectiveYearLabel ? { year_label: effectiveYearLabel } : {}),
            ...(majorCode ? { major_code: majorCode } : {}),
            ...(methodCode ? { method_code: methodCode } : {}),
            ...(statusFilter ? { admission_status: statusFilter } : {}),
          },
        })
      ).data,
  })

  if (activeRow) {
    return <ApplicationDetailView row={activeRow} onBack={() => setActiveRow(null)} />
  }

  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0
  const hasFilters = Boolean(search || (!lockedYearLabel && yearLabel) || majorCode || methodCode || statusFilter)

  const uploadHref = `/staff/upload?domain=admissions&import_type=${
    tab === 'results' ? 'admissions_results' : 'admissions_registration'
  }`

  return (
    <div className="space-y-4">
      {!embedded && (
        <>
          <div>
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#BE123C]"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Quay lại trang trước</span>
            </button>
          </div>
          <PageHeader
            icon={<ClipboardCheck />}
            title="Xét tuyển"
            subtitle="Theo dõi hồ sơ đăng ký xét tuyển và kết quả xét tuyển của thí sinh."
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
        </>
      )}

      <div className={embedded ? '' : 'rounded-xl border border-slate-200 bg-white'}>
        <div className="flex gap-6 border-b border-slate-200 px-4">
          <button
            type="button"
            onClick={() => {
              setTab('applications')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'applications'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Hồ sơ đăng ký xét tuyển
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('results')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'results'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Kết quả xét tuyển
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
              aria-label="Ngành đào tạo"
              className={filterControlClassName}
              value={majorCode}
              onChange={(e) => {
                setMajorCode(e.target.value)
                setOffset(0)
              }}
            >
              <option value="">Tất cả ngành</option>
              {(majorOptions ?? []).map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Phương thức xét tuyển"
              className={filterControlClassName}
              value={methodCode}
              onChange={(e) => {
                setMethodCode(e.target.value)
                setOffset(0)
              }}
            >
              <option value="">Tất cả phương thức</option>
              {(methodsQuery.data ?? []).map((m, i) => {
                const code = str(m.method_code)
                const name = str(m.method_name || m.name || code)
                return (
                  <option key={code || i} value={code}>
                    {name}
                  </option>
                )
              })}
            </select>

            <select
              aria-label="Trạng thái xét tuyển"
              className={filterControlClassName}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setOffset(0)
              }}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('')
                  setYearLabel('')
                  setMajorCode('')
                  setMethodCode('')
                  setStatusFilter('')
                  setOffset(0)
                }}
              >
                Xóa bộ lọc
              </Button>
            </div>
          )}

          {listQuery.isPending ? (
            <LoadingState label="Đang tải dữ liệu xét tuyển…" />
          ) : listQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(listQuery.error, 'Không thể tải dữ liệu xét tuyển.')}
              onRetry={() => void listQuery.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState title="Không có hồ sơ phù hợp" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-4">Thí sinh</th>
                    <th className="px-3 py-2.5">Năm</th>
                    <th className="px-3 py-2.5">Ngành</th>
                    <th className="px-3 py-2.5">Phương thức</th>
                    {tab === 'results' && <th className="px-3 py-2.5 text-right">Điểm XT</th>}
                    <th className="py-2.5 pl-3 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row, idx) => {
                    const statusMeta = getAdmissionStatusMeta(row.admission_status)
                    const key = str(row.admission_id || row.applicant_code || idx)
                    return (
                      <tr key={key} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4">
                          <button
                            type="button"
                            onClick={() => setActiveRow(row)}
                            className="text-left"
                          >
                            <p className="font-semibold text-[#BE123C] hover:underline">
                              {str(row.full_name || row.applicant_name) || str(row.applicant_code) || 'Xem chi tiết'}
                            </p>
                            {str(row.applicant_code) && (
                              <p className="font-mono text-xs text-slate-500">
                                {str(row.applicant_code)}
                              </p>
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{str(row.year_label) || '—'}</td>
                        <td className="px-3 py-2.5 font-medium text-[#172033]">
                          {str(row.major_name || row.major_code) || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {str(row.admission_method_name || row.method_name || row.method_code) || '—'}
                        </td>
                        {tab === 'results' && (
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#172033]">
                            {str(row.admission_score || row.total_score) || '—'}
                          </td>
                        )}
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
    </div>
  )
}

export function AdmissionsApplicationsView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <SelectionWorkspace />}</StaffContextGate>
    </div>
  )
}
