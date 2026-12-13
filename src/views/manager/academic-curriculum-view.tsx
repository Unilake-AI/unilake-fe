'use client'

import { useMemo, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { AlertCircle, BookMarked, BookOpen, Layers, Search, Users } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerCurriculum } from '@/api/manager/analytics'
import type { CurriculumProgramItem } from '@/api/manager/analytics'
import { DecisionChartView } from '@/components/ai/decision-chart'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiCard, KpiCardGrid } from '@/components/page/kpi-card'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'
import type { DecisionChart } from '@/types/ai'

const TOP_N = 10
const PAGE_SIZE = 20

const DEGREE_LABELS: Record<string, string> = {
  BACHELOR: 'Đại học',
  ENGINEER: 'Kỹ sư',
  MASTER: 'Thạc sĩ',
  DOCTOR: 'Tiến sĩ',
  PHD: 'Tiến sĩ',
  COLLEGE: 'Cao đẳng',
}

export function degreeLabel(level?: string | null): string {
  if (!level) return '—'
  return DEGREE_LABELS[level.toUpperCase()] ?? level
}

/** Chương trình đông sinh viên nhất; chương trình chưa có sinh viên nói riêng ở câu kết luận. */
export function buildProgramChart(programs: CurriculumProgramItem[]): DecisionChart | null {
  const withStudents = programs
    .filter((p) => p.student_count > 0)
    .sort(
      (a, b) => b.student_count - a.student_count || a.program_name.localeCompare(b.program_name)
    )
  if (withStudents.length === 0) return null
  const top = withStudents.slice(0, TOP_N)
  const counts = withStudents.map((p) => p.student_count)
  const max = Math.max(...counts)
  const min = Math.min(...counts)
  const empty = programs.length - withStudents.length
  const first = withStudents[0]!
  const lead =
    max === min
      ? `${withStudents.length} chương trình có sinh viên, mỗi chương trình ${formatNumber(max)} sinh viên.`
      : `Đông nhất là ${first.program_name} với ${formatNumber(first.student_count)} sinh viên.`
  const rest = withStudents.length - top.length
  return {
    title: 'Sinh viên theo chương trình',
    takeaway:
      lead +
      (empty ? ` ${empty}/${programs.length} chương trình chưa có sinh viên nào.` : '') +
      (rest > 0 ? ` Hiển thị ${top.length} chương trình đông nhất.` : ''),
    unit: '',
    bars: top.map((p) => ({
      label: p.program_name,
      value: p.student_count,
      display: formatNumber(p.student_count),
      note: `${p.program_code} · ${p.faculty_name ?? 'chưa rõ khoa'}`,
      tone: 'focus' as const,
    })),
  }
}

export function buildFacultyChart(programs: CurriculumProgramItem[]): DecisionChart | null {
  const byFaculty = new Map<string, { programs: number; withStudents: number; students: number }>()
  for (const p of programs) {
    const key = p.faculty_name ?? 'Chưa rõ khoa'
    const row = byFaculty.get(key) ?? { programs: 0, withStudents: 0, students: 0 }
    row.programs += 1
    row.withStudents += p.student_count > 0 ? 1 : 0
    row.students += p.student_count
    byFaculty.set(key, row)
  }
  const rows = [...byFaculty.entries()].sort((a, b) => b[1].programs - a[1].programs)
  if (rows.length === 0) return null
  const idle = rows.filter(([, r]) => r.withStudents === 0)
  return {
    title: 'Chương trình theo khoa',
    takeaway: idle.length
      ? `${idle.length}/${rows.length} khoa có chương trình nhưng chưa có sinh viên: ${idle
          .slice(0, 3)
          .map(([name]) => name)
          .join(', ')}${idle.length > 3 ? '…' : ''}.`
      : `Cả ${rows.length} khoa đều có chương trình đang có sinh viên.`,
    unit: '',
    bars: rows.slice(0, TOP_N).map(([name, r]) => ({
      label: name,
      value: r.programs,
      display: `${r.programs} CT`,
      note: `${r.withStudents}/${r.programs} chương trình có sinh viên · ${formatNumber(r.students)} sinh viên`,
      tone: r.withStudents === 0 ? ('warning' as const) : ('focus' as const),
    })),
    legend: { focus: 'Có sinh viên', warning: 'Chưa có sinh viên' },
  }
}

