'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { GraduationCap, Search, Upload } from 'lucide-react'

import { getApiErrorMessage, http } from '@/api/http'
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
import { cn } from '@/lib/utils'

import { formatQualificationType, getHrStatusMeta, str } from './hr-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { HrPage } from './hr-helpers'

type QualTab = 'records' | 'catalog'

const QUAL_TYPE_OPTIONS = [
  { value: '', label: 'Tất cả loại trình độ' },
  { value: 'DOCTORATE', label: 'Tiến sĩ' },
  { value: 'MASTER', label: 'Thạc sĩ' },
  { value: 'BACHELOR', label: 'Đại học / Cử nhân' },
  { value: 'CERTIFICATE', label: 'Chứng chỉ' },
]

function QualificationsWorkspace() {
  const searchParams = useSearchParams()
  const initialTab: QualTab = searchParams.get('tab') === 'catalog' ? 'catalog' : 'records'

  const [tab, setTab] = useState<QualTab>(initialTab)
  const [search, setSearch] = useState('')
  const [qualType, setQualType] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 25

  const endpoint =
    tab === 'catalog'
      ? '/staff/business/hr/qualifications'
      : '/staff/business/hr/employee-qualifications'

  const query = useQuery({
    queryKey: ['hr-qualifications-list', tab, search, qualType, offset],
    queryFn: async () =>
      (
        await http.get<HrPage>(endpoint, {
          params: {
            limit,
            offset,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(qualType ? { qualification_type: qualType } : {}),
          },
        })
      ).data,
  })

  const items = query.data?.items ?? []
  const total = query.data?.total ?? 0
  const uploadHref = `/staff/upload?domain=hr&import_type=${
    tab === 'catalog' ? 'hr_qualifications' : 'hr_employee_qualifications'
  }`

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<GraduationCap />}
        title="Trình độ chuyên môn"
        subtitle="Theo dõi hồ sơ văn bằng nhân sự và danh mục trình độ tham chiếu."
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
              setTab('records')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'records'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Hồ sơ trình độ nhân sự
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('catalog')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'catalog'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Danh mục trình độ
          </button>
        </div>

        <div className="space-y-4 p-4">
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
                placeholder={
                  tab === 'records'
                    ? 'Tìm nhân sự, tên trình độ, chuyên ngành…'
                    : 'Tìm tên hoặc mã trình độ…'
                }
                aria-label="Tìm kiếm"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
              />
            </div>

            <select
              aria-label="Loại trình độ"
              className={filterControlClassName}
              value={qualType}
              onChange={(e) => {
                setQualType(e.target.value)
                setOffset(0)
              }}
            >
              {QUAL_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {query.isPending ? (
            <LoadingState label="Đang tải dữ liệu trình độ chuyên môn…" />
          ) : query.isError ? (
            <ErrorState
              message={getApiErrorMessage(query.error, 'Không thể tải dữ liệu trình độ.')}
              onRetry={() => void query.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState title="Không có dữ liệu trình độ phù hợp" />
          ) : tab === 'records' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-4">Nhân sự</th>
                    <th className="px-3 py-2.5">Tên trình độ</th>
                    <th className="px-3 py-2.5">Loại trình độ</th>
                    <th className="px-3 py-2.5">Chuyên ngành</th>
                    <th className="py-2.5 pl-3 text-right">Năm tốt nghiệp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row, idx) => {
                    const empId = str(row.employee_id || row.employee_code)
                    const empName = str(row.full_name || row.employee_name || row.employee_code)
                    return (
                      <tr key={str(row.employee_qualification_id || row.qualification_id || idx)} className="hover:bg-slate-50/70">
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
                        <td className="px-3 py-2.5 font-medium text-[#172033]">
                          {str(row.qualification_name || row.name) || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {formatQualificationType(row.qualification_type)}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {str(row.specialization || row.major_name) || '—'}
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums text-slate-600">
                          {str(row.graduation_year || row.year) || '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-4">Mã trình độ</th>
                    <th className="px-3 py-2.5">Tên trình độ</th>
                    <th className="px-3 py-2.5">Loại trình độ</th>
                    <th className="py-2.5 pl-3 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row, idx) => {
                    const code = str(row.qualification_code || row.qualification_id)
                    const statusMeta = getHrStatusMeta(row.status)
                    return (
                      <tr key={code || idx} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#172033]">
                          {code}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[#172033]">
                          {str(row.qualification_name || row.name) || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {formatQualificationType(row.qualification_type)}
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
              <span>{formatNumber(total)} bản ghi</span>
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

export function HrQualificationsView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <QualificationsWorkspace />}</StaffContextGate>
    </div>
  )
}
