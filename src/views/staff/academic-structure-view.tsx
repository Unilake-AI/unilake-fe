'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Layers,
  Search,
  Users,
} from 'lucide-react'

import { academicPage, allAcademicRows } from '@/api/staff/academic-teaching'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { StaffContextGate } from './staff-context-gate'

type RecordRow = Record<string, string | number | boolean | null>

type Selection =
  | { type: 'faculty'; code: string; name: string; row: RecordRow }
  | { type: 'major'; code: string; name: string; row: RecordRow }
  | { type: 'intake'; majorCode: string; majorName: string; intake: string }
  | { type: 'cohort'; code: string; name: string; row: RecordRow }
  | null

function str(val: unknown) {
  return typeof val === 'string' || typeof val === 'number' ? String(val) : ''
}

function getIntakeLabel(cohort: RecordRow): string {
  const val =
    cohort.year_label ??
    cohort.intake_year ??
    cohort.admission_year ??
    cohort.cohort_year ??
    cohort.academic_year
  return val != null && String(val).trim() !== '' ? `Khóa ${String(val)}` : 'Chưa xác định khóa'
}

export function AcademicStructureView() {
  return <StaffContextGate>{() => <StructureWorkspace />}</StaffContextGate>
}

function StructureWorkspace() {
  const [treeSearch, setTreeSearch] = useState('')
  const [expandedFaculties, setExpandedFaculties] = useState<Record<string, boolean>>({})
  const [expandedMajors, setExpandedMajors] = useState<Record<string, boolean>>({})
  const [expandedIntakes, setExpandedIntakes] = useState<Record<string, boolean>>({})
  const [selection, setSelection] = useState<Selection>(null)
  const [studentSearch, setStudentSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 20

  const faculties = useQuery({
    queryKey: ['academic-structure-faculties'],
    queryFn: async ({ signal }) => allAcademicRows<RecordRow>('faculties', {}, signal),
  })

  const majors = useQuery({
    queryKey: ['academic-structure-majors'],
    queryFn: async ({ signal }) => allAcademicRows<RecordRow>('majors', {}, signal),
  })

  const cohorts = useQuery({
    queryKey: ['academic-structure-cohorts'],
    queryFn: async ({ signal }) => allAcademicRows<RecordRow>('cohorts', {}, signal),
  })

  const cohortId = selection?.type === 'cohort' ? str(selection.row.cohort_class_id) : ''
  const students = useQuery({
    queryKey: ['academic-structure-students', cohortId, studentSearch, offset],
    queryFn: ({ signal }) =>
      academicPage<RecordRow>(
        `cohorts/${encodeURIComponent(cohortId)}/relations/students`,
        {
          limit,
          offset,
          search: studentSearch.trim() || undefined,
        },
        signal
      ),
    enabled: Boolean(cohortId),
  })

  const facultyList = faculties.data ?? []
  const majorList = majors.data ?? []
  const cohortList = cohorts.data ?? []

  const q = treeSearch.trim().toLowerCase()
  const filteredFaculties = q
    ? facultyList.filter((f) => {
        const fCode = str(f.faculty_code || f.faculty_id)
        const fMatch = `${fCode} ${str(f.faculty_name)} ${str(f.name)}`.toLowerCase().includes(q)
        const fMajors = majorList.filter(
          (m) => str(m.faculty_code) === fCode || str(m.faculty_id) === str(f.faculty_id)
        )
        const mMatch = fMajors.some((m) => {
          const mCode = str(m.major_code || m.major_id)
          if (`${mCode} ${str(m.major_name)} ${str(m.name)}`.toLowerCase().includes(q)) return true
          return cohortList
            .filter((c) => str(c.major_code) === mCode || str(c.major_id) === str(m.major_id))
            .some((c) =>
              `${str(c.cohort_code)} ${str(c.cohort_name)} ${getIntakeLabel(c)}`
                .toLowerCase()
                .includes(q)
            )
        })
        return fMatch || mMatch
      })
    : facultyList

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sinh viên & Cơ cấu đào tạo"
        breadcrumb={['Nghiệp vụ đào tạo', 'Sinh viên']}
        description="Khai thác dữ liệu theo phân cấp Khoa → Ngành → Khóa tuyển sinh → Lớp sinh hoạt → Sinh viên."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left panel: Organization Tree */}
        <div className="lg:col-span-4">
          <Card title="Cây tổ chức đào tạo">
            <div className="space-y-3 p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
                <input
                  type="text"
                  value={treeSearch}
                  onChange={(e) => setTreeSearch(e.target.value)}
                  placeholder="Tìm khoa, ngành, khóa, lớp…"
                  aria-label="Tìm trong cây tổ chức"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
                />
              </div>

              {faculties.isPending || majors.isPending || cohorts.isPending ? (
                <LoadingState label="Đang tải cơ cấu đào tạo…" />
              ) : faculties.isError || majors.isError || cohorts.isError ? (
                <ErrorState
                  message="Không thể tải danh sách khoa."
                  onRetry={() =>
                    void Promise.all([faculties.refetch(), majors.refetch(), cohorts.refetch()])
                  }
                />
              ) : filteredFaculties.length === 0 ? (
                <EmptyState title="Không tìm thấy đơn vị phù hợp" />
              ) : (
                <ul className="max-h-[620px] space-y-1 overflow-y-auto pr-1 text-sm">
                  {filteredFaculties.map((f) => {
                    const fCode = str(f.faculty_code || f.faculty_id)
                    const fName = str(f.faculty_name || f.name || fCode)
                    const isFOpen = Boolean(expandedFaculties[fCode])
                    const fMajors = majorList.filter(
                      (m) =>
                        str(m.faculty_code) === fCode || str(m.faculty_id) === str(f.faculty_id)
                    )

                    return (
                      <li key={fCode}>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFaculties((prev) => ({ ...prev, [fCode]: !prev[fCode] }))
                            }
                            aria-label={`Mở rộng ${fName}`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            {isFOpen ? (
                              <ChevronDown className="size-3.5" />
                            ) : (
                              <ChevronRight className="size-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelection({ type: 'faculty', code: fCode, name: fName, row: f })
                              setOffset(0)
                            }}
                            className={cn(
                              'flex flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left font-medium transition-colors',
                              selection?.type === 'faculty' && selection.code === fCode
                                ? 'bg-[#FFF1F2] text-[#BE123C]'
                                : 'text-[#172033] hover:bg-slate-100'
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <Layers className="size-3.5 shrink-0 text-slate-500" />
                              <span className="truncate">{fName}</span>
                            </span>
                            <span className="shrink-0 text-[11px] text-slate-400">
                              {fMajors.length}
                            </span>
                          </button>
                        </div>

                        {isFOpen && fMajors.length > 0 && (
                          <ul className="ml-5 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
                            {fMajors.map((m) => {
                              const mCode = str(m.major_code || m.major_id)
                              const mName = str(m.major_name || m.name || mCode)
                              const isMOpen = Boolean(expandedMajors[mCode])
                              const mCohorts = cohortList.filter(
                                (c) =>
                                  str(c.major_code) === mCode || str(c.major_id) === str(m.major_id)
                              )

                              // Nhóm lớp sinh hoạt theo Khóa tuyển sinh thực tế
                              const intakeMap = new Map<string, RecordRow[]>()
                              for (const c of mCohorts) {
                                const intake = getIntakeLabel(c)
                                const arr = intakeMap.get(intake) ?? []
                                arr.push(c)
                                intakeMap.set(intake, arr)
                              }

                              return (
                                <li key={mCode}>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedMajors((prev) => ({
                                          ...prev,
                                          [mCode]: !prev[mCode],
                                        }))
                                      }
                                      aria-label={`Mở rộng ${mName}`}
                                      className="rounded p-1 text-slate-400 hover:bg-slate-100"
                                    >
                                      {isMOpen ? (
                                        <ChevronDown className="size-3" />
                                      ) : (
                                        <ChevronRight className="size-3" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelection({
                                          type: 'major',
                                          code: mCode,
                                          name: mName,
                                          row: m,
                                        })
                                        setOffset(0)
                                      }}
                                      className={cn(
                                        'flex flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-[13px] transition-colors',
                                        selection?.type === 'major' && selection.code === mCode
                                          ? 'bg-[#FFF1F2] font-semibold text-[#BE123C]'
                                          : 'text-slate-700 hover:bg-slate-100'
                                      )}
                                    >
                                      <span className="flex min-w-0 items-center gap-2">
                                        <GraduationCap className="size-3.5 shrink-0 text-slate-400" />
                                        <span className="truncate">{mName}</span>
                                      </span>
                                      <span className="shrink-0 text-[11px] text-slate-400">
                                        {mCohorts.length}
                                      </span>
                                    </button>
                                  </div>

                                  {isMOpen && intakeMap.size > 0 && (
                                    <ul className="ml-5 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
                                      {Array.from(intakeMap.entries()).map(([intake, classes]) => {
                                        const intakeKey = `${mCode}::${intake}`
                                        const isIOpen = Boolean(expandedIntakes[intakeKey])
                                        return (
                                          <li key={intakeKey}>
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedIntakes((prev) => ({
                                                    ...prev,
                                                    [intakeKey]: !prev[intakeKey],
                                                  }))
                                                }
                                                aria-label={`Mở rộng ${intake}`}
                                                className="rounded p-1 text-slate-400 hover:bg-slate-100"
                                              >
                                                {isIOpen ? (
                                                  <ChevronDown className="size-3" />
                                                ) : (
                                                  <ChevronRight className="size-3" />
                                                )}
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setSelection({
                                                    type: 'intake',
                                                    majorCode: mCode,
                                                    majorName: mName,
                                                    intake,
                                                  })
                                                  setOffset(0)
                                                }}
                                                className={cn(
                                                  'flex flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors',
                                                  selection?.type === 'intake' &&
                                                    selection.majorCode === mCode &&
                                                    selection.intake === intake
                                                    ? 'bg-[#FFF1F2] font-semibold text-[#BE123C]'
                                                    : 'text-slate-600 hover:bg-slate-100'
                                                )}
                                              >
                                                <span className="flex min-w-0 items-center gap-1.5">
                                                  <Calendar className="size-3 shrink-0 text-slate-400" />
                                                  <span className="truncate">{intake}</span>
                                                </span>
                                                <span className="shrink-0 text-[11px] text-slate-400">
                                                  {classes.length}
                                                </span>
                                              </button>
                                            </div>

                                            {isIOpen && (
                                              <ul className="ml-5 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
                                                {classes.map((c) => {
                                                  const cCode = str(
                                                    c.cohort_code || c.cohort_class_id
                                                  )
                                                  const cName = str(
                                                    c.cohort_name || c.name || cCode
                                                  )
                                                  return (
                                                    <li key={cCode}>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelection({
                                                            type: 'cohort',
                                                            code: cCode,
                                                            name: cName,
                                                            row: c,
                                                          })
                                                          setOffset(0)
                                                        }}
                                                        className={cn(
                                                          'flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors',
                                                          selection?.type === 'cohort' &&
                                                            selection.code === cCode
                                                            ? 'bg-[#FFF1F2] font-semibold text-[#BE123C]'
                                                            : 'text-slate-600 hover:bg-slate-100'
                                                        )}
                                                      >
                                                        <Users className="size-3 shrink-0 text-slate-400" />
                                                        <span className="truncate">{cName}</span>
                                                      </button>
                                                    </li>
                                                  )
                                                })}
                                              </ul>
                                            )}
                                          </li>
                                        )
                                      })}
                                    </ul>
                                  )}
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* Right panel: Contextual Workspace */}
        <div className="space-y-4 lg:col-span-8">
          {!selection ? (
            <Card title="Không gian tra cứu">
              <EmptyState
                title="Chọn một Khoa, Ngành, Khóa hoặc Lớp sinh hoạt"
                description="Nhấn vào một đơn vị ở cây tổ chức bên trái để xem thông tin chi tiết và dữ liệu trực thuộc."
              />
            </Card>
          ) : selection.type === 'faculty' ? (
            <Card
              title={`Khoa: ${selection.name}`}
              subtitle={`Mã khoa: ${selection.code} · Danh sách ngành đào tạo trực thuộc`}
            >
              <div className="p-4">
                {(() => {
                  const fMajors = majorList.filter(
                    (m) =>
                      str(m.faculty_code) === selection.code ||
                      str(m.faculty_id) === str(selection.row.faculty_id)
                  )
                  if (majors.isPending) return <LoadingState />
                  if (majors.isError)
                    return (
                      <ErrorState
                        message="Không tải được các ngành trực thuộc."
                        onRetry={() => void majors.refetch()}
                      />
                    )
                  if (!fMajors.length)
                    return <EmptyState title="Chưa có ngành đào tạo trực thuộc" />
                  return (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-3 py-2.5">Mã ngành</th>
                            <th className="px-3 py-2.5">Tên ngành đào tạo</th>
                            <th className="px-3 py-2.5 text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {fMajors.map((m) => {
                            const mCode = str(m.major_code || m.major_id)
                            const mName = str(m.major_name || m.name || mCode)
                            return (
                              <tr key={mCode} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2 font-mono text-xs font-medium">{mCode}</td>
                                <td className="px-3 py-2 font-medium text-[#172033]">{mName}</td>
                                <td className="px-3 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedFaculties((p) => ({
                                        ...p,
                                        [selection.code]: true,
                                      }))
                                      setSelection({
                                        type: 'major',
                                        code: mCode,
                                        name: mName,
                                        row: m,
                                      })
                                    }}
                                    className="text-xs font-semibold text-[#BE123C] hover:underline"
                                  >
                                    Xem ngành
                                  </button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                })()}
              </div>
            </Card>
          ) : selection.type === 'major' || selection.type === 'intake' ? (
            <Card
              title={
                selection.type === 'major'
                  ? `Ngành: ${selection.name}`
                  : `${selection.majorName} · ${selection.intake}`
              }
              subtitle="Danh sách lớp sinh hoạt trực thuộc"
            >
              <div className="p-4">
                {(() => {
                  const targetMajor =
                    selection.type === 'major' ? selection.code : selection.majorCode
                  const classes = cohortList.filter((c) => {
                    const matchMajor = str(c.major_code) === targetMajor
                    if (!matchMajor) return false
                    if (selection.type === 'intake') {
                      return getIntakeLabel(c) === selection.intake
                    }
                    return true
                  })
                  if (!classes.length) return <EmptyState title="Chưa có lớp sinh hoạt nào" />
                  return (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-3 py-2.5">Mã lớp</th>
                            <th className="px-3 py-2.5">Tên lớp sinh hoạt</th>
                            <th className="px-3 py-2.5">Khóa</th>
                            <th className="px-3 py-2.5 text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {classes.map((c) => {
                            const cCode = str(c.cohort_code || c.cohort_class_id)
                            const cName = str(c.cohort_name || c.name || cCode)
                            return (
                              <tr key={cCode} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2 font-mono text-xs font-medium">{cCode}</td>
                                <td className="px-3 py-2 font-medium text-[#172033]">{cName}</td>
                                <td className="px-3 py-2 text-slate-600">{getIntakeLabel(c)}</td>
                                <td className="px-3 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelection({
                                        type: 'cohort',
                                        code: cCode,
                                        name: cName,
                                        row: c,
                                      })
                                      setOffset(0)
                                    }}
                                    className="text-xs font-semibold text-[#BE123C] hover:underline"
                                  >
                                    Xem sinh viên
                                  </button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                })()}
              </div>
            </Card>
          ) : (
            <Card
              title={`Lớp sinh hoạt: ${selection.name}`}
              subtitle={`Mã lớp: ${selection.code} · ${getIntakeLabel(selection.row)}`}
            >
              <div className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => {
                        setStudentSearch(e.target.value)
                        setOffset(0)
                      }}
                      placeholder="Tìm mã SV hoặc họ tên…"
                      aria-label="Tìm sinh viên"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
                    />
                  </div>
                  {students.data && (
                    <span className="text-xs font-medium text-slate-500">
                      Sĩ số: {students.data.total.toLocaleString('vi-VN')} sinh viên
                    </span>
                  )}
                </div>

                {students.isPending ? (
                  <LoadingState />
                ) : students.isError ? (
                  <ErrorState
                    message="Không thể tải danh sách sinh viên."
                    onRetry={() => void students.refetch()}
                  />
                ) : !students.data?.items.length ? (
                  <EmptyState title="Chưa có sinh viên nào được gán vào lớp sinh hoạt này" />
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5">Mã SV</th>
                          <th className="px-3 py-2.5">Họ tên</th>
                          <th className="px-3 py-2.5">Ngành</th>
                          <th className="px-3 py-2.5 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {students.data.items.map((sv) => {
                          const code = str(sv.student_code || sv.student_id)
                          return (
                            <tr key={code} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2 font-mono text-xs font-medium">{code}</td>
                              <td className="px-3 py-2 font-medium text-[#172033]">
                                {str(sv.full_name)}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {str(sv.major_name || sv.major_code || '—')}
                              </td>
                              <td className="px-3 py-2 text-right">
                                <Link
                                  href={`/staff/business?domain=academic&entity=students`}
                                  className="text-xs font-semibold text-[#BE123C] hover:underline"
                                >
                                  Xem hồ sơ
                                </Link>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {students.data && students.data.total > limit && (
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      disabled={!offset}
                      onClick={() => setOffset(Math.max(0, offset - limit))}
                    >
                      Trang trước
                    </Button>
                    <Button
                      variant="outline"
                      disabled={offset + limit >= students.data.total}
                      onClick={() => setOffset(offset + limit)}
                    >
                      Trang sau
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