/** Trang Chương trình đào tạo: chương trình nào đang đào tạo, khung chương trình đã đủ học phần chưa. */
export function AcademicCurriculumView() {
  const [search, setSearch] = useState('')
  const [faculty, setFaculty] = useState('')
  const [onlyWithStudents, setOnlyWithStudents] = useState(false)
  const [page, setPage] = useState(0)
  const query = useQuery({ queryKey: ['manager', 'curriculum'], queryFn: API_ManagerCurriculum })
  const data = query.data
  const programs = useMemo(() => data?.programs ?? [], [data])
  const faculties = useMemo(
    () => [...new Set(programs.map((p) => p.faculty_name).filter((f): f is string => !!f))].sort(),
    [programs]
  )
  const filtered = programs.filter((p) => {
    const q = search.trim().toLowerCase()
    return (
      (!faculty || p.faculty_name === faculty) &&
      (!onlyWithStudents || p.student_count > 0) &&
      (!q || `${p.program_name} ${p.program_code} ${p.major_name ?? ''}`.toLowerCase().includes(q))
    )
  })
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const s = data?.summary
  const programChart = buildProgramChart(programs)
  const facultyChart = buildFacultyChart(programs)

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<BookOpen />}
        title="Chương trình đào tạo"
        description="Chương trình nào đang đào tạo, khung chương trình đã đủ học phần và tín chỉ chưa."
      />

      {query.isPending ? (
        <LoadingState label="Đang tải chương trình đào tạo…" />
      ) : query.isError ? (
        <ErrorState
          message={getApiErrorMessage(query.error, 'Không tải được chương trình đào tạo.')}
          onRetry={() => void query.refetch()}
        />
      ) : !s || s.program_count === 0 ? (
        <EmptyState title="Chưa có chương trình đào tạo nào trong phạm vi quản lý" />
      ) : (
        <>
          <KpiCardGrid label="Chỉ số chương trình đào tạo" columns={4}>
            <KpiCard
              label="Chương trình đào tạo"
              icon={<BookMarked className="size-4" />}
              accent="brand"
              value={formatNumber(s.program_count)}
              context={`${formatNumber(s.programs_with_students)} chương trình có sinh viên`}
            />
            <KpiCard
              label="Khung chương trình"
              icon={<Layers className="size-4" />}
              accent="brand-dark"
              value={formatNumber(s.curriculum_count)}
              tone={s.curricula_without_courses ? 'bad' : 'neutral'}
              context={
                s.curricula_without_courses
                  ? `${formatNumber(s.curricula_without_courses)} khung chưa có học phần nào`
                  : 'tất cả khung đã có học phần'
              }
            />
            <KpiCard
              label="Học phần trong danh mục"
              icon={<BookOpen className="size-4" />}
              accent="amber"
              value={formatNumber(s.course_count)}
              tone={s.courses_without_curriculum ? 'warn' : 'neutral'}
              context={
                s.courses_without_curriculum
                  ? `${formatNumber(s.courses_without_curriculum)} học phần chưa thuộc khung nào`
                  : 'tất cả đã thuộc ít nhất một khung'
              }
            />
            <KpiCard
              label="Sinh viên theo học"
              icon={<Users className="size-4" />}
              accent="green"
              value={formatNumber(s.student_count)}
              context={`trong ${formatNumber(s.programs_with_students)}/${formatNumber(s.program_count)} chương trình`}
            />
          </KpiCardGrid>

          {(s.curricula_without_courses > 0 || s.courses_without_curriculum > 0) && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              data-testid="curriculum-gap"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p>
                {s.curricula_without_courses > 0 && (
                  <>
                    {formatNumber(s.curricula_without_courses)}/{formatNumber(s.curriculum_count)}{' '}
                    khung chương trình chưa có học phần, nên chưa xem được số tín chỉ và cơ cấu bắt
                    buộc / tự chọn.{' '}
                  </>
                )}
                {s.courses_without_curriculum > 0 && (
                  <>
                    {formatNumber(s.courses_without_curriculum)} học phần chưa thuộc khung nào, nên
                    số liệu theo khoa ở trang Kết quả học tập còn trống.{' '}
                  </>
                )}
                <Link
                  href="/manager/supervision?tab=checks"
                  className="font-semibold text-[#BE123C] hover:underline"
                >
                  Xem chỗ thiếu
                </Link>
              </p>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title="Sinh viên theo chương trình đào tạo"
              subtitle="Số sinh viên đang theo học mỗi chương trình"
            >
              {programChart ? (
                <DecisionChartView variant="columns" chart={programChart} minBars={1} />
              ) : (
                <EmptyState title="Chưa có sinh viên theo học chương trình nào" />
              )}
            </Card>
            <Card
              title="Chương trình đào tạo theo khoa"
              subtitle="Số chương trình của mỗi khoa, gồm chương trình chưa có sinh viên"
            >
              {facultyChart ? (
                <DecisionChartView variant="columns" chart={facultyChart} minBars={1} />
              ) : (
                <EmptyState title="Chưa có số liệu theo khoa" />
              )}
            </Card>
          </div>

          <Card
            title="Tất cả chương trình"
            subtitle="Khung đang áp dụng là phiên bản còn hiệu lực mới nhất"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    aria-label="Tìm chương trình"
                    placeholder="Tìm tên, mã chương trình, ngành…"
                    className={cn(filterControlClassName, 'w-64 pl-8')}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(0)
                    }}
                  />
                </div>
                {faculties.length > 1 && (
                  <select
                    aria-label="Khoa"
                    className={filterControlClassName}
                    value={faculty}
                    onChange={(e) => {
                      setFaculty(e.target.value)
                      setPage(0)
                    }}
                  >
                    <option value="">Tất cả khoa</option>
                    {faculties.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                )}
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    className="accent-[#BE123C]"
                    checked={onlyWithStudents}
                    onChange={(e) => {
                      setOnlyWithStudents(e.target.checked)
                      setPage(0)
                    }}
                  />
                  Chỉ chương trình có sinh viên
                </label>
                <span className="ml-auto text-xs text-slate-500">
                  {formatNumber(filtered.length)} chương trình
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="programs-table">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Chương trình</th>
                      <th className="px-3 py-2.5 font-semibold">Khoa</th>
                      <th className="px-3 py-2.5 font-semibold">Bậc · Thời gian</th>
                      <th className="px-3 py-2.5 font-semibold">Khung áp dụng</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Học phần</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Tín chỉ</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Sinh viên</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pageRows.map((p) => (
                      <tr key={p.program_code}>
                        <td className="px-3 py-2">
                          <span className="font-medium text-[#172033]">{p.program_name}</span>
                          <span className="ml-1.5 text-xs text-slate-500">{p.program_code}</span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{p.faculty_name ?? '—'}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {degreeLabel(p.degree_level)}
                          {p.duration_years != null
                            ? ` · ${p.duration_years.toLocaleString('vi-VN')} năm`
                            : ''}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {p.current_curriculum ?? <span className="text-amber-700">Chưa có</span>}
                          {p.curriculum_count > 1 && (
                            <span className="ml-1 text-xs text-slate-500">
                              ({p.curriculum_count} phiên bản)
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {p.course_count ? (
                            <>
                              {formatNumber(p.course_count)}
                              <span className="ml-1 text-xs text-slate-500">
                                ({formatNumber(p.required_course_count)} bắt buộc)
                              </span>
                            </>
                          ) : (
                            <span className="text-amber-700">Chưa có</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {p.total_credits ? formatNumber(p.total_credits) : '—'}
                        </td>
                        <td
                          className={cn(
                            'px-3 py-2 text-right tabular-nums',
                            p.student_count ? 'text-[#172033]' : 'text-slate-400'
                          )}
                        >
                          {formatNumber(p.student_count)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filtered.length === 0 && (
                  <p className="px-3 py-4 text-sm text-slate-500">
                    Không có chương trình khớp bộ lọc.
                  </p>
                )}
              </div>
              {filtered.length > PAGE_SIZE && (
                <div className="flex items-center justify-end gap-2 text-xs text-slate-500">
                  Trang {page + 1}/{Math.ceil(filtered.length / PAGE_SIZE)}
                  <button
                    type="button"
                    className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-50"
                    disabled={page === 0}
                    onClick={() => setPage(page - 1)}
                  >
                    Trang trước
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-50"
                    disabled={(page + 1) * PAGE_SIZE >= filtered.length}
                    onClick={() => setPage(page + 1)}
                  >
                    Trang sau
                  </button>
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
