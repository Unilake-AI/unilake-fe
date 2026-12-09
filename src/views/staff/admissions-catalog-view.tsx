'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Calendar, Layers, Search, Upload } from 'lucide-react'

import { http } from '@/api/http'
import { API_GetStaffDashboard } from '@/api/staff/dashboard'
import type { StaffDashboard } from '@/api/staff/dashboard'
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

import { SelectionWorkspace } from './admissions-applications-view'
import { EnrollmentWorkspace } from './admissions-enrollment-view'
import {
  formatDateDDMMYYYY,
  getCatalogStatusMeta,
  num,
  str,
} from './admissions-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { AdmissionsPage, AdmissionsRow } from './admissions-helpers'

type CatalogTab = 'years' | 'methods'

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'ACTIVE', label: 'Đang hoạt động' },
  { value: 'OPEN', label: 'Đang mở' },
  { value: 'CLOSED', label: 'Đã kết thúc' },
  { value: 'INACTIVE', label: 'Ngừng áp dụng' },
  { value: 'DRAFT', label: 'Bản nháp' },
]

type YearExploreTab = 'by-major' | 'by-method' | 'applications' | 'enrollment'

function findDashboardChart(
  charts: StaffDashboard['charts'],
  allowedKeys: string[],
  paramKeys: string[],
  fallbackPattern: RegExp
) {
  const byKey = charts.find((c) => {
    const id = (c.key || c.id || '').trim().toLowerCase()
    return id !== '' && allowedKeys.includes(id)
  })
  if (byKey) return byKey

  const byParam = charts.find((c) =>
    c.points.some((p) => paramKeys.some((k) => Object.hasOwn(p.drilldown.params, k)))
  )
  if (byParam) return byParam

  return charts.find((c) => fallbackPattern.test(c.label))
}

