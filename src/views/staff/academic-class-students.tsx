'use client'

/**
 * Tab "Sinh viên và điểm" của trang chi tiết lớp học phần: một bảng cho cả đăng ký lẫn điểm, kèm
 * câu kết luận và bộ lọc nhanh các sinh viên có vấn đề (chưa có điểm, không đạt, ngoài khung).
 * Dòng "nguồn dữ liệu" cuối trang nói lớp này lấy số liệu từ những bộ nào và bộ nào đang lỗi.
 */
import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'

import { API_StaffCurriculumSummary } from '@/api/staff/academic-summaries'
import { allAcademicRows, sectionRelations } from '@/api/staff/academic-teaching'
import type { Section } from '@/api/staff/academic-teaching'
import { API_GetStaffWorkboard } from '@/api/staff/dashboard'
import type { StaffWorkboard } from '@/api/staff/dashboard'
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'

import { displayUploadedAt } from './staff-file-details'
import { RED_LINK } from './staff-page-parts'

/** Điểm tổng kết dưới mức này là không đạt (thang 10), giống trang Kết quả học tập. */
export const PASS_SCORE = 4
const PAGE = 10

type EnrollmentRow = {
  enrollment_id: number
  student_code: string
  full_name: string
  enrollment_status: string
  program_code?: string | null
  program_name?: string | null
}
type GradeRow = {
  enrollment_id?: number | null
  student_code: string
  class_code: string
  midterm_score: number | string | null
  final_score: number | string | null
  total_score: number | string | null
  letter_grade: string | null
}
type SemesterRow = { semester_code: string; end_date: string | null }

const STATUS: Record<string, string> = {
  ENROLLED: 'Đã ghi danh',
  REGISTERED: 'Đã đăng ký',
  COMPLETED: 'Hoàn thành',
  DROPPED: 'Đã hủy',
  WITHDRAWN: 'Đã rút',
  CANCELLED: 'Đã hủy',
  CANCELED: 'Đã hủy',
}
const CANCELLED = new Set(['DROPPED', 'WITHDRAWN', 'CANCELLED', 'CANCELED'])

export type StudentFilter = 'all' | 'missing' | 'failed' | 'outside'

export type ClassStudentRow = {
  key: number
  student_code: string
  full_name: string
  program: string | null
  status: string
  cancelled: boolean
  midterm: number | null
  final: number | null
  total: number | null
  letter: string | null
  missing: boolean
  failed: boolean
  /** null: chưa biết (chương trình của sinh viên chưa có khung). */
  outside: boolean | null
}

