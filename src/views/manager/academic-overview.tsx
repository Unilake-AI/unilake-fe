'use client'

import { Fragment, useMemo, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  SearchCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ManagerCourseResults,
  API_ManagerDashboard,
  API_ManagerQualityDatasets,
} from '@/api/manager/analytics'
import type {
  ClassResultItem,
  CourseResultItem,
  CourseResultsSummary,
  FacultyResultItem,
  ManagerMetricValue,
} from '@/api/manager/analytics'
import { API_ManagerIssueStats } from '@/api/manager/reports'
import { DecisionChartView } from '@/components/ai/decision-chart'
import { ChartCard } from '@/components/charts/chart-card'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiCard } from '@/components/page/kpi-card'
import { KpiStripSkeleton } from '@/components/page/kpi-strip'
import {
  Card,
  ErrorState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import type { DecisionChart } from '@/types/ai'

import { PeriodSelect } from './period-select'

/** Mỗi khối chỉ nêu tối đa chừng này mục; phần còn lại xem ở bảng "Tất cả học phần". */
const TOP_N = 10
const PAGE_SIZE = 20

export function fmtPct(value: number | null | undefined): string {
  if (value == null) return '—'
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

export function fmtScore(value: number | null | undefined): string {
  return value == null ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })
}

export function courseName(course: Pick<CourseResultItem, 'course_code' | 'course_name'>): string {
  return course.course_name ? `${course.course_name} (${course.course_code})` : course.course_code
}

function askHref(question: string): string {
  return `/manager/ask?q=${encodeURIComponent(question)}`
}

function AskAiLink({ question }: { question: string }) {
  return (
    <Link
      href={askHref(question)}
      className="inline-flex items-center gap-1 text-xs font-semibold text-[#BE123C] hover:underline"
    >
      <Sparkles className="size-3.5" aria-hidden="true" />
      Hỏi AI
    </Link>
  )
}