export function YearDetailView({
  yearRow,
  onBack,
}: {
  yearRow: AdmissionsRow
  onBack: () => void
}) {
  const yearLabel = str(yearRow.year_label || yearRow.name || yearRow.admission_year_id)
  const statusMeta = getCatalogStatusMeta(yearRow.status_code ?? yearRow.status)
  const [activeTab, setActiveTab] = useState<YearExploreTab>('by-major')
  const [majorSearch, setMajorSearch] = useState('')
  const [majorSort, setMajorSort] = useState<'count_desc' | 'name_asc'>('count_desc')
  const [majorPage, setMajorPage] = useState(0)
  const majorPageSize = 10

  const yearDashboard = useQuery({
    queryKey: ['admissions-year-detail-stats', yearLabel],
    enabled: Boolean(yearLabel),
    retry: false,
    queryFn: () => API_GetStaffDashboard('admissions', { year_label: yearLabel }),
  })

  const metrics = yearDashboard.data?.metrics ?? []
  const charts = yearDashboard.data?.charts ?? []

  const findVal = (matcher: (key: string, label: string, entity: string, params: Record<string, string | number>) => boolean) => {
    const m = metrics.find((item) =>
      matcher(
        item.key.toLowerCase(),
        item.label.toLowerCase(),
        item.drilldown.entity.toLowerCase(),
        item.drilldown.params
      )
    )
    return m && m.state === 'AVAILABLE' && m.value != null ? m.value : null
  }

  const applicantsCount = findVal(
    (k, l, e) => e === 'applicants' || k.includes('applicant') || (l.includes('thí sinh') && !l.includes('nhập học'))
  )
  const applicationsCount = findVal(
    (k, l, e, p) =>
      (e === 'applications' && !Object.hasOwn(p, 'admission_status')) ||
      k === 'applications' ||
      k === 'total_applications' ||
      (l.includes('hồ sơ') && !l.includes('chưa') && !l.includes('trúng tuyển') && !l.includes('xác nhận'))
  )
  const pendingCount = findVal(
    (k, l, _, p) =>
      p.admission_status === 'APPLIED' || k.includes('pending') || l.includes('chưa có kết quả')
  )
  const acceptedCount = findVal(
    (k, l, _, p) =>
      p.admission_status === 'ACCEPTED' ||
      k.includes('accepted') ||
      (l.includes('trúng tuyển') && !l.includes('không'))
  )
  const rejectedCount = findVal(
    (k, l, _, p) =>
      p.admission_status === 'REJECTED' || k.includes('rejected') || l.includes('không trúng tuyển')
  )
  const confirmedCount = findVal(
    (k, l, e) => e === 'enrollment' || k.includes('confirm') || l.includes('xác nhận nhập học')
  )
  const explicitDecided = findVal(
    (k, l) => k.includes('decided') || k.includes('graded') || l.includes('đã có kết quả')
  )

  const decidedCount =
    explicitDecided != null
      ? explicitDecided
      : acceptedCount != null && rejectedCount != null
        ? acceptedCount + rejectedCount
        : applicationsCount != null && pendingCount != null
          ? Math.max(0, applicationsCount - pendingCount)
          : null

  const progressPct =
    decidedCount != null && applicationsCount != null && applicationsCount > 0
      ? Math.min(100, Math.round((decidedCount / applicationsCount) * 100))
      : 0

  const majorChart = findDashboardChart(
    charts,
    ['by_major', 'applications_by_major', 'admissions_by_major', 'major_distribution', 'major'],
    ['major_code', 'major_id'],
    /ngành|major/i
  )
  const methodChart = findDashboardChart(
    charts,
    ['by_method', 'applications_by_method', 'admissions_by_method', 'method_distribution', 'method'],
    ['admission_method_code', 'admission_method_id', 'method_code'],
    /phương thức|method/i
  )

  const rawMajorPoints = (majorChart?.points ?? []).map((p) => ({
    name: p.label || 'Chưa phân loại',
    count: p.value,
    majorCode: str(p.drilldown.params.major_code || p.drilldown.params.major_id),
  }))

  const filteredMajors = rawMajorPoints
    .filter((m) =>
      !majorSearch.trim() ? true : m.name.toLowerCase().includes(majorSearch.trim().toLowerCase())
    )
    .sort((a, b) =>
      majorSort === 'count_desc'
        ? b.count - a.count || a.name.localeCompare(b.name, 'vi')
        : a.name.localeCompare(b.name, 'vi')
    )

  const pagedMajors = filteredMajors.slice(
    majorPage * majorPageSize,
    majorPage * majorPageSize + majorPageSize
  )

  const rawMethodPoints = (methodChart?.points ?? []).map((p) => ({
    name: p.label || 'Khác',
    count: p.value,
    methodCode: str(
      p.drilldown.params.admission_method_code ||
        p.drilldown.params.method_code ||
        p.drilldown.params.admission_method_id
    ),
  }))
  const totalMethodApps = rawMethodPoints.reduce((sum, m) => sum + m.count, 0)

  const tabs: { id: YearExploreTab; label: string }[] = [
    { id: 'by-major', label: 'Theo ngành' },
    { id: 'by-method', label: 'Theo phương thức' },
    { id: 'applications', label: 'Hồ sơ xét tuyển' },
    { id: 'enrollment', label: 'Xác nhận nhập học' },
  ]

  return (
    <div className="space-y-4">
      {/* Compact Breadcrumb */}
      <nav aria-label="Điều hướng" className="flex items-center gap-2 text-xs text-slate-500">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#BE123C]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Danh mục tuyển sinh</span>
        </button>
        <span>/</span>
        <span className="font-semibold text-[#172033]">Năm tuyển sinh {yearLabel}</span>
      </nav>

      {/* Compact Header & Admission Year Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h1 className="text-xl font-bold text-[#172033]">Năm tuyển sinh {yearLabel}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="size-3.5" aria-hidden="true" />
              <span>
                {formatDateDDMMYYYY(yearRow.start_date)} – {formatDateDDMMYYYY(yearRow.end_date)}
              </span>
            </p>
          </div>
          {statusMeta ? (
            <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>
          ) : (
            <span className="text-xs text-slate-500">Chưa xác định</span>
          )}
        </div>

        {yearDashboard.isPending ? (
          <div className="pt-3">
            <LoadingState label="Đang tải số liệu năm tuyển sinh…" />
          </div>
        ) : yearDashboard.isError ? (
          <div className="pt-3">
            <ErrorState
              message="Không thể tải số liệu tổng hợp cho năm tuyển sinh này."
              onRetry={() => void yearDashboard.refetch()}
            />
          </div>
        ) : (
          <div className="space-y-3 pt-3">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Số thí sinh duy nhất</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <strong className="text-xl font-bold tabular-nums text-[#172033]">
                    {applicantsCount != null ? formatNumber(applicantsCount) : 'Chưa có dữ liệu'}
                  </strong>
                  {applicantsCount != null && <span className="text-xs text-slate-500">người</span>}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Tổng hồ sơ xét tuyển</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <strong className="text-xl font-bold tabular-nums text-[#172033]">
                    {applicationsCount != null
                      ? formatNumber(applicationsCount)
                      : 'Chưa có dữ liệu'}
                  </strong>
                  {applicationsCount != null && (
                    <span className="text-xs text-slate-500">hồ sơ</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Hồ sơ trúng tuyển</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <strong className="text-xl font-bold tabular-nums text-[#172033]">
                    {acceptedCount != null ? formatNumber(acceptedCount) : 'Chưa có dữ liệu'}
                  </strong>
                  {acceptedCount != null && <span className="text-xs text-slate-500">hồ sơ</span>}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Hồ sơ đã xác nhận nhập học</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <strong className="text-xl font-bold tabular-nums text-[#172033]">
                    {confirmedCount != null ? formatNumber(confirmedCount) : 'Chưa có dữ liệu'}
                  </strong>
                  {confirmedCount != null && <span className="text-xs text-slate-500">hồ sơ</span>}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">Tiến độ có kết quả xét tuyển</span>
                <span className="font-semibold tabular-nums text-[#172033]">
                  {decidedCount != null && applicationsCount != null
                    ? `${formatNumber(decidedCount)}/${formatNumber(applicationsCount)} hồ sơ`
                    : 'Chưa có dữ liệu'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#BE123C] transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Contextual Data Exploration Tabs */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap gap-6 border-b border-slate-200 px-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
                activeTab === t.id
                  ? 'border-[#BE123C] text-[#BE123C]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'by-major' && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
                <input
                  type="text"
                  value={majorSearch}
                  onChange={(e) => {
                    setMajorSearch(e.target.value)
                    setMajorPage(0)
                  }}
                  placeholder="Tìm kiếm ngành đào tạo…"
                  aria-label="Tìm kiếm ngành đào tạo"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
                />
              </div>

              <select
                aria-label="Sắp xếp theo ngành"
                className={filterControlClassName}
                value={majorSort}
                onChange={(e) => {
                  setMajorSort(e.target.value as 'count_desc' | 'name_asc')
                  setMajorPage(0)
                }}
              >
                <option value="count_desc">Tổng hồ sơ (cao đến thấp)</option>
                <option value="name_asc">Tên ngành (A–Z)</option>
              </select>
            </div>

            {yearDashboard.isPending ? (
              <LoadingState label="Đang tải thống kê theo ngành…" />
            ) : !majorChart ? (
              <p className="py-4 text-center text-sm text-slate-500">
                API chưa trả thống kê phân bổ hồ sơ theo ngành cho năm tuyển sinh này.
              </p>
            ) : filteredMajors.length === 0 ? (
              <EmptyState title="Không có ngành phù hợp" />
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Ngành xét tuyển</th>
                        <th className="px-3 py-2.5 text-right">Tổng hồ sơ</th>
                        <th className="px-3 py-2.5 text-right">Chờ kết quả</th>
                        <th className="px-3 py-2.5 text-right">Đã có kết quả</th>
                        <th className="px-3 py-2.5 text-right">Trúng tuyển</th>
                        <th className="px-3 py-2.5 text-right">Không trúng tuyển</th>
                        <th className="px-4 py-2.5 text-right">Đã xác nhận</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedMajors.map((m) => {
                        const targetHref = m.majorCode
                          ? `/staff/admissions/applications?year_label=${encodeURIComponent(yearLabel)}&major_code=${encodeURIComponent(m.majorCode)}`
                          : `/staff/admissions/applications?year_label=${encodeURIComponent(yearLabel)}&search=${encodeURIComponent(m.name)}`
                        return (
                          <tr key={`${m.majorCode}-${m.name}`} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-medium">
                              <Link
                                href={targetHref}
                                className="text-[#BE123C] hover:underline"
                              >
                                {m.name}
                              </Link>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#172033]">
                              {formatNumber(m.count)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">—</td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">—</td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">—</td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">—</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">—</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Backend hiện trả tổng hồ sơ theo ngành; chi tiết kết quả xét tuyển theo từng
                    ngành chưa được API tổng hợp.
                  </span>
                  {filteredMajors.length > majorPageSize && (
                    <div className="flex items-center gap-2">
                      <span>
                        {majorPage * majorPageSize + 1}–
                        {Math.min((majorPage + 1) * majorPageSize, filteredMajors.length)} trên{' '}
                        {formatNumber(filteredMajors.length)}
                      </span>
                      <Button
                        variant="outline"
                        disabled={majorPage === 0}
                        onClick={() => setMajorPage((p) => Math.max(0, p - 1))}
                      >
                        Trang trước
                      </Button>
                      <Button
                        variant="outline"
                        disabled={(majorPage + 1) * majorPageSize >= filteredMajors.length}
                        onClick={() => setMajorPage((p) => p + 1)}
                      >
                        Trang sau
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'by-method' && (
          <div className="space-y-3 p-4">
            {yearDashboard.isPending ? (
              <LoadingState label="Đang tải thống kê theo phương thức…" />
            ) : !methodChart ? (
              <p className="py-4 text-center text-sm text-slate-500">
                API chưa trả thống kê theo phương thức xét tuyển cho năm tuyển sinh này.
              </p>
            ) : rawMethodPoints.length === 0 ? (
              <EmptyState title="Chưa có số liệu theo phương thức xét tuyển" />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Phương thức xét tuyển</th>
                      <th className="px-3 py-2.5 text-right">Tổng hồ sơ</th>
                      <th className="px-3 py-2.5 text-right">Tỷ trọng hồ sơ</th>
                      <th className="px-4 py-2.5 text-right">Kết quả xét tuyển</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rawMethodPoints.map((m) => {
                      const share =
                        totalMethodApps > 0
                          ? `${((m.count / totalMethodApps) * 100).toFixed(1)}%`
                          : '—'
                      const targetHref = m.methodCode
                        ? `/staff/admissions/applications?year_label=${encodeURIComponent(yearLabel)}&method_code=${encodeURIComponent(m.methodCode)}`
                        : `/staff/admissions/applications?year_label=${encodeURIComponent(yearLabel)}&search=${encodeURIComponent(m.name)}`
                      return (
                        <tr key={`${m.methodCode}-${m.name}`} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-medium">
                            <Link href={targetHref} className="text-[#BE123C] hover:underline">
                              {m.name}
                            </Link>
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#172033]">
                            {formatNumber(m.count)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                            {share}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">—</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'applications' && (
          <SelectionWorkspace lockedYearLabel={yearLabel} embedded />
        )}

        {activeTab === 'enrollment' && (
          <EnrollmentWorkspace lockedYearLabel={yearLabel} embedded />
        )}
      </div>
    </div>
  )
}

function CatalogWorkspace() {
  const searchParams = useSearchParams()
  const initialTab: CatalogTab = searchParams.get('tab') === 'methods' ? 'methods' : 'years'
  const [tab, setTab] = useState<CatalogTab>(initialTab)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [activeYear, setActiveYear] = useState<AdmissionsRow | null>(null)
  const limit = 20

  const yearsQuery = useQuery({
    queryKey: ['admissions-catalog-years', search, offset],
    enabled: tab === 'years' && !activeYear,
    queryFn: async () =>
      (
        await http.get<AdmissionsPage>('/staff/business/admissions/years', {
          params: {
            limit,
            offset,
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        })
      ).data,
  })

  const methodsQuery = useQuery({
    queryKey: ['admissions-catalog-methods', search, offset],
    enabled: tab === 'methods' && !activeYear,
    queryFn: async () =>
      (
        await http.get<AdmissionsPage>('/staff/business/admissions/methods', {
          params: {
            limit,
            offset,
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        })
      ).data,
  })

  const methodAppCounts = useQuery({
    queryKey: ['admissions-catalog-method-counts'],
    enabled: tab === 'methods' && !activeYear,
    retry: false,
    queryFn: async () => {
      const res = (
        await http.get<AdmissionsPage>('/staff/business/admissions/applications', {
          params: { limit: 100 },
        })
      )?.data
      if (!res || res.total <= 0 || res.total > 100 || res.items.length !== res.total) {
        return null
      }
      const counts = new Map<string, number>()
      for (const row of res.items) {
        const key =
          str(row.admission_method_code) ||
          str(row.method_code) ||
          str(row.admission_method_id) ||
          str(row.method_name)
        if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
      }
      return counts
    },
  })

  if (activeYear) {
    return <YearDetailView yearRow={activeYear} onBack={() => setActiveYear(null)} />
  }

  const rawYears = yearsQuery.data?.items ?? []
  const filteredYears = statusFilter
    ? rawYears.filter(
        (y) => str(y.status_code ?? y.status).trim().toUpperCase() === statusFilter
      )
    : rawYears

  const rawMethods = methodsQuery.data?.items ?? []
  const filteredMethods = statusFilter
    ? rawMethods.filter(
        (m) => str(m.status_code ?? m.status).trim().toUpperCase() === statusFilter
      )
    : rawMethods

  const showMethodStatus = rawMethods.some((m) => Boolean(str(m.status_code ?? m.status)))
  const showMethodCount =
    rawMethods.some((m) => num(m.applications_count) != null) || methodAppCounts.data != null

  const activeQuery = tab === 'years' ? yearsQuery : methodsQuery
  const totalCount =
    tab === 'years'
      ? statusFilter
        ? filteredYears.length
        : yearsQuery.data?.total ?? 0
      : statusFilter
        ? filteredMethods.length
        : methodsQuery.data?.total ?? 0

  const uploadHref = `/staff/upload?domain=admissions&import_type=${
    tab === 'years' ? 'admission_years' : 'admission_methods'
  }`

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Layers />}
        title="Danh mục tuyển sinh"
        subtitle="Tra cứu thông tin nền tảng phục vụ công tác tuyển sinh."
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
        {/* Unified Tabs */}
        <div className="flex gap-6 border-b border-slate-200 px-4">
          <button
            type="button"
            onClick={() => {
              setTab('years')
              setSearch('')
              setStatusFilter('')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'years'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Năm tuyển sinh
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('methods')
              setSearch('')
              setStatusFilter('')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'methods'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Phương thức xét tuyển
          </button>
        </div>

        <div className="space-y-4 p-4">
          {/* Search & Status Dropdown */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setOffset(0)
                }}
                placeholder={
                  tab === 'years' ? 'Tìm năm tuyển sinh…' : 'Tìm mã hoặc tên phương thức…'
                }
                aria-label="Tìm kiếm"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
              />
            </div>

            {(tab === 'years' || showMethodStatus) && (
              <select
                aria-label="Trạng thái"
                className={filterControlClassName}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setOffset(0)
                }}
              >
                {STATUS_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value || 'all'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Table */}
          {activeQuery.isPending ? (
            <LoadingState label="Đang tải danh mục…" />
          ) : activeQuery.isError ? (
            <ErrorState
              message="Không thể tải danh mục tuyển sinh."
              onRetry={() => void activeQuery.refetch()}
            />
          ) : tab === 'years' ? (
            filteredYears.length === 0 ? (
              <EmptyState title="Chưa có năm tuyển sinh phù hợp" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-2.5 pr-4">Năm tuyển sinh</th>
                      <th className="px-3 py-2.5">Bắt đầu</th>
                      <th className="px-3 py-2.5">Kết thúc</th>
                      <th className="py-2.5 pl-3 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredYears.map((row, idx) => {
                      const label = str(row.year_label || row.name || `Năm ${idx + 1}`)
                      const key = str(row.admission_year_id || label || idx)
                      const statusMeta = getCatalogStatusMeta(row.status_code ?? row.status)
                      return (
                        <tr key={key} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-4">
                            <button
                              type="button"
                              onClick={() => setActiveYear(row)}
                              className="font-semibold text-[#BE123C] hover:underline"
                            >
                              {label}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-slate-700">
                            {formatDateDDMMYYYY(row.start_date)}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-slate-700">
                            {formatDateDDMMYYYY(row.end_date)}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            {statusMeta ? (
                              <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredMethods.length === 0 ? (
            <EmptyState title="Chưa có phương thức xét tuyển phù hợp" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-4">Mã phương thức</th>
                    <th className="px-3 py-2.5">Tên phương thức</th>
                    <th className="px-3 py-2.5">Mô tả</th>
                    {showMethodStatus && <th className="px-3 py-2.5">Trạng thái</th>}
                    {showMethodCount && <th className="py-2.5 pl-3 text-right">Số hồ sơ</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMethods.map((row, idx) => {
                    const code = str(row.method_code)
                    const name = str(row.method_name || row.name)
                    const key = str(row.admission_method_id || code || idx)
                    const statusMeta = getCatalogStatusMeta(row.status_code ?? row.status)
                    const count =
                      num(row.applications_count) ??
                      methodAppCounts.data?.get(code) ??
                      methodAppCounts.data?.get(str(row.admission_method_id)) ??
                      methodAppCounts.data?.get(name) ??
                      null
                    return (
                      <tr key={key} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#172033]">
                          {code || '—'}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[#172033]">{name || '—'}</td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {str(row.description) || '—'}
                        </td>
                        {showMethodStatus && (
                          <td className="px-3 py-2.5">
                            {statusMeta ? (
                              <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>
                            ) : (
                              '—'
                            )}
                          </td>
                        )}
                        {showMethodCount && (
                          <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-[#172033]">
                            {count != null ? formatNumber(count) : '—'}
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer summary & pagination */}
          {totalCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                {formatNumber(totalCount)}{' '}
                {tab === 'years' ? 'năm tuyển sinh' : 'phương thức xét tuyển'}
              </span>
              <div className="flex items-center gap-3">
                <span>
                  {offset + 1}–{Math.min(offset + limit, totalCount)} trên {formatNumber(totalCount)}
                </span>
                {totalCount > limit && (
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
                      disabled={offset + limit >= totalCount}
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

export function AdmissionsCatalogView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <CatalogWorkspace />}</StaffContextGate>
    </div>
  )
}
