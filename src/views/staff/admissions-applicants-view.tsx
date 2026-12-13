'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Search, Upload, Users } from 'lucide-react'

import { http } from '@/api/http'
import { API_GetStaffDashboard } from '@/api/staff/dashboard'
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

import { getAdmissionStatusMeta, getEnrollmentMeta, str } from './admissions-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { AdmissionsPage, AdmissionsRow } from './admissions-helpers'

// API Hồ sơ thí sinh của Staff chỉ trả mã, họ tên, trường THPT, tỉnh/thành. Ngày sinh, giới
// tính, CCCD và liên hệ là dữ liệu cá nhân được backend cố ý không trả, nên không hiển thị ở đây.

function ApplicantDetailView({
  applicant,
  datasetId,
  onBack,
}: {
  applicant: AdmissionsRow
  datasetId: number
  onBack: () => void
}) {
  const code = str(applicant.applicant_code)
  const fullName = str(applicant.full_name || applicant.name)

  const applications = useQuery({
    queryKey: ['admissions-applicant-applications', datasetId, code],
    enabled: Boolean(code),
    retry: false,
    // Backend không có bộ lọc applicant_code; mã thí sinh được tìm qua `search`, rồi giữ đúng
    // các hồ sơ của thí sinh này (search còn khớp các cột chữ khác).
    queryFn: async () => {
      const page = (
        await http.get<AdmissionsPage>('/staff/business/admissions/applications', {
          params: { limit: 50, dataset_id: datasetId, search: code },
        })
      ).data
      return { ...page, items: page.items.filter((row) => str(row.applicant_code) === code) }
    },
  })

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#BE123C]"
      >
        <ArrowLeft className="size-4" />
        <span>Quay lại Hồ sơ thí sinh</span>
      </button>

      <Card title={fullName || code}>
        <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Mã thí sinh</p>
            <p className="mt-1 font-mono text-sm font-semibold text-[#172033]">{code || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Họ và tên</p>
            <p className="mt-1 text-sm font-semibold text-[#172033]">{fullName || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Trường THPT</p>
            <p className="mt-1 text-sm text-[#172033]">{str(applicant.high_school_name) || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Tỉnh/thành</p>
            <p className="mt-1 text-sm text-[#172033]">{str(applicant.province) || '—'}</p>
          </div>
        </div>
      </Card>

      <Card title="Hồ sơ xét tuyển của thí sinh">
        {applications.isPending ? (
          <LoadingState label="Đang tải hồ sơ xét tuyển…" />
        ) : applications.isError ? (
          <ErrorState
            message="Không thể tải hồ sơ xét tuyển của thí sinh."
            onRetry={() => void applications.refetch()}
          />
        ) : !applications.data?.items.length ? (
          <EmptyState title="Chưa có hồ sơ xét tuyển" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Năm tuyển sinh</th>
                  <th className="px-3 py-2.5">Ngành</th>
                  <th className="px-3 py-2.5">Phương thức</th>
                  <th className="px-3 py-2.5 text-right">Điểm xét tuyển</th>
                  <th className="px-3 py-2.5">Kết quả</th>
                  <th className="px-4 py-2.5 text-right">Nhập học</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.data.items.map((row, idx) => {
                  const statusMeta = getAdmissionStatusMeta(row.admission_status)
                  const enrollMeta = getEnrollmentMeta(row)
                  return (
                    <tr key={str(row.admission_id || idx)}>
                      <td className="px-4 py-2.5 text-slate-700">{str(row.year_label) || '—'}</td>
                      <td className="px-3 py-2.5 font-medium text-[#172033]">
                        {str(row.major_name || row.major_code) || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {str(row.admission_method_name || row.method_name || row.method_code) ||
                          '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                        {str(row.admission_score || row.total_score) || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        {statusMeta ? <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag> : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Tag tone={enrollMeta.tone}>{enrollMeta.label}</Tag>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

function ApplicantsWorkspace() {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [activeApplicant, setActiveApplicant] = useState<AdmissionsRow | null>(null)
  const limit = 25

  // Hồ sơ thí sinh được đọc theo bộ dữ liệu Tuyển sinh; backend trả 404 nếu thiếu dataset_id.
  const admissionsDashboard = useQuery({
    queryKey: ['admissions-enrollment-dashboard-meta'],
    retry: false,
    staleTime: 60_000,
    queryFn: () => API_GetStaffDashboard('admissions', {}),
  })
  const datasetId = admissionsDashboard.data?.dataset_id ?? null

  const query = useQuery({
    queryKey: ['admissions-applicants-list', datasetId, search, offset],
    enabled: !activeApplicant && datasetId !== null,
    queryFn: async () =>
      (
        await http.get<AdmissionsPage>('/staff/business/admissions/applicants', {
          params: {
            limit,
            offset,
            dataset_id: datasetId,
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        })
      ).data,
  })

  if (activeApplicant && datasetId !== null) {
    return (
      <ApplicantDetailView
        applicant={activeApplicant}
        datasetId={datasetId}
        onBack={() => setActiveApplicant(null)}
      />
    )
  }

  const total = query.data?.total ?? 0
  const items = query.data?.items ?? []

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users />}
        title="Hồ sơ thí sinh"
        description="Tra cứu thông tin thí sinh đăng ký dự tuyển."
        actions={
          <Link
            href="/staff/upload?domain=admissions"
            className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
          >
            <Upload className="size-4" aria-hidden="true" />
            Nạp dữ liệu
          </Link>
        }
      />

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setOffset(0)
            }}
            placeholder="Tìm theo mã thí sinh, họ tên, trường THPT, tỉnh/thành…"
            aria-label="Tìm kiếm thí sinh"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
          />
        </div>

        {admissionsDashboard.isPending ? (
          <LoadingState label="Đang tải danh sách thí sinh…" />
        ) : admissionsDashboard.isError ? (
          <ErrorState
            message="Không thể xác định bộ dữ liệu Tuyển sinh."
            onRetry={() => void admissionsDashboard.refetch()}
          />
        ) : datasetId === null ? (
          <EmptyState title="Chưa có bộ dữ liệu Tuyển sinh để tra cứu thí sinh" />
        ) : query.isPending ? (
          <LoadingState label="Đang tải danh sách thí sinh…" />
        ) : query.isError ? (
          <ErrorState
            message="Không thể tải danh sách thí sinh."
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState title="Không có thí sinh phù hợp" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 pr-4">Mã thí sinh</th>
                  <th className="px-3 py-2.5">Họ và tên</th>
                  <th className="px-3 py-2.5">Trường THPT</th>
                  <th className="py-2.5 pl-3">Tỉnh/thành</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row, idx) => {
                  const code = str(row.applicant_code)
                  const key = str(row.applicant_id || code || idx)
                  return (
                    <tr key={key} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4">
                        <button
                          type="button"
                          onClick={() => setActiveApplicant(row)}
                          className="font-mono text-xs font-semibold text-[#BE123C] hover:underline"
                        >
                          {code || 'Xem chi tiết'}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#172033]">
                        {str(row.full_name || row.name) || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {str(row.high_school_name) || '—'}
                      </td>
                      <td className="py-2.5 pl-3 text-slate-600">{str(row.province) || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>{formatNumber(total)} thí sinh</span>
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

export function AdmissionsApplicantsView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <ApplicantsWorkspace />}</StaffContextGate>
    </div>
  )
}