export function GoodNews({ children, testId }: { children: React.ReactNode; testId?: string }) {
  return (
    <div
      className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
      data-testid={testId}
    >
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}

export function Muted({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-slate-50 px-3.5 py-3 text-sm text-slate-600">{children}</p>
}

/** "và 7 học phần khác · Xem tất cả" — nói rõ là đang ẩn bớt. */
function MoreLink({ hidden, noun = 'học phần' }: { hidden: number; noun?: string }) {
  if (hidden <= 0) return null
  return (
    <p className="pt-1 text-xs text-slate-500">
      và {formatNumber(hidden)} {noun} khác ·{' '}
      <a href="#all-courses" className="font-semibold text-[#BE123C] hover:underline">
        Xem tất cả
      </a>
    </p>
  )
}

/** So với kỳ trước: tỷ lệ không đạt tăng là xấu. */
export function failureDelta(
  current: CourseResultsSummary | null,
  previous: CourseResultsSummary | null,
  previousLabel: string | undefined
): { text: string; worse: boolean } | null {
  if (current?.failure_rate == null || previous?.failure_rate == null || !previousLabel) return null
  const diff = Math.round((current.failure_rate - previous.failure_rate) * 10) / 10
  if (diff === 0) return { text: `không đổi so với ${previousLabel}`, worse: false }
  // Tỷ lệ không đạt tăng = tỷ lệ đạt giảm.
  const sign = diff > 0 ? '▼' : '▲'
  return {
    text: `${sign} ${Math.abs(diff).toLocaleString('vi-VN')} điểm so với ${previousLabel}`,
    worse: diff > 0,
  }
}

export function passRate(item: { graded_count: number; failed_count: number }): number | null {
  if (!item.graded_count) return null
  return Math.round(((item.graded_count - item.failed_count) * 1000) / item.graded_count) / 10
}

/**
 * Phân bố học phần theo mức đạt: luôn 4 cột dù có 10 hay 1.000 học phần.
 * Mốc cảnh báo lấy từ backend (đạt dưới 100 - ngưỡng không đạt).
 */
export function buildDistributionChart(
  courses: CourseResultItem[],
  passLine: number
): DecisionChart {
  const bands = [
    { label: 'Đạt 100%', test: (r: number) => r >= 100, tone: 'focus' as const },
    { label: '90–dưới 100%', test: (r: number) => r >= 90 && r < 100, tone: 'focus' as const },
    {
      label: `${passLine}–dưới 90%`,
      test: (r: number) => r >= passLine && r < 90,
      tone: 'warning' as const,
    },
    { label: `Dưới ${passLine}%`, test: (r: number) => r < passLine, tone: 'danger' as const },
  ]
  const rates = courses.map(passRate).filter((r): r is number => r != null)
  const counts = bands.map((b) => rates.filter(b.test).length)
  const below = counts[3] ?? 0
  const withFailures = rates.filter((r) => r < 100).length
  return {
    title: 'Số học phần theo mức đạt',
    takeaway:
      rates.length === 0
        ? 'Chưa có học phần nào có điểm.'
        : below > 0
          ? `${below}/${rates.length} học phần có tỷ lệ đạt dưới ${fmtPct(passLine)} — cần rà soát trước.`
          : withFailures > 0
            ? `Chưa học phần nào dưới mức cảnh báo ${fmtPct(passLine)}; ${withFailures}/${rates.length} học phần có sinh viên không đạt.`
            : `Cả ${rates.length} học phần đều đạt 100% — chưa có học phần nào cần rà soát.`,
    unit: '',
    bars: bands.map((b, i) => ({
      label: b.label,
      value: counts[i] ?? 0,
      display: `${formatNumber(counts[i] ?? 0)} HP`,
      tone: b.tone,
    })),
  }
}

export function buildFacultyChart(
  faculties: FacultyResultItem[],
  passLine: number,
  clickable = true
): DecisionChart {
  const hint = clickable ? ' Bấm vào cột để xem học phần của khoa.' : ''
  const rated = faculties
    .map((f) => ({ f, rate: passRate(f) }))
    .filter((x): x is { f: FacultyResultItem; rate: number } => x.rate != null)
    .sort((a, b) => a.rate - b.rate || a.f.faculty_name.localeCompare(b.f.faculty_name))
    .slice(0, TOP_N)
  const worst = rated[0]
  return {
    title: 'Tỷ lệ đạt theo khoa',
    takeaway:
      worst && worst.rate < 100
        ? `${worst.f.faculty_name} thấp nhất với ${fmtPct(worst.rate)}.${hint}`
        : `Cả ${rated.length} khoa đều đạt 100%.${hint}`,
    unit: '%',
    bars: rated.map(({ f, rate }) => ({
      label: f.faculty_name,
      value: rate,
      display: fmtPct(rate),
      note: `${f.course_count} học phần · ${f.graded_count - f.failed_count}/${f.graded_count} lượt đạt`,
      tone: rate < passLine ? 'danger' : f.failed_count > 0 ? 'warning' : 'focus',
    })),
    references: [
      { label: `Mức cảnh báo: đạt dưới ${fmtPct(passLine)}`, value: passLine, tone: 'danger' },
    ],
    legend: {
      danger: 'Dưới mức cảnh báo',
      warning: 'Có sinh viên không đạt',
      focus: 'Tất cả đều đạt',
    },
  }
}

/** "HP-CNTT-101-2627-1-01" -> "Lớp 01" khi phần đuôi không trùng giữa các lớp; nếu trùng thì giữ nguyên mã. */
function shortClassLabel(classCode: string, courseCode: string, all: string[]): string {
  const tail = (code: string) =>
    code.startsWith(`${courseCode}-`) ? (code.split('-').pop() ?? code) : code
  const tails = all.map(tail)
  return new Set(tails).size === tails.length && classCode.startsWith(`${courseCode}-`)
    ? `Lớp ${tail(classCode)}`
    : classCode
}

export function buildClassChart(
  classes: ClassResultItem[],
  course: CourseResultItem
): DecisionChart {
  const rated = classes
    .map((c) => ({ c, rate: passRate(c) }))
    .filter((x): x is { c: ClassResultItem; rate: number } => x.rate != null)
    .sort((a, b) => a.rate - b.rate || a.c.class_code.localeCompare(b.c.class_code))
  const shown = rated.slice(0, TOP_N)
  const rates = rated.map((x) => x.rate)
  const spread = rates.length > 1 && Math.max(...rates) - Math.min(...rates) >= 15
  const worst = rated[0]
  const best = rated[rated.length - 1]
  const allPass = rated.every((x) => x.c.failed_count === 0)
  const coursePass = passRate(course)
  const hiddenNote =
    rated.length > shown.length ? ` Hiển thị ${shown.length}/${rated.length} lớp thấp nhất.` : ''
  return {
    title: `Tỷ lệ đạt theo lớp — ${courseName(course)}`,
    takeaway:
      (allPass
        ? `Cả ${rated.length} lớp đều đạt 100%.`
        : spread && worst && best
          ? `Lớp ${worst.c.class_code} thấp hơn hẳn các lớp khác (${fmtPct(worst.rate)} so với ${fmtPct(best.rate)}): nên xem cách dạy, cách chấm của lớp này trước.`
          : 'Các lớp chênh nhau không nhiều: vấn đề nằm ở học phần, không riêng lớp nào.') +
      hiddenNote,
    unit: '%',
    bars: shown.map(({ c, rate }, i) => ({
      label: shortClassLabel(
        c.class_code,
        course.course_code,
        shown.map((x) => x.c.class_code)
      ),
      value: rate,
      display: fmtPct(rate),
      note: `${c.lecturer_name || c.lecturer_code ? `Giảng viên ${c.lecturer_name ?? c.lecturer_code}: ` : ''}${c.graded_count - c.failed_count}/${c.graded_count} lượt đạt`,
      tone: spread && i === 0 ? 'danger' : c.failed_count > 0 ? 'warning' : 'focus',
    })),
    references:
      coursePass != null && !allPass
        ? [{ label: `Cả học phần ${fmtPct(coursePass)}`, value: coursePass, tone: 'neutral' }]
        : [],
    legend: spread
      ? {
          danger: 'Lớp thấp bất thường',
          warning: 'Có sinh viên không đạt',
          focus: 'Tất cả đều đạt',
        }
      : { warning: 'Có sinh viên không đạt', focus: 'Tất cả đều đạt' },
  }
}

/** Top học phần đông nhất, phần còn lại gộp thành một cột "Còn lại". */
function buildScaleChart(courses: CourseResultItem[]): DecisionChart | null {
  if (courses.length < 2) return null
  const sorted = [...courses].sort(
    (a, b) =>
      b.total_enrollments - a.total_enrollments || a.course_code.localeCompare(b.course_code)
  )
  const top = sorted.slice(0, TOP_N)
  const rest = sorted.slice(TOP_N)
  const first = sorted[0]!
  const avg = Math.round(courses.reduce((n, c) => n + c.total_enrollments, 0) / courses.length)
  const restTotal = rest.reduce((n, c) => n + c.total_enrollments, 0)
  return {
    title: 'Lượt đăng ký theo học phần',
    takeaway: `Đông nhất là ${courseName(first)} với ${formatNumber(first.total_enrollments)} lượt; trung bình ${formatNumber(avg)} lượt mỗi học phần.`,
    unit: '',
    bars: [
      ...top.map((c) => ({
        label: c.course_code,
        value: c.total_enrollments,
        display: formatNumber(c.total_enrollments),
        note: `${c.course_name ?? c.course_code}: ${c.class_count} lớp`,
        tone: 'focus' as const,
      })),
      ...(rest.length
        ? [
            {
              label: `Còn lại (${rest.length} HP)`,
              value: Math.round(restTotal / rest.length),
              display: `TB ${formatNumber(Math.round(restTotal / rest.length))}`,
              note: `${rest.length} học phần còn lại, tổng ${formatNumber(restTotal)} lượt`,
              tone: 'normal' as const,
            },
          ]
        : []),
    ],
    references: [{ label: `Trung bình ${formatNumber(avg)} lượt`, value: avg, tone: 'neutral' }],
  }
}

function buildStudentFacultyChart(items: { label: string; value: number }[]): DecisionChart | null {
  const rows = [...items].sort((a, b) => b.value - a.value).slice(0, TOP_N)
  if (rows.length === 0) return null
  const total = rows.reduce((n, r) => n + r.value, 0)
  const top = rows[0]!
  return {
    title: 'Sinh viên đang học theo khoa',
    takeaway: total
      ? `${top.label} đông nhất, chiếm ${fmtPct(Math.round((top.value * 1000) / total) / 10)} sinh viên.`
      : 'Chưa có sinh viên đang học.',
    unit: '',
    bars: rows.map((r) => ({
      label: r.label,
      value: r.value,
      display: formatNumber(r.value),
      note: `${formatNumber(r.value)} sinh viên`,
      tone: 'focus',
    })),
  }
}

function metric(metrics: ManagerMetricValue[] | undefined, key: string) {
  return metrics?.find((m) => m.metric_key === key)
}

type SortKey = 'pass' | 'enrollments' | 'completion' | 'code'

const SORTS: Record<
  SortKey,
  { label: string; compare: (a: CourseResultItem, b: CourseResultItem) => number }
> = {
  pass: {
    label: 'Tỷ lệ đạt thấp nhất',
    compare: (a, b) => (passRate(a) ?? 101) - (passRate(b) ?? 101),
  },
  enrollments: {
    label: 'Đông sinh viên nhất',
    compare: (a, b) => b.total_enrollments - a.total_enrollments,
  },
  completion: {
    label: 'Nhập điểm chậm nhất',
    compare: (a, b) => (a.grade_completion_rate ?? 101) - (b.grade_completion_rate ?? 101),
  },
  code: { label: 'Mã học phần', compare: (a, b) => a.course_code.localeCompare(b.course_code) },
}

/** Các lớp của một học phần, mở ngay dưới dòng học phần trong bảng "Tất cả học phần". */
function CourseClassRows({
  classes,
  passLine,
  target,
}: {
  classes: ClassResultItem[]
  passLine: number
  target: number
}) {
  // Kho dữ liệu chưa có điểm cuối kỳ theo lớp thì ẩn cột thay vì toàn "—".
  const hasFinal = classes.some((k) => k.avg_final_score != null)
  if (!classes.length)
    return <p className="text-xs text-slate-500">Chưa có số liệu theo lớp của học phần này.</p>
  return (
    <table className="w-full text-xs" data-testid="course-classes">
      <thead className="text-left text-slate-500">
        <tr>
          <th className="py-1 pr-3 font-medium">Lớp</th>
          <th className="py-1 pr-3 font-medium">Giảng viên</th>
          <th className="py-1 pr-3 text-right font-medium">Tỷ lệ đạt</th>
          <th className="py-1 pr-3 text-right font-medium">Không đạt</th>
          {hasFinal && <th className="py-1 pr-3 text-right font-medium">Điểm cuối kỳ TB</th>}
          <th className="py-1 text-right font-medium">Nhập điểm</th>
        </tr>
      </thead>
      <tbody>
        {[...classes]
          .sort(
            (a, b) =>
              (b.failure_rate ?? -1) - (a.failure_rate ?? -1) ||
              a.class_code.localeCompare(b.class_code)
          )
          .map((k) => {
            const rate = k.failure_rate == null ? null : 100 - k.failure_rate
            return (
              <tr key={k.class_code} className="border-t border-slate-100">
                <td className="break-all py-1 pr-3 font-mono text-slate-700">{k.class_code}</td>
                <td className="py-1 pr-3 text-slate-700">
                  {k.lecturer_name ?? k.lecturer_code ?? '—'}
                </td>
                <td
                  className={`whitespace-nowrap py-1 pr-3 text-right font-semibold tabular-nums ${
                    rate != null && rate < passLine ? 'text-rose-700' : 'text-slate-800'
                  }`}
                >
                  {fmtPct(rate)}
                </td>
                <td className="py-1 pr-3 text-right tabular-nums">
                  {k.failed_count}/{k.graded_count}
                </td>
                {hasFinal && (
                  <td className="py-1 pr-3 text-right tabular-nums">
                    {fmtScore(k.avg_final_score)}
                  </td>
                )}
                <td
                  className={`whitespace-nowrap py-1 text-right tabular-nums ${
                    (k.grade_completion_rate ?? 0) < target ? 'text-amber-700' : 'text-slate-600'
                  }`}
                >
                  {fmtPct(k.grade_completion_rate)}
                  {k.pending_count > 0 && ` · còn ${k.pending_count}`}
                </td>
              </tr>
            )
          })}
      </tbody>
    </table>
  )
}

export function AllCoursesTable({
  courses,
  classes,
  faculties,
  faculty,
  onFacultyChange,
  onSelectCourse,
  target,
  passLine,
}: {
  courses: CourseResultItem[]
  /** Lớp của mọi học phần; bấm một học phần thì mở danh sách lớp ngay dưới dòng đó. */
  classes: ClassResultItem[]
  faculties: FacultyResultItem[]
  faculty: string
  onFacultyChange: (code: string) => void
  onSelectCourse: (code: string) => void
  target: number
  passLine: number
}) {
  // Học phần chưa gắn khung chương trình thì chưa biết khoa: ẩn cột Khoa thay vì toàn "—".
  const hasFaculty = courses.some((c) => c.faculty_name)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('pass')
  const [page, setPage] = useState(0)
  const [openCourse, setOpenCourse] = useState('')
  const needle = search.trim().toLowerCase()
  const rows = courses
    .filter((c) => !faculty || c.faculty_code === faculty)
    .filter(
      (c) =>
        !needle ||
        c.course_code.toLowerCase().includes(needle) ||
        (c.course_name ?? '').toLowerCase().includes(needle)
    )
    .sort((a, b) => SORTS[sort].compare(a, b) || a.course_code.localeCompare(b.course_code))
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const shown = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <Card
      title={`Tất cả học phần (${formatNumber(courses.length)})`}
      subtitle={
        hasFaculty
          ? 'Tìm, lọc theo khoa và sắp xếp. Bấm vào một học phần để xem từng lớp ngay bên dưới.'
          : 'Tìm và sắp xếp. Bấm vào một học phần để xem từng lớp ngay bên dưới.'
      }
    >
      <div id="all-courses" className="scroll-mt-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            aria-label="Tìm học phần"
            placeholder="Tìm mã hoặc tên học phần"
            className={`${filterControlClassName} min-w-48 flex-1`}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
          />
          {faculties.length > 0 && (
            <select
              aria-label="Lọc theo khoa"
              className={filterControlClassName}
              value={faculty}
              onChange={(e) => {
                onFacultyChange(e.target.value)
                setPage(0)
              }}
            >
              <option value="">Tất cả khoa</option>
              {faculties.map((f) => (
                <option key={f.faculty_code} value={f.faculty_code}>
                  {f.faculty_name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Sắp xếp"
            className={filterControlClassName}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            {(Object.keys(SORTS) as SortKey[]).map((key) => (
              <option key={key} value={key}>
                {SORTS[key].label}
              </option>
            ))}
          </select>
        </div>

        {rows.length === 0 ? (
          <Muted>Không có học phần nào khớp.</Muted>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="all-courses-table">
              <thead className="border-b text-left text-xs text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Học phần</th>
                  {hasFaculty && <th className="py-2 pr-3 font-medium">Khoa</th>}
                  <th className="whitespace-nowrap py-2 pr-3 text-right font-medium">Lớp</th>
                  <th className="py-2 pr-3 text-right font-medium">Lượt ĐK</th>
                  <th className="py-2 pr-3 text-right font-medium">Tỷ lệ đạt</th>
                  <th className="py-2 pr-3 text-right font-medium">Không đạt</th>
                  <th className="py-2 text-right font-medium">Nhập điểm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((c) => {
                  const rate = passRate(c)
                  const open = openCourse === c.course_code
                  return (
                    <Fragment key={c.course_code}>
                      <tr
                        className={`cursor-pointer hover:bg-rose-50/40 ${open ? 'bg-rose-50/60' : ''}`}
                        aria-expanded={open}
                        data-testid={`course-${c.course_code}`}
                        onClick={() => {
                          setOpenCourse(open ? '' : c.course_code)
                          onSelectCourse(c.course_code)
                        }}
                      >
                        <td className="py-2 pr-3 text-slate-800">
                          <span className="inline-flex items-start gap-1.5">
                            {open ? (
                              <ChevronDown
                                className="mt-0.5 size-3.5 shrink-0 text-slate-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronRight
                                className="mt-0.5 size-3.5 shrink-0 text-slate-400"
                                aria-hidden="true"
                              />
                            )}
                            {courseName(c)}
                          </span>
                        </td>
                        {hasFaculty && (
                          <td className="py-2 pr-3 text-slate-600">{c.faculty_name ?? '—'}</td>
                        )}
                        <td className="py-2 pr-3 text-right tabular-nums">{c.class_count}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {formatNumber(c.total_enrollments)}
                        </td>
                        <td
                          className={`whitespace-nowrap py-2 pr-3 text-right font-semibold tabular-nums ${
                            rate != null && rate < passLine
                              ? 'text-rose-700'
                              : c.failed_count > 0
                                ? 'text-amber-700'
                                : 'text-slate-800'
                          }`}
                        >
                          {fmtPct(rate)}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {c.failed_count}/{c.graded_count}
                        </td>
                        <td
                          className={`whitespace-nowrap py-2 text-right tabular-nums ${
                            (c.grade_completion_rate ?? 0) < target
                              ? 'text-amber-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {fmtPct(c.grade_completion_rate)}
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={hasFaculty ? 7 : 6} className="bg-slate-50/60 px-3 py-2">
                            <CourseClassRows
                              classes={classes.filter((k) => k.course_code === c.course_code)}
                              passLine={passLine}
                              target={target}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              {formatNumber(current * PAGE_SIZE + 1)}–
              {formatNumber(Math.min(rows.length, (current + 1) * PAGE_SIZE))} /{' '}
              {formatNumber(rows.length)} học phần
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded border px-2 py-1 disabled:opacity-40"
                disabled={current === 0}
                onClick={() => setPage(current - 1)}
              >
                Trước
              </button>
              <button
                type="button"
                className="rounded border px-2 py-1 disabled:opacity-40"
                disabled={current >= pages - 1}
                onClick={() => setPage(current + 1)}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}

export function AcademicOverview() {
  const [periodKey, setPeriodKey] = useState('')
  const [selectedCourse, setSelectedCourse] = useState('')
  const [faculty, setFaculty] = useState('')
  const [yearFilter, semesterFilter] = periodKey ? periodKey.split('|') : [undefined, undefined]

  const resultsQuery = useQuery({
    queryKey: ['manager', 'course-results', periodKey],
    queryFn: () =>
      API_ManagerCourseResults({ academic_year: yearFilter, semester_code: semesterFilter }),
    placeholderData: (prev) => prev,
  })
  const data = resultsQuery.data
  const period = data?.period ?? null

  const dashboardQuery = useQuery({
    queryKey: ['manager', 'dashboard', 'academic', period?.academic_year, period?.semester_code],
    queryFn: () =>
      API_ManagerDashboard({
        domain: 'academic',
        ...(period
          ? { academic_year: period.academic_year, semester_code: period.semester_code }
          : {}),
      }),
    enabled: resultsQuery.isSuccess,
    retry: false,
  })
  const qualityQuery = useQuery({
    queryKey: ['manager', 'quality', 'datasets', 'academic'],
    queryFn: () => API_ManagerQualityDatasets({ domain: 'academic' }),
    retry: false,
  })
  const issueStatsQuery = useQuery({
    queryKey: ['manager', 'issues', 'stats', 'academic'],
    queryFn: () => API_ManagerIssueStats({ domain: 'academic' }),
    retry: false,
  })

  const allCourses = useMemo(() => data?.courses ?? [], [data])
  const faculties = data?.faculties ?? []
  // Khoa của sinh viên: chỉ để vẽ biểu đồ, không dùng lọc học phần (học phần chưa có khoa).
  const byStudent = data?.faculty_basis === 'student'
  const facultyName = faculties.find((f) => f.faculty_code === faculty)?.faculty_name
  // Chọn khoa ở biểu đồ hoặc bảng thì các khối học phần chỉ xét học phần của khoa đó.
  const courses = faculty ? allCourses.filter((c) => c.faculty_code === faculty) : allCourses
  const summary = data?.summary ?? null
  const threshold = data?.alert_failure_rate ?? 25
  const passLine = 100 - threshold
  const target = data?.completion_target ?? 90

  const attention = courses
    .filter((c) => c.failed_count > 0)
    .sort((a, b) => (passRate(a) ?? 100) - (passRate(b) ?? 100))
  const focusCourse =
    allCourses.find((c) => c.course_code === selectedCourse) ?? attention[0] ?? courses[0]
  const focusClasses = (data?.classes ?? []).filter(
    (c) => c.course_code === focusCourse?.course_code
  )
  const lagging = courses
    .filter((c) => c.grade_completion_rate != null && c.grade_completion_rate < target)
    .sort((a, b) => (a.grade_completion_rate ?? 0) - (b.grade_completion_rate ?? 0))
  const componentRows = courses
    .filter((c) => c.avg_midterm_score != null && c.avg_final_score != null)
    .map((c) => ({ c, gap: (c.avg_final_score ?? 0) - (c.avg_midterm_score ?? 0) }))
    .sort((a, b) => a.gap - b.gap)
  const distributionChart = buildDistributionChart(courses, passLine)
  const facultyChart = faculties.length ? buildFacultyChart(faculties, passLine, !byStudent) : null
  const scaleChart = buildScaleChart(courses)
  const studentFacultyChart = buildStudentFacultyChart(
    dashboardQuery.data?.charts.find((c) => c.chart_id === 'students_by_faculty')?.items ?? []
  )
  const overallPass =
    summary?.failure_rate == null ? null : Math.round((100 - summary.failure_rate) * 10) / 10
  const delta = failureDelta(summary, data?.previous_summary ?? null, data?.previous_period?.label)
  const metrics = dashboardQuery.data?.metrics
  const activeStudents = metric(metrics, 'active_students')
  const totalClasses = metric(metrics, 'total_classes')
  const openIssues = issueStatsQuery.data?.assigned ?? null
  const badDatasets = (qualityQuery.data?.items ?? []).filter((i) => i.open_issues > 0).length

  const todo = [
    {
      label: `Học phần có tỷ lệ đạt dưới ${fmtPct(passLine)}`,
      count: summary?.courses_above_alert ?? null,
      unit: 'học phần',
      href: askHref('Học phần nào cần ưu tiên rà soát?'),
    },
    {
      label: `Học phần nhập điểm chưa đủ ${fmtPct(target)}`,
      count: summary?.courses_below_completion_target ?? null,
      unit: 'học phần',
      href: '/manager/academic/grades',
    },
    {
      label: 'Yêu cầu hiệu chỉnh dữ liệu đang mở',
      count: openIssues,
      unit: 'yêu cầu',
      href: '/manager/issues',
    },
    {
      label: 'Bộ dữ liệu có lỗi chất lượng',
      count: qualityQuery.data ? badDatasets : null,
      unit: 'bộ',
      href: '/manager/supervision',
    },
  ]
  const pendingTodo = todo.filter((t) => (t.count ?? 0) > 0)

  return (
    <div className="space-y-4" data-testid="academic-overview">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          icon={<LayoutDashboard />}
          title="Tổng quan đào tạo"
          description="Học phần nào cần rà soát, lớp nào bất thường, điểm đã nhập đủ chưa"
        />
        {data && (
          <PeriodSelect
            periods={data.periods}
            value={period ? `${period.academic_year}|${period.semester_code}` : ''}
            onChange={(key) => {
              setPeriodKey(key)
              setSelectedCourse('')
              setFaculty('')
            }}
          />
        )}
      </div>

      {resultsQuery.isPending ? (
        <div className="space-y-4">
          <KpiStripSkeleton label="Đang tải kết quả học tập" />
          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard loading className="lg:col-span-2" />
            <ChartCard loading />
          </div>
        </div>
      ) : resultsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(resultsQuery.error, 'Không thể tải kết quả học tập.')}
          onRetry={() => void resultsQuery.refetch()}
        />
      ) : !summary || !period ? (
        <Muted>
          Chưa có kết quả học tập đã công bố. Khi điểm được nhập và công bố, trang này sẽ cho biết
          học phần nào cần rà soát.
        </Muted>
      ) : (
        <div aria-busy={resultsQuery.isFetching} className="space-y-4">
          <div
            role="group"
            aria-label="Chỉ số chính"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <KpiCard
              label="Sinh viên đang học"
              icon={<Users className="size-4" />}
              accent="blue"
              loading={dashboardQuery.isPending}
              value={activeStudents?.value != null ? formatNumber(activeStudents.value) : '—'}
              context={`${formatNumber(summary.total_enrollments)} lượt đăng ký · ${period.label}`}
            />
            <KpiCard
              label="Học phần mở trong kỳ"
              icon={<BookOpen className="size-4" />}
              accent="violet"
              value={formatNumber(summary.course_count)}
              context={
                totalClasses?.value
                  ? `${formatNumber(totalClasses.value)} lớp • TB ${(
                      Math.round((summary.total_enrollments * 10) / totalClasses.value) / 10
                    ).toLocaleString('vi-VN')} SV/lớp`
                  : `${formatNumber(summary.total_enrollments)} lượt đăng ký`
              }
            />
            <KpiCard
              label="Tỷ lệ đạt"
              icon={<GraduationCap className="size-4" />}
              accent="green"
              value={fmtPct(overallPass)}
              tone={
                (summary.failure_rate ?? 0) >= threshold ? 'bad' : delta?.worse ? 'warn' : 'neutral'
              }
              context={
                delta?.text ??
                `${formatNumber(summary.graded_count - summary.failed_count)}/${formatNumber(summary.graded_count)} lượt đạt`
              }
            />
            <KpiCard
              label="Học phần cần rà soát"
              icon={<SearchCheck className="size-4" />}
              accent="amber"
              value={formatNumber(summary.courses_above_alert)}
              tone={summary.courses_above_alert > 0 ? 'bad' : 'neutral'}
              context={`trên ${formatNumber(summary.course_count)} học phần • đạt dưới ${fmtPct(passLine)}`}
            />
            <KpiCard
              label="Tiến độ nhập điểm"
              icon={<ClipboardCheck className="size-4" />}
              accent="rose"
              value={fmtPct(summary.grade_completion_rate)}
              tone={(summary.grade_completion_rate ?? 0) < target ? 'warn' : 'neutral'}
              context={
                summary.pending_count > 0
                  ? `còn ${formatNumber(summary.pending_count)} lượt chưa có điểm • mục tiêu ${fmtPct(target)}`
                  : `đã nhập đủ • mục tiêu ${fmtPct(target)}`
              }
            />
          </div>

          {faculty && (
            <div className="flex items-center gap-2 text-sm" data-testid="faculty-filter">
              <span className="text-slate-600">Đang xem học phần của</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#BE123C]/30 bg-[#BE123C]/5 px-2.5 py-0.5 font-medium text-[#BE123C]">
                {facultyName ?? faculty}
                <button
                  type="button"
                  aria-label="Bỏ lọc khoa"
                  className="rounded-full hover:bg-[#BE123C]/10"
                  onClick={() => setFaculty('')}
                >
                  <X className="size-3.5" />
                </button>
              </span>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <Card
              className="lg:col-span-2"
              title="Học phần nào cần rà soát?"
              subtitle={`Phân bố ${formatNumber(courses.length)} học phần theo tỷ lệ đạt · ${period.label}`}
              right={<AskAiLink question="Học phần nào cần ưu tiên rà soát?" />}
            >
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <DecisionChartView
                  variant="columns"
                  palette="rose"
                  chart={distributionChart}
                  showCaption={false}
                  minBars={1}
                />
                <div className="min-w-0">
                  <h3 className="mb-2 text-xs font-semibold text-slate-600">
                    Học phần có sinh viên không đạt
                  </h3>
                  {attention.length === 0 ? (
                    <GoodNews testId="attention-clear">
                      Không học phần nào có sinh viên không đạt.
                    </GoodNews>
                  ) : (
                    <>
                      <ul className="divide-y divide-slate-100" data-testid="attention-list">
                        {attention.slice(0, TOP_N).map((c) => {
                          const rate = passRate(c) ?? 0
                          const danger = rate < passLine
                          return (
                            <li key={c.course_code}>
                              <button
                                type="button"
                                onClick={() => setSelectedCourse(c.course_code)}
                                className={`flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-[#BE123C] ${
                                  focusCourse?.course_code === c.course_code ? 'font-semibold' : ''
                                }`}
                              >
                                <span
                                  className="min-w-0 truncate text-slate-700"
                                  title={courseName(c)}
                                >
                                  {courseName(c)}
                                </span>
                                <span
                                  className={`shrink-0 tabular-nums ${danger ? 'font-semibold text-rose-700' : 'text-amber-700'}`}
                                >
                                  {fmtPct(rate)} · {c.failed_count} trượt
                                </span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                      <MoreLink hidden={attention.length - TOP_N} />
                    </>
                  )}
                </div>
              </div>
            </Card>

            <Card
              title="Việc cần xử lý"
              subtitle={pendingTodo.length ? `${pendingTodo.length} việc đang chờ` : undefined}
            >
              {pendingTodo.length === 0 && todo.every((t) => t.count != null) ? (
                <GoodNews testId="todo-clear">Không có việc nào cần xử lý lúc này.</GoodNews>
              ) : (
                <ul className="divide-y divide-slate-100" data-testid="todo-list">
                  {todo.map((item) => {
                    const active = (item.count ?? 0) > 0
                    return (
                      <li key={item.label}>
                        <Link
                          href={item.href}
                          className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-[#BE123C]"
                        >
                          <span className="flex items-center gap-2 text-slate-700">
                            {active ? (
                              <AlertCircle
                                className="size-4 shrink-0 text-rose-600"
                                aria-hidden="true"
                              />
                            ) : (
                              <CheckCircle2
                                className="size-4 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                            )}
                            {item.label}
                          </span>
                          <span
                            className={
                              active
                                ? 'shrink-0 font-semibold tabular-nums text-rose-700'
                                : 'shrink-0 text-xs text-slate-500'
                            }
                          >
                            {item.count == null
                              ? '—'
                              : active
                                ? `${item.count} ${item.unit}`
                                : 'Không có'}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card
              title="Khoa nào có tỷ lệ đạt thấp?"
              subtitle={
                byStudent ? 'Tỷ lệ lượt đạt theo khoa của sinh viên' : 'Tỷ lệ lượt đạt theo khoa'
              }
            >
              {facultyChart ? (
                <div className="space-y-2">
                  <DecisionChartView
                    variant="columns"
                    palette="rose"
                    chart={facultyChart}
                    showCaption={false}
                    minBars={1}
                    onBarClick={
                      byStudent
                        ? undefined
                        : (label) =>
                            setFaculty(
                              faculties.find((f) => f.faculty_name === label)?.faculty_code ?? ''
                            )
                    }
                    selectedLabel={byStudent ? undefined : facultyName}
                  />
                  {byStudent && (
                    <p className="text-xs text-slate-500">
                      Học phần chưa gắn khoa trong khung chương trình, nên tỷ lệ tính theo khoa của
                      sinh viên.
                    </p>
                  )}
                  {!byStudent && (data?.unmapped_course_count ?? 0) > 0 && (
                    <p className="text-xs text-slate-500">
                      {data?.unmapped_course_count} học phần chưa gắn khoa nên không tính vào biểu
                      đồ này.
                    </p>
                  )}
                </div>
              ) : (
                <Muted>
                  Học phần chưa được gắn với khoa trong chương trình đào tạo, nên chưa xem được theo
                  khoa.
                </Muted>
              )}
            </Card>

            <Card
              title="Lớp nào có tỷ lệ đạt thấp?"
              subtitle={focusCourse ? courseName(focusCourse) : undefined}
            >
              {!focusCourse || focusClasses.length === 0 ? (
                <Muted>Chưa có số liệu theo lớp cho học phần này.</Muted>
              ) : (
                <DecisionChartView
                  variant="columns"
                  palette="rose"
                  chart={buildClassChart(focusClasses, focusCourse)}
                  showCaption={false}
                  minBars={1}
                />
              )}
              <p className="mt-2 text-xs text-slate-500">
                Chọn học phần ở danh sách bên trên hoặc ở bảng Tất cả học phần.
              </p>
            </Card>

            <Card
              title="Giảng viên đã nhập đủ điểm chưa?"
              subtitle={`Học phần nhập điểm chưa đủ ${fmtPct(target)}`}
            >
              {lagging.length === 0 ? (
                <GoodNews testId="grades-complete">
                  Cả {formatNumber(courses.length)} học phần đã nhập đủ điểm.
                </GoodNews>
              ) : (
                <>
                  <ul className="space-y-2.5" data-testid="completion-list">
                    {lagging.slice(0, TOP_N).map((c) => {
                      const rate = c.grade_completion_rate ?? 0
                      return (
                        <li key={c.course_code} className="space-y-1">
                          <div className="flex justify-between gap-2 text-sm">
                            <span className="truncate text-slate-700" title={courseName(c)}>
                              {courseName(c)}
                            </span>
                            <span className="shrink-0 font-semibold text-amber-700">
                              {fmtPct(rate)}
                              {c.pending_count > 0 ? ` · thiếu ${c.pending_count} lượt` : ''}
                            </span>
                          </div>
                          <div className="relative h-2 rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-gradient-to-r from-amber-300 to-amber-500"
                              style={{ width: `${Math.min(100, rate)}%` }}
                            />
                            <div
                              className="absolute -top-0.5 h-3 w-px bg-slate-400"
                              style={{ left: `${target}%` }}
                              title={`Mục tiêu ${fmtPct(target)}`}
                            />
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  <MoreLink hidden={lagging.length - TOP_N} />
                </>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card
              className="lg:col-span-2"
              title="Học phần nào đông sinh viên nhất?"
              subtitle={`${TOP_N} học phần đông nhất · ${period.label}`}
            >
              {scaleChart ? (
                <DecisionChartView
                  variant="columns"
                  palette="rose"
                  chart={scaleChart}
                  showCaption={false}
                />
              ) : (
                <Muted>Chưa có số liệu đăng ký học phần.</Muted>
              )}
            </Card>
            <Card
              title="Sinh viên phân bổ theo khoa ra sao?"
              subtitle="Sinh viên đang học theo khoa"
            >
              {studentFacultyChart ? (
                <DecisionChartView
                  variant="columns"
                  palette="rose"
                  chart={studentFacultyChart}
                  showCaption={false}
                  minBars={1}
                />
              ) : (
                <Muted>Chưa có số liệu sinh viên theo khoa.</Muted>
              )}
            </Card>
          </div>

          <Card
            title="Sinh viên yếu từ giữa kỳ hay chỉ trượt ở cuối kỳ?"
            subtitle="Học phần có điểm cuối kỳ giảm nhiều nhất so với giữa kỳ (thang 10)"
            right={
              focusCourse ? (
                <AskAiLink
                  question={`Vì sao học phần ${focusCourse.course_code} có tỷ lệ không đạt cao?`}
                />
              ) : undefined
            }
          >
            {componentRows.length === 0 ? (
              <Muted>
                Dữ liệu đã công bố chưa có điểm giữa kỳ và cuối kỳ, nên chưa so sánh được. Khi phòng
                nhập điểm thành phần, phần này sẽ cho biết học phần nào sinh viên giảm điểm mạnh ở
                cuối kỳ.
              </Muted>
            ) : (
              <>
                <table className="w-full text-sm" data-testid="component-table">
                  <thead className="text-left text-xs text-slate-500">
                    <tr>
                      <th className="pb-2 font-medium">Học phần</th>
                      <th className="pb-2 text-right font-medium">Giữa kỳ</th>
                      <th className="pb-2 text-right font-medium">Cuối kỳ</th>
                      <th className="pb-2 text-right font-medium">Thay đổi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {componentRows.slice(0, TOP_N).map(({ c, gap }) => (
                      <tr key={c.course_code}>
                        <td className="py-2 text-slate-700">{courseName(c)}</td>
                        <td className="py-2 text-right tabular-nums">
                          {fmtScore(c.avg_midterm_score)}
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          {fmtScore(c.avg_final_score)}
                        </td>
                        <td
                          className={`py-2 text-right font-semibold tabular-nums ${gap <= -1 ? 'text-rose-700' : gap >= 1 ? 'text-emerald-700' : 'text-slate-600'}`}
                        >
                          {gap > 0 ? '▲' : gap < 0 ? '▼' : ''}{' '}
                          {fmtScore(Math.abs(Math.round(gap * 100) / 100))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <MoreLink hidden={componentRows.length - TOP_N} />
              </>
            )}
          </Card>

          <AllCoursesTable
            courses={allCourses}
            classes={data?.classes ?? []}
            faculties={byStudent ? [] : faculties}
            faculty={faculty}
            onFacultyChange={setFaculty}
            onSelectCourse={setSelectedCourse}
            target={target}
            passLine={passLine}
          />

          <p className="text-xs text-slate-500">
            Số liệu đã công bố
            {data?.published_at ? ` ngày ${formatDateTime(data?.published_at)}` : ''}; cùng nguồn
            với câu trả lời của trợ lý AI. Mức cảnh báo {fmtPct(passLine)} và mục tiêu{' '}
            {fmtPct(target)} đang ở mức thử nghiệm.
          </p>
        </div>
      )}
    </div>
  )
}