const score = (value: number | string | null | undefined) => {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/**
 * Ghép đăng ký với điểm. `programsWithCourse`: chương trình có học phần này trong khung;
 * `programsWithCurriculum`: chương trình đã có khung (chương trình chưa có khung thì không kết luận
 * được đúng/sai khung).
 */
export function classStudentRows(
  enrollments: EnrollmentRow[],
  grades: GradeRow[],
  programsWithCourse: Set<string> | null,
  programsWithCurriculum: Set<string> | null
): ClassStudentRow[] {
  const byEnrollment = new Map(grades.map((g) => [g.enrollment_id ?? -1, g]))
  const byStudent = new Map(grades.map((g) => [g.student_code, g]))
  const rows = enrollments.map((e) => {
    const grade = byEnrollment.get(e.enrollment_id) ?? byStudent.get(e.student_code)
    const code = (e.enrollment_status ?? '').toUpperCase()
    const total = score(grade?.total_score)
    const cancelled = CANCELLED.has(code)
    const program = e.program_code ?? null
    return {
      key: e.enrollment_id,
      student_code: e.student_code,
      full_name: e.full_name,
      program: e.program_name ?? program,
      status: STATUS[code] ?? e.enrollment_status,
      cancelled,
      midterm: score(grade?.midterm_score),
      final: score(grade?.final_score),
      total,
      letter: grade?.letter_grade ?? null,
      missing: !cancelled && total == null,
      failed: !cancelled && total != null && total < PASS_SCORE,
      outside:
        !program || !programsWithCourse || !programsWithCurriculum?.has(program)
          ? null
          : !programsWithCourse.has(program),
    }
  })
  // Sinh viên có vấn đề lên đầu: không đạt, chưa có điểm, ngoài khung; rồi theo mã.
  const weight = (r: ClassStudentRow) =>
    (r.failed ? 0 : r.missing ? 1 : r.outside ? 2 : 3) + (r.cancelled ? 4 : 0)
  return rows.sort((a, b) => weight(a) - weight(b) || a.student_code.localeCompare(b.student_code))
}

export function classConclusion(
  rows: ClassStudentRow[],
  capacity: number | null,
  gradesDue: boolean
) {
  const active = rows.filter((r) => !r.cancelled)
  const graded = active.filter((r) => r.total != null).length
  const failed = active.filter((r) => r.failed).length
  const outside = active.filter((r) => r.outside).length
  const parts = [
    `${formatNumber(active.length)} sinh viên đăng ký${capacity ? ` (sức chứa ${formatNumber(capacity)})` : ''}.`,
  ]
  if (!active.length) return { text: 'Lớp chưa có sinh viên đăng ký.', bad: false }
  if (graded)
    parts.push(
      `${formatNumber(graded)}/${formatNumber(active.length)} đã có điểm tổng kết${
        failed ? `, ${formatNumber(failed)} sinh viên không đạt` : ', tất cả đều đạt'
      }.`
    )
  else parts.push(gradesDue ? 'Chưa sinh viên nào có điểm tổng kết.' : 'Chưa đến hạn nhập điểm.')
  if (outside)
    parts.push(
      `${formatNumber(outside)} sinh viên học phần này không nằm trong khung chương trình của họ.`
    )
  const missingDue = gradesDue && graded < active.length
  return { text: parts.join(' '), bad: Boolean(failed || outside || missingDue) }
}

const FILTERS: { key: StudentFilter; label: string; match: (r: ClassStudentRow) => boolean }[] = [
  { key: 'all', label: 'Tất cả', match: () => true },
  { key: 'missing', label: 'Chưa có điểm', match: (r) => r.missing },
  { key: 'failed', label: 'Không đạt', match: (r) => r.failed },
  { key: 'outside', label: 'Ngoài khung', match: (r) => Boolean(r.outside) },
]

function ScoreCell({ value, total = false }: { value: number | null; total?: boolean }) {
  if (value == null) return <span className="text-slate-400">—</span>
  return (
    <span
      className={
        total && value < PASS_SCORE ? 'font-semibold text-[#BE123C]' : 'tabular-nums text-slate-800'
      }
    >
      {value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
    </span>
  )
}

export function ClassStudents({
  section,
  filter,
  onFilter,
}: {
  section: Section
  filter: StudentFilter
  onFilter: (filter: StudentFilter) => void
}) {
  const [page, setPage] = useState(0)
  const curriculum = useQuery({
    queryKey: ['staff-curriculum-summary'],
    queryFn: API_StaffCurriculumSummary,
  })
  const data = useQuery({
    queryKey: ['teaching-section-students', section.class_id],
    queryFn: async ({ signal }) => {
      const [enrollments, grades, semesters] = await Promise.all([
        allAcademicRows<EnrollmentRow>(
          `${sectionRelations(section.class_id)}/enrollments`,
          {},
          signal
        ),
        // Tìm theo mã lớp là khớp một phần; lọc đúng mã lớp trước khi ghép.
        allAcademicRows<GradeRow>(
          'grades',
          { semester_code: section.semester_code, search: section.class_code },
          signal
        ),
        allAcademicRows<SemesterRow>('semesters', {}, signal),
      ])
      const end = semesters.find((s) => s.semester_code === section.semester_code)?.end_date
      return {
        enrollments,
        grades: grades.filter((g) => g.class_code === section.class_code),
        gradesDue: Boolean(end && new Date(end) < new Date()),
      }
    },
  })
  if (data.isPending) return <LoadingState label="Đang tải sinh viên và điểm…" />
  if (data.isError)
    return (
      <ErrorState
        message="Không tải được sinh viên và điểm của lớp."
        onRetry={() => void data.refetch()}
      />
    )

  const courses = curriculum.data?.courses
  const placements = courses?.find((c) => c.course_code === section.course_code)?.placements
  const withCourse = courses ? new Set((placements ?? []).map((p) => p.program_code)) : null
  const withCurriculum = curriculum.data
    ? new Set(curriculum.data.programs.filter((p) => p.courses).map((p) => p.program_code))
    : null
  const rows = classStudentRows(data.data.enrollments, data.data.grades, withCourse, withCurriculum)
  const conclusion = classConclusion(rows, section.max_capacity, data.data.gradesDue)
  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0]!
  const shown = rows.filter(active.match)
  const pages = Math.ceil(shown.length / PAGE)
  const current = Math.min(page, Math.max(pages - 1, 0))

  return (
    <div className="space-y-3" data-testid="class-students">
      <p
        data-testid="class-conclusion"
        className={`rounded-lg border px-3 py-2 text-sm ${
          conclusion.bad
            ? 'border-rose-200 bg-rose-50 text-[#9F1239]'
            : 'border-slate-200 bg-slate-50 text-slate-700'
        }`}
      >
        {conclusion.text}
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc sinh viên">
        {FILTERS.map((f) => {
          const count = rows.filter(f.match).length
          if (f.key !== 'all' && !count && filter !== f.key) return null
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => {
                onFilter(f.key)
                setPage(0)
              }}
              className={`h-8 rounded-full border px-3 text-xs font-semibold ${
                filter === f.key
                  ? 'border-[#BE123C] bg-rose-50 text-[#BE123C]'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {f.label} ({formatNumber(count)})
            </button>
          )
        })}
      </div>
      {!shown.length ? (
        <EmptyState title="Không có sinh viên nào khớp bộ lọc" />
      ) : (
        <table className="w-full table-fixed text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="p-2.5 font-semibold">Sinh viên</th>
              <th className="hidden p-2.5 font-semibold md:table-cell">Chương trình</th>
              <th className="hidden w-28 p-2.5 font-semibold sm:table-cell">Trạng thái</th>
              <th className="hidden w-20 whitespace-nowrap p-2.5 text-right font-semibold sm:table-cell">
                Giữa kỳ
              </th>
              <th className="hidden w-20 whitespace-nowrap p-2.5 text-right font-semibold sm:table-cell">
                Cuối kỳ
              </th>
              <th className="w-24 p-2.5 text-right font-semibold">Tổng kết</th>
              <th className="w-14 p-2.5 text-right font-semibold">Chữ</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {shown.slice(current * PAGE, current * PAGE + PAGE).map((r) => (
              <tr key={r.key} className={r.cancelled ? 'text-slate-400' : undefined}>
                <td className="p-2.5">
                  <span className="block truncate font-medium text-[#172033]">{r.full_name}</span>
                  <span className="font-mono text-xs text-slate-500">{r.student_code}</span>
                  {r.outside && (
                    <span className="ml-2 md:hidden">
                      <Tag tone="amber">Ngoài khung</Tag>
                    </span>
                  )}
                </td>
                <td className="hidden p-2.5 text-xs text-slate-600 md:table-cell">
                  <span className="block truncate">{r.program ?? '—'}</span>
                  {r.outside && <Tag tone="amber">Ngoài khung</Tag>}
                </td>
                <td className="hidden p-2.5 text-xs sm:table-cell">{r.status}</td>
                <td className="hidden p-2.5 text-right sm:table-cell">
                  <ScoreCell value={r.midterm} />
                </td>
                <td className="hidden p-2.5 text-right sm:table-cell">
                  <ScoreCell value={r.final} />
                </td>
                <td className="p-2.5 text-right">
                  {r.missing ? (
                    <span
                      className={`text-xs font-semibold ${
                        data.data.gradesDue ? 'text-[#BE123C]' : 'text-slate-500'
                      }`}
                    >
                      Chưa có điểm
                    </span>
                  ) : (
                    <ScoreCell value={r.total} total />
                  )}
                </td>
                <td className="p-2.5 text-right">{r.letter ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-slate-500">
            {formatNumber(current * PAGE + 1)}–
            {formatNumber(Math.min(shown.length, current * PAGE + PAGE))} /{' '}
            {formatNumber(shown.length)} sinh viên
          </span>
          <Button variant="outline" disabled={!current} onClick={() => setPage(current - 1)}>
            Trước
          </Button>
          <Button
            variant="outline"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Sau
          </Button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Dòng nguồn dữ liệu cuối trang.

export const CLASS_DATASETS = [
  'Lớp học phần',
  'Phân công giảng dạy',
  'Đăng ký học phần',
  'Kết quả học tập',
] as const

export function classSourceNote(board: StaffWorkboard) {
  const used = board.datasets.filter((d) =>
    (CLASS_DATASETS as readonly string[]).includes(d.dataset_name)
  )
  if (!used.length) return null
  const latest = used
    .map((d) => d.last_success_at)
    .filter((v): v is string => Boolean(v))
    .sort()
    .at(-1)
  const failures = board.open_failures.filter((f) =>
    used.some((d) => d.dataset_id === f.dataset_id)
  )
  return { count: used.length, latest: latest ?? null, failures, used }
}

export function ClassSourceNote() {
  const board = useQuery({
    queryKey: ['staff-workboard', 'academic'],
    queryFn: () => API_GetStaffWorkboard('academic'),
  })
  const note = board.data ? classSourceNote(board.data) : null
  if (!note) return null
  return (
    <div className="space-y-1 text-xs text-slate-500" data-testid="class-source-note">
      <p>
        Số liệu lớp này lấy từ {note.count} bộ ({note.used.map((d) => d.dataset_name).join(', ')})
        {note.latest ? `, cập nhật lần cuối ${displayUploadedAt(note.latest)}` : ''}.
      </p>
      {note.failures.map((f) => {
        const dataset = note.used.find((d) => d.dataset_id === f.dataset_id)
        return (
          <p key={f.job_id} className="text-[#9F1239]">
            Bộ {f.dataset_name} có lần nạp lỗi lúc {displayUploadedAt(f.uploaded_at)}
            {dataset?.last_success_at
              ? `, đang dùng bản ${displayUploadedAt(dataset.last_success_at)}`
              : ''}
            .{' '}
            <Link className={RED_LINK} href={`/staff/files/${f.job_id}?tab=errors`}>
              Xem lỗi
            </Link>
          </p>
        )
      })}
    </div>
  )
}
