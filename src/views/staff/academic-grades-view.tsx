'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, BookOpen, CheckCircle2, ClipboardList, Search, Upload, Users } from 'lucide-react'

import { http } from '@/api/http'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
} from '@/components/page/page-parts'

import { StaffContextGate } from './staff-context-gate'

type RecordRow = Record<string, string | number | boolean | null>
type Page = { items: RecordRow[]; total: number }

function str(val: unknown) {
  return typeof val === 'string' || typeof val === 'number' ? String(val) : ''
}

function numOrDash(val: unknown) {
  if (typeof val === 'number') return val.toLocaleString('vi-VN')
  if (typeof val === 'string' && val.trim() !== '') return val
  return '—'
}

export function AcademicGradesView() {
  return <StaffContextGate>{() => <GradesWorkspace />}</StaffContextGate>
}

function GradesWorkspace() {
  const [semesterCode, setSemesterCode] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 20

  const [activeClass, setActiveClass] = useState<RecordRow | null>(null)

  const semesters = useQuery({
    queryKey: ['academic-grades-semesters'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/semesters', { params: { limit: 50 } })).data,
  })

  const studentsSummary = useQuery({
    queryKey: ['academic-grades-students-count'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/students', { params: { limit: 1 } })).data,
  })

  const classesSummary = useQuery({
    queryKey: ['academic-grades-classes-count'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/classes', { params: { limit: 1 } })).data,
  })

  const enrollmentsSummary = useQuery({
    queryKey: ['academic-grades-enrollments-count'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/enrollments', { params: { limit: 1 } })).data,
  })

  const gradesSummary = useQuery({
    queryKey: ['academic-grades-total-count'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/grades', { params: { limit: 1 } })).data,
  })

  const classesList = useQuery({
    queryKey: ['academic-grades-classes-list', search, semesterCode, offset],
    queryFn: async () =>
      (
        await http.get<Page>('/staff/business/academic/classes', {
          params: {
            limit,
            offset,
            search: search.trim() || undefined,
            semester_code: semesterCode || undefined,
          },
        })
      ).data,
    enabled: !activeClass,
  })

  const classId = activeClass ? str(activeClass.class_id || activeClass.class_code) : ''
  const classCode = activeClass ? str(activeClass.class_code) : ''

  const classEnrollments = useQuery({
    queryKey: ['academic-class-enrollments-detail', classId],
    queryFn: async () =>
      (
        await http.get<Page>(
          `/staff/business/academic/classes/${encodeURIComponent(classId)}/relations/enrollments`,
          { params: { limit: 100 } }
        )
      ).data,
    enabled: Boolean(classId),
  })

  const classGrades = useQuery({
    queryKey: ['academic-class-grades-detail', classCode],
    queryFn: async () =>
      (
        await http.get<Page>('/staff/business/academic/grades', {
          params: { limit: 100, class_code: classCode },
        })
      ).data,
    enabled: Boolean(classCode),
  })

  // Render Chi tiết bảng điểm lớp học phần
  if (activeClass) {
    const enrolledItems = classEnrollments.data?.items ?? []
    const gradeItems = classGrades.data?.items ?? []
    const gradeByStudent = new Map<string, RecordRow>()
    for (const g of gradeItems) {
      const code = str(g.student_code)
      if (code) gradeByStudent.set(code, g)
    }

    const combinedRows =
      enrolledItems.length > 0
        ? enrolledItems.map((e) => {
            const sCode = str(e.student_code)
            const g = gradeByStudent.get(sCode)
            return {
              student_code: sCode,
              full_name: str(e.full_name || e.student_name || g?.student_name || '—'),
              midterm_score: g?.midterm_score ?? null,
              final_score: g?.final_score ?? null,
              total_score: g?.total_score ?? null,
              gpa_score: g?.gpa_score ?? null,
              letter_grade: g?.letter_grade ?? null,
            }
          })
        : gradeItems.map((g) => ({
            student_code: str(g.student_code),
            full_name: str(g.student_name || g.full_name || '—'),
            midterm_score: g.midterm_score ?? null,
            final_score: g.final_score ?? null,
            total_score: g.total_score ?? null,
            gpa_score: g.gpa_score ?? null,
            letter_grade: g.letter_grade ?? null,
          }))

    const totalInClass = combinedRows.length
    const gradedInClass = combinedRows.filter((r) => r.total_score !== null).length
    const missingInClass = Math.max(0, totalInClass - gradedInClass)
    const pct = totalInClass > 0 ? Math.round((gradedInClass / totalInClass) * 100) : 0

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setActiveClass(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#BE123C]"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kết quả học tập / Chi tiết lớp học phần</span>
        </button>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Lớp học phần · {classCode}
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#172033]">
            {str(activeClass.course_name || activeClass.class_name || classCode)}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {[
              activeClass.semester_code ? `Học kỳ ${str(activeClass.semester_code)}` : '',
              activeClass.academic_year ? `Năm học ${str(activeClass.academic_year)}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>

          <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <p className="text-2xl font-bold tabular-nums text-[#172033]">{totalInClass}</p>
              <p className="text-xs text-slate-500">Sĩ số đăng ký</p>
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-[#15803D]">{gradedInClass}</p>
              <p className="text-xs text-slate-500">Đã có kết quả</p>
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-[#D97706]">{missingInClass}</p>
              <p className="text-xs text-slate-500">Chưa có kết quả</p>
            </div>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Tiến độ cập nhật kết quả</span>
              <span className="font-semibold tabular-nums text-[#172033]">{pct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-[#BE123C]" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <Card title="Bảng điểm lớp học phần">
          {classGrades.isPending || classEnrollments.isPending ? (
            <LoadingState label="Đang tải bảng điểm lớp…" />
          ) : combinedRows.length === 0 ? (
            <EmptyState title="Chưa có dữ liệu sinh viên trong lớp học phần này" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">MSSV</th>
                      <th className="px-3 py-2.5">Sinh viên</th>
                      <th className="px-3 py-2.5 text-right">GK</th>
                      <th className="px-3 py-2.5 text-right">CK</th>
                      <th className="px-3 py-2.5 text-right">TK</th>
                      <th className="px-4 py-2.5 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {combinedRows.map((row, idx) => (
                      <tr key={row.student_code || idx} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono text-xs">{row.student_code || '—'}</td>
                        <td className="px-3 py-2.5 font-medium text-[#172033]">{row.full_name}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {numOrDash(row.midterm_score)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {numOrDash(row.final_score)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#172033]">
                          {numOrDash(row.total_score)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {row.total_score !== null ? (
                            <Tag tone="emerald">Đã có kết quả</Tag>
                          ) : (
                            <Tag tone="amber">Chưa đủ điểm</Tag>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
                Dấu — biểu thị chưa có dữ liệu, không phải điểm 0.
              </p>
            </>
          )}
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kết quả học tập"
        breadcrumb={['Nghiệp vụ đào tạo', 'Kết quả học tập']}
        description="Quản lý và tra cứu kết quả đào tạo theo sinh viên và lớp học phần."
        actions={
          <Link
            href="/staff/upload"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#BE123C] px-4 text-sm font-semibold text-white hover:bg-[#9F1239]"
          >
            <Upload className="size-4" />
            <span>Nhập bảng điểm</span>
          </Link>
        }
      />

      {/* 4 Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <Users className="size-4 text-slate-400" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {studentsSummary.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Tổng sinh viên</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <BookOpen className="size-4 text-slate-400" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {classesSummary.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Lớp học phần</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <ClipboardList className="size-4 text-slate-400" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {enrollmentsSummary.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Lượt đăng ký học phần</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <CheckCircle2 className="size-4 text-[#15803D]" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {gradesSummary.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Bản ghi kết quả học tập</p>
        </div>
      </div>

      {/* Search, Filters & Class List */}
      <Card title="Danh sách lớp học phần">
        <div className="space-y-4 p-4">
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
                placeholder="Tìm mã lớp hoặc học phần…"
                aria-label="Tìm kiếm"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
              />
            </div>

            <select
              aria-label="Học kỳ"
              className={filterControlClassName}
              value={semesterCode}
              onChange={(e) => {
                setSemesterCode(e.target.value)
                setOffset(0)
              }}
            >
              <option value="">Tất cả học kỳ</option>
              {(semesters.data?.items ?? []).map((sem) => {
                const code = str(sem.semester_code || sem.semester_id)
                return (
                  <option key={code} value={code}>
                    {str(sem.semester_name || code)}
                  </option>
                )
              })}
            </select>
          </div>

          {classesList.isPending ? (
            <LoadingState label="Đang tải danh sách…" />
          ) : classesList.isError ? (
            <ErrorState
              message="Không thể tải danh sách."
              onRetry={() => void classesList.refetch()}
            />
          ) : !classesList.data?.items.length ? (
            <EmptyState title="Không có dữ liệu phù hợp" />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Mã lớp</th>
                    <th className="px-3 py-2.5">Học phần</th>
                    <th className="px-3 py-2.5">Học kỳ</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classesList.data.items.map((cls) => {
                    const id = str(cls.class_id || cls.class_code)
                    return (
                      <tr key={id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono text-xs font-medium">
                          {str(cls.class_code || id)}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[#172033]">
                          {str(cls.course_name || cls.class_name || cls.course_code || '—')}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {str(cls.semester_name || cls.semester_code || '—')}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveClass(cls)}
                            className="text-xs font-semibold text-[#BE123C] hover:underline"
                          >
                            Xem bảng điểm lớp
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {classesList.data && classesList.data.total > limit && (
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
                disabled={offset + limit >= classesList.data.total}
                onClick={() => setOffset(offset + limit)}
              >
                Trang sau
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
