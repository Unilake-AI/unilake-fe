'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Search, Upload, UserCircle, Users } from 'lucide-react'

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
import { cn } from '@/lib/utils'

import {
  formatDateDDMMYYYY,
  formatGender,
  formatQualificationType,
  getAssignmentStatusMeta,
  getHrStatusMeta,
  str,
} from './hr-helpers'
import { StaffContextGate } from './staff-context-gate'

import type { HrPage, HrRow } from './hr-helpers'

type DirectoryTab = 'employees' | 'lecturers'
type DetailTab = 'general' | 'history' | 'qualifications' | 'assignments' | 'teaching'

const EMPLOYEE_STATUS_OPTIONS = [
  { value: '', label: 'Trạng thái công tác' },
  { value: 'ACTIVE', label: 'Đang công tác' },
  { value: 'ON_LEAVE', label: 'Nghỉ phép' },
  { value: 'INACTIVE', label: 'Ngừng công tác' },
  { value: 'RESIGNED', label: 'Đã thôi việc' },
  { value: 'RETIRED', label: 'Đã nghỉ hưu' },
]

function PersonnelDetailView({
  employeeId,
  initialRow,
  onBack,
}: {
  employeeId: string
  initialRow?: HrRow | null
  onBack: () => void
}) {
  const [tab, setTab] = useState<DetailTab>('general')

  const detailQuery = useQuery({
    queryKey: ['hr-employee-detail', employeeId],
    enabled: Boolean(employeeId),
    retry: false,
    queryFn: async () =>
      (
        await http.get<{ item: HrRow; relations?: string[] }>(
          `/staff/business/hr/employees/${encodeURIComponent(employeeId)}`
        )
      ).data,
  })

  const row = detailQuery.data?.item ?? initialRow ?? {}
  const relations = detailQuery.data?.relations ?? []
  const hasLecturerRelation =
    relations.includes('lecturers') ||
    relations.includes('teaching') ||
    Boolean(str(row.lecturer_code || row.academic_rank || row.is_lecturer))
  const hasHistoryRelation = relations.includes('employment-history') || relations.includes('history')
  const hasQualificationsRelation =
    relations.includes('employee-qualifications') || relations.includes('qualifications')
  const hasAssignmentsRelation = relations.includes('assignments')

  const qualRelationEndpoint = relations.includes('employee-qualifications')
    ? 'employee-qualifications'
    : 'qualifications'

  const qualificationsQuery = useQuery({
    queryKey: ['hr-employee-qualifications', employeeId, qualRelationEndpoint],
    enabled: tab === 'qualifications' && Boolean(employeeId) && hasQualificationsRelation,
    retry: false,
    queryFn: async () =>
      (
        await http.get<HrPage>(
          `/staff/business/hr/employees/${encodeURIComponent(employeeId)}/relations/${qualRelationEndpoint}`,
          { params: { limit: 50 } }
        )
      ).data.items,
  })

  const assignmentsQuery = useQuery({
    queryKey: ['hr-employee-assignments', employeeId],
    enabled: tab === 'assignments' && Boolean(employeeId) && hasAssignmentsRelation,
    retry: false,
    queryFn: async () =>
      (
        await http.get<HrPage>(
          `/staff/business/hr/employees/${encodeURIComponent(employeeId)}/relations/assignments`,
          { params: { limit: 50 } }
        )
      ).data.items,
  })

  const historyQuery = useQuery({
    queryKey: ['hr-employee-history', employeeId],
    enabled: tab === 'history' && Boolean(employeeId) && hasHistoryRelation,
    retry: false,
    queryFn: async () => {
      const rel = relations.includes('employment-history') ? 'employment-history' : 'history'
      return (
        await http.get<HrPage>(
          `/staff/business/hr/employees/${encodeURIComponent(employeeId)}/relations/${rel}`,
          { params: { limit: 50 } }
        )
      ).data.items
    },
  })

  const teachingQuery = useQuery({
    queryKey: ['hr-employee-teaching', employeeId],
    enabled: tab === 'teaching' && Boolean(employeeId) && relations.includes('teaching'),
    retry: false,
    queryFn: async () =>
      (
        await http.get<HrPage>(
          `/staff/business/hr/employees/${encodeURIComponent(employeeId)}/relations/teaching`,
          { params: { limit: 50 } }
        )
      ).data.items,
  })

  const fullName = str(row.full_name || row.employee_name || row.name) || 'Hồ sơ nhân sự'
  const employeeCode = str(row.employee_code || row.staff_code || employeeId)
  const departmentName = str(row.department_name || row.unit_name || row.faculty_name)
  const positionName = str(row.position_name || row.job_title)
  const hireDate = formatDateDDMMYYYY(row.hire_date || row.start_date || row.joined_at)
  const statusMeta = getHrStatusMeta(row.employee_status ?? row.status)

  const detailTabs: { id: DetailTab; label: string; visible: boolean }[] = [
    { id: 'general', label: 'Thông tin chung', visible: true },
    { id: 'history', label: 'Quá trình công tác', visible: hasHistoryRelation },
    { id: 'qualifications', label: 'Trình độ chuyên môn', visible: hasQualificationsRelation },
    { id: 'assignments', label: 'Phân công nhân sự', visible: hasAssignmentsRelation },
    { id: 'teaching', label: 'Hoạt động giảng dạy', visible: hasLecturerRelation && relations.includes('teaching') },
  ]

  return (
    <div className="space-y-4">
      <nav aria-label="Điều hướng" className="flex items-center gap-2 text-xs text-slate-500">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#BE123C]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Hồ sơ nhân sự</span>
        </button>
        <span>/</span>
        <span className="font-semibold text-[#172033]">Chi tiết</span>
      </nav>

      {detailQuery.isPending && !initialRow ? (
        <LoadingState label="Đang tải hồ sơ nhân sự…" />
      ) : detailQuery.isError && !initialRow ? (
        <ErrorState
          message={getApiErrorMessage(detailQuery.error, 'Không thể tải chi tiết nhân sự.')}
          onRetry={() => void detailQuery.refetch()}
        />
      ) : (
        <>
          {/* Compact Unified Header */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="grid size-11 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-[#BE123C]">
                  <UserCircle className="size-6" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-[#172033]">{fullName}</h1>
                  <p className="font-mono text-xs text-slate-500">{employeeCode}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {hasLecturerRelation ? 'Hồ sơ nhân sự · Giảng viên' : 'Hồ sơ nhân sự'}
                  </p>
                </div>
              </div>
              {statusMeta && <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>}
            </div>

            <div className="grid gap-4 pt-3 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Đơn vị công tác</p>
                <p className="mt-1 text-sm font-semibold text-[#172033]">
                  {departmentName || 'Chưa xác minh'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Chức vụ</p>
                <p className="mt-1 text-sm font-semibold text-[#172033]">
                  {positionName || 'Chưa xác minh'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Ngày vào làm</p>
                <p className="mt-1 text-sm font-semibold text-[#172033]">
                  {hireDate !== '—' ? hireDate : 'Chưa cập nhật'}
                </p>
              </div>
            </div>
          </div>

          {/* Business Tabs */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap gap-6 border-b border-slate-200 px-4">
              {detailTabs
                .filter((t) => t.visible)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={cn(
                      '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
                      tab === t.id
                        ? 'border-[#BE123C] text-[#BE123C]'
                        : 'border-transparent text-slate-500 hover:text-slate-700'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
            </div>

            {tab === 'general' && (
              <div className="grid gap-4 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">Mã nhân viên</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#172033]">
                    {employeeCode}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Họ và tên</p>
                  <p className="mt-1 text-sm font-semibold text-[#172033]">{fullName}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Ngày sinh</p>
                  <p className="mt-1 text-sm text-[#172033]">
                    {str(row.date_of_birth || row.dob)
                      ? formatDateDDMMYYYY(row.date_of_birth || row.dob)
                      : 'Chưa xác minh'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Giới tính</p>
                  <p className="mt-1 text-sm text-[#172033]">{formatGender(row.gender)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Email công việc</p>
                  <p className="mt-1 text-sm text-[#172033]">
                    {str(row.work_email || row.email) || 'Chưa xác minh'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Ngày vào làm</p>
                  <p className="mt-1 text-sm text-[#172033]">
                    {hireDate !== '—' ? hireDate : 'Chưa cập nhật'}
                  </p>
                </div>
                {hasLecturerRelation && (
                  <>
                    <div>
                      <p className="text-xs font-medium text-slate-500">Học hàm</p>
                      <p className="mt-1 text-sm text-[#172033]">
                        {str(row.academic_rank || row.academic_title) || 'Chưa cập nhật'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">Chuyên ngành</p>
                      <p className="mt-1 text-sm text-[#172033]">
                        {str(row.specialization || row.major_name) || 'Chưa cập nhật'}
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}

            {tab === 'qualifications' && (
              <div className="p-4">
                {qualificationsQuery.isPending ? (
                  <LoadingState label="Đang tải trình độ chuyên môn…" />
                ) : qualificationsQuery.isError ? (
                  <ErrorState
                    message="Không thể tải trình độ chuyên môn."
                    onRetry={() => void qualificationsQuery.refetch()}
                  />
                ) : !(qualificationsQuery.data ?? []).length ? (
                  <EmptyState title="Chưa có dữ liệu trình độ chuyên môn" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="py-2 pr-4">Tên trình độ</th>
                          <th className="px-3 py-2">Loại trình độ</th>
                          <th className="px-3 py-2">Chuyên ngành</th>
                          <th className="py-2 pl-3 text-right">Năm tốt nghiệp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(qualificationsQuery.data ?? []).map((q, idx) => (
                          <tr key={str(q.qualification_id) || idx}>
                            <td className="py-2.5 pr-4 font-medium text-[#172033]">
                              {str(q.qualification_name || q.name) || '—'}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">
                              {formatQualificationType(q.qualification_type)}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">
                              {str(q.specialization || q.major_name) || '—'}
                            </td>
                            <td className="py-2.5 pl-3 text-right tabular-nums text-slate-600">
                              {str(q.graduation_year || q.year) || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === 'assignments' && (
              <div className="p-4">
                {assignmentsQuery.isPending ? (
                  <LoadingState label="Đang tải lịch sử phân công…" />
                ) : assignmentsQuery.isError ? (
                  <ErrorState
                    message="Không thể tải phân công nhân sự."
                    onRetry={() => void assignmentsQuery.refetch()}
                  />
                ) : !(assignmentsQuery.data ?? []).length ? (
                  <EmptyState title="Chưa có dữ liệu phân công nhân sự" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="py-2 pr-4">Đơn vị công tác</th>
                          <th className="px-3 py-2">Chức vụ / Nhiệm vụ</th>
                          <th className="px-3 py-2">Ngày bắt đầu</th>
                          <th className="px-3 py-2">Ngày kết thúc</th>
                          <th className="py-2 pl-3 text-right">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(assignmentsQuery.data ?? []).map((a, idx) => {
                          const meta = getAssignmentStatusMeta(a.assignment_status ?? a.status)
                          return (
                            <tr key={str(a.assignment_id) || idx}>
                              <td className="py-2.5 pr-4 font-medium text-[#172033]">
                                {str(a.department_name || a.unit_name) || '—'}
                              </td>
                              <td className="px-3 py-2.5 text-slate-700">
                                {str(a.position_name || a.role_name) || '—'}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                                {formatDateDDMMYYYY(a.start_date)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                                {formatDateDDMMYYYY(a.end_date)}
                              </td>
                              <td className="py-2.5 pl-3 text-right">
                                {meta ? <Tag tone={meta.tone}>{meta.label}</Tag> : '—'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === 'history' && (
              <div className="p-4">
                {historyQuery.isPending ? (
                  <LoadingState label="Đang tải quá trình công tác…" />
                ) : historyQuery.isError ? (
                  <ErrorState
                    message="Không thể tải quá trình công tác."
                    onRetry={() => void historyQuery.refetch()}
                  />
                ) : !(historyQuery.data ?? []).length ? (
                  <EmptyState title="Chưa có dữ liệu quá trình công tác" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="py-2 pr-4">Đơn vị / Chức vụ</th>
                          <th className="px-3 py-2">Từ ngày</th>
                          <th className="py-2 pl-3 text-right">Đến ngày</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(historyQuery.data ?? []).map((h, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 pr-4 font-medium text-[#172033]">
                              {str(h.position_name || h.department_name || h.title) || '—'}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">
                              {formatDateDDMMYYYY(h.start_date)}
                            </td>
                            <td className="py-2.5 pl-3 text-right text-slate-600">
                              {formatDateDDMMYYYY(h.end_date)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === 'teaching' && (
              <div className="p-4">
                {teachingQuery.isPending ? (
                  <LoadingState label="Đang tải hoạt động giảng dạy…" />
                ) : teachingQuery.isError ? (
                  <ErrorState
                    message="Không thể tải hoạt động giảng dạy."
                    onRetry={() => void teachingQuery.refetch()}
                  />
                ) : !(teachingQuery.data ?? []).length ? (
                  <EmptyState title="Chưa có phân công giảng dạy" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="py-2 pr-4">Lớp học phần</th>
                          <th className="px-3 py-2">Học phần</th>
                          <th className="py-2 pl-3 text-right">Học kỳ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(teachingQuery.data ?? []).map((t, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#172033]">
                              {str(t.class_code) || '—'}
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">
                              {str(t.course_name || t.course_code) || '—'}
                            </td>
                            <td className="py-2.5 pl-3 text-right text-slate-600">
                              {str(t.semester_name || t.semester_code) || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function EmployeesWorkspace() {
  const searchParams = useSearchParams()
  const initialTab: DirectoryTab = searchParams.get('tab') === 'lecturers' ? 'lecturers' : 'employees'
  const initialEmployeeId = searchParams.get('employee_id') ?? ''

  const [tab, setTab] = useState<DirectoryTab>(initialTab)
  const [search, setSearch] = useState(searchParams.get('search') ?? '')
  const [departmentCode, setDepartmentCode] = useState(searchParams.get('department_code') ?? '')
  const [positionCode, setPositionCode] = useState(searchParams.get('position_code') ?? '')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('employee_status') ?? '')
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState(initialEmployeeId)
  const [selectedRow, setSelectedRow] = useState<HrRow | null>(null)
  const limit = 25

  const hrDashboard = useQuery({
    queryKey: ['hr-directory-dashboard-meta'],
    retry: false,
    staleTime: 60_000,
    queryFn: () => API_GetStaffDashboard('hr', {}),
  })

  const positionsQuery = useQuery({
    queryKey: ['hr-filter-positions'],
    retry: false,
    staleTime: 60_000,
    queryFn: async () =>
      (await http.get<HrPage>('/staff/business/hr/positions', { params: { limit: 100 } })).data
        .items,
  })

  const departmentOptions =
    hrDashboard.data?.filters.find((f) => f.key === 'department_code')?.options ?? []
  const positionFilterOptions =
    hrDashboard.data?.filters.find((f) => f.key === 'position_code')?.options ??
    (positionsQuery.data ?? []).map((p) => ({
      value: str(p.position_code),
      label: str(p.position_name || p.position_code),
    }))

  const endpoint =
    tab === 'lecturers' ? '/staff/business/hr/lecturers' : '/staff/business/hr/employees'

  const listQuery = useQuery({
    queryKey: [
      'hr-directory-list',
      tab,
      search,
      departmentCode,
      positionCode,
      statusFilter,
      offset,
    ],
    enabled: !selectedId,
    queryFn: async () =>
      (
        await http.get<HrPage>(endpoint, {
          params: {
            limit,
            offset,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(departmentCode ? { department_code: departmentCode } : {}),
            ...(tab === 'employees' && positionCode ? { position_code: positionCode } : {}),
            ...(statusFilter ? { employee_status: statusFilter } : {}),
          },
        })
      ).data,
  })

  if (selectedId) {
    return (
      <PersonnelDetailView
        employeeId={selectedId}
        initialRow={selectedRow}
        onBack={() => {
          setSelectedId('')
          setSelectedRow(null)
        }}
      />
    )
  }

  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0
  const hasFilters = Boolean(search || departmentCode || positionCode || statusFilter)
  const uploadHref = `/staff/upload?domain=hr&import_type=${
    tab === 'lecturers' ? 'hr_lecturers' : 'hr_employees'
  }`

  function openPersonnel(row: HrRow) {
    const id = str(row.employee_id || row.employee_code || row.lecturer_id)
    if (!id) return
    setSelectedRow(row)
    setSelectedId(id)
  }

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users />}
        title="Hồ sơ nhân sự"
        subtitle="Tra cứu thông tin và quá trình công tác."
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
              setTab('employees')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'employees'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Nhân viên
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('lecturers')
              setOffset(0)
            }}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'lecturers'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Giảng viên
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setOffset(0)
              }}
              placeholder="Tìm theo mã nhân sự, họ và tên…"
              aria-label="Tìm theo mã nhân sự, họ và tên"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Đơn vị"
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

            {tab === 'employees' && (
              <select
                aria-label="Chức vụ"
                className={filterControlClassName}
                value={positionCode}
                onChange={(e) => {
                  setPositionCode(e.target.value)
                  setOffset(0)
                }}
              >
                <option value="">Tất cả chức vụ</option>
                {positionFilterOptions
                  .filter((opt) => opt.value)
                  .map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label || opt.value}
                    </option>
                  ))}
              </select>
            )}

            <select
              aria-label="Trạng thái công tác"
              className={filterControlClassName}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setOffset(0)
              }}
            >
              {EMPLOYEE_STATUS_OPTIONS.map((opt) => (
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
                  setPositionCode('')
                  setStatusFilter('')
                  setOffset(0)
                }}
              >
                Xóa bộ lọc
              </Button>
            )}
          </div>

          {listQuery.isPending ? (
            <LoadingState label="Đang tải danh sách nhân sự…" />
          ) : listQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(listQuery.error, 'Không thể tải danh sách nhân sự.')}
              onRetry={() => void listQuery.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState title="Không có hồ sơ nhân sự phù hợp" />
          ) : tab === 'employees' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-4">Mã nhân viên / Họ tên</th>
                    <th className="px-3 py-2.5">Đơn vị công tác</th>
                    <th className="px-3 py-2.5">Chức vụ</th>
                    <th className="px-3 py-2.5">Ngày vào làm</th>
                    <th className="py-2.5 pl-3 text-right">Trạng thái công tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row, idx) => {
                    const code = str(row.employee_code || row.staff_code || row.employee_id)
                    const name = str(row.full_name || row.employee_name || row.name) || '—'
                    const statusMeta = getHrStatusMeta(row.employee_status ?? row.status)
                    return (
                      <tr key={code || idx} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4">
                          <button
                            type="button"
                            onClick={() => openPersonnel(row)}
                            className="text-left"
                          >
                            <p className="font-semibold text-[#BE123C] hover:underline">{name}</p>
                            <p className="font-mono text-xs text-slate-500">{code}</p>
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {str(row.department_name || row.unit_name) || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {str(row.position_name || row.job_title) || '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                          {formatDateDDMMYYYY(row.hire_date || row.start_date)}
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
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-4">Mã giảng viên / Họ tên</th>
                    <th className="px-3 py-2.5">Khoa quản lý</th>
                    <th className="px-3 py-2.5">Trình độ chuyên môn</th>
                    <th className="px-3 py-2.5">Học hàm</th>
                    <th className="px-3 py-2.5">Chuyên ngành</th>
                    <th className="py-2.5 pl-3 text-right">Trạng thái công tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row, idx) => {
                    const code = str(row.lecturer_code || row.employee_code || row.employee_id)
                    const name = str(row.full_name || row.lecturer_name || row.name) || '—'
                    const statusMeta = getHrStatusMeta(row.employee_status ?? row.status)
                    return (
                      <tr key={code || idx} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4">
                          <button
                            type="button"
                            onClick={() => openPersonnel(row)}
                            className="text-left"
                          >
                            <p className="font-semibold text-[#BE123C] hover:underline">{name}</p>
                            <p className="font-mono text-xs text-slate-500">{code}</p>
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {str(row.faculty_name || row.department_name) || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {str(row.qualification_name || row.degree_name) || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {str(row.academic_rank || row.academic_title) || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {str(row.specialization || row.major_name) || '—'}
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
              <span>
                {formatNumber(total)} {tab === 'lecturers' ? 'hồ sơ giảng viên' : 'nhân sự'}
              </span>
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

export function HrEmployeesView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{() => <EmployeesWorkspace />}</StaffContextGate>
    </div>
  )
}
