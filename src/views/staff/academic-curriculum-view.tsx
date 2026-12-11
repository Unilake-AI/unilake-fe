'use client'

/**
 * Trang "Chương trình đào tạo" của nhân viên Đào tạo: khung chương trình đã đủ học phần chưa.
 *
 * Thứ tự trên trang:
 *   1. Cảnh báo: chương trình có khung trống, đăng ký học phần ngoài khung.
 *   2. Bốn ô chỉ số; bấm "Khung có học phần" để chỉ xem chương trình còn trống.
 *   3. Biểu đồ/danh sách: mỗi chương trình một thanh số học phần trong khung (nhóm theo khoa),
 *      kèm tổng tín chỉ và số sinh viên. Khung trống ghi chữ đỏ "Chưa có học phần".
 *      Bấm chương trình để mở khung theo học kỳ (trang chi tiết chương trình).
 *      Ô "Tìm học phần" chỉ giữ các chương trình có học phần đó trong khung (thay cho tab danh mục
 *      học phần cũ: lớp, điểm của học phần đã có ở Tổ chức giảng dạy và Kết quả học tập).
 *
 * Số liệu lấy từ /staff/academic/curriculum/summary.
 */

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { BookOpen, ChevronRight, GitCompareArrows, Layers, ListChecks, Search } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_StaffCurriculumSummary } from '@/api/staff/academic-summaries'
import type {
  CourseInCurricula,
  CurriculumSummary,
  ProgramCurriculum,
} from '@/api/staff/academic-summaries'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { StaffContextGate } from './staff-context-gate'
import {
  AlertButton,
  AlertList,
  Conclusion,
  Kpi,
  KpiRow,
  RED_LINK,
  RED_TEXT,
  UploadLink,
} from './staff-page-parts'
import { uploadHref } from './staff-workboard'

export function AcademicCurriculumView() {
  return <StaffContextGate>{() => <CurriculumWorkspace />}</StaffContextGate>
}

function CurriculumWorkspace() {
  const [onlyEmpty, setOnlyEmpty] = useState(false)
  const summary = useQuery({
    queryKey: ['staff-curriculum-summary'],
    queryFn: API_StaffCurriculumSummary,
  })
  const data = summary.data
  const upload = uploadHref(data?.curriculum_dataset_id ?? undefined)

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<BookOpen />}
        title="Chương trình đào tạo"
        description="Kiểm tra khung chương trình của từng ngành đã đủ học phần chưa."
        actions={<UploadLink href={upload} label="Nạp khung chương trình" />}
      />
      {summary.isPending ? (
        <LoadingState label="Đang tổng hợp khung chương trình…" />
      ) : summary.isError ? (
        <ErrorState
          message={getApiErrorMessage(summary.error, 'Không tải được tóm tắt chương trình.')}
          onRetry={() => void summary.refetch()}
        />
      ) : (
        <>
          <AlertList
            testId="curriculum-alerts"
            items={data!.gaps.map((gap) => ({
              key: gap.key,
              text: gap.text,
              action: gap.action,
              buttons:
                gap.key === 'empty_curricula' ? (
                  <>
                    <button
                      type="button"
                      className={RED_LINK}
                      onClick={() => {
                        setOnlyEmpty(true)
                      }}
                    >
                      Xem {formatNumber(gap.count)} chương trình này
                    </button>
                    <AlertButton href={upload}>Nạp khung chương trình</AlertButton>
                  </>
                ) : undefined,
            }))}
          />
          <CurriculumKpis
            data={data!}
            onlyEmpty={onlyEmpty}
            onEmpty={() => {
              setOnlyEmpty(!onlyEmpty)
            }}
          />
          <ProgramChart data={data!} onlyEmpty={onlyEmpty} onOnlyEmpty={setOnlyEmpty} />
        </>
      )}
    </div>
  )
}

function CurriculumKpis({
  data,
  onlyEmpty,
  onEmpty,
}: {
  data: CurriculumSummary
  onlyEmpty: boolean
  onEmpty: () => void
}) {
  const total = data.programs.length
  const empty = total - data.programs_with_courses
  return (
    <KpiRow label="Chỉ số chương trình đào tạo">
      <Kpi
        label="Chương trình"
        value={formatNumber(total)}
        context={`${formatNumber(data.faculties)} khoa · ${formatNumber(data.curricula)} khung`}
        icon={<BookOpen className="size-4" />}
      />
      <Kpi
        label="Khung có học phần"
        value={`${formatNumber(data.programs_with_courses)}/${formatNumber(total)}`}
        context={
          empty
            ? `${formatNumber(empty)} chương trình còn trống · bấm để lọc`
            : 'mọi chương trình đã có học phần'
        }
        icon={<Layers className="size-4" />}
        bad={empty > 0}
        active={onlyEmpty}
        onClick={onEmpty}
      />
      <Kpi
        label="Học phần trong danh mục"
        value={formatNumber(data.catalog_courses)}
        context={
          data.unused_courses
            ? `${formatNumber(data.unused_courses)} học phần chưa thuộc khung nào`
            : 'tất cả đã thuộc ít nhất một khung'
        }
        icon={<ListChecks className="size-4" />}
        bad={data.unused_courses > 0}
      />
      <Kpi
        label="Đăng ký ngoài khung"
        value={data.outside_enrollments == null ? '—' : formatNumber(data.outside_enrollments)}
        context={
          data.outside_enrollments == null
            ? 'chưa kiểm tra được vì khung còn trống'
            : data.outside_enrollments
              ? 'lượt đăng ký học phần không có trong khung'
              : 'mọi lượt đăng ký đều đúng khung'
        }
        icon={<GitCompareArrows className="size-4" />}
        bad={Boolean(data.outside_enrollments)}
      />
    </KpiRow>
  )
}

export function curriculumConclusion(data: CurriculumSummary) {
  const total = data.programs.length
  if (!total) return { text: 'Chưa có chương trình đào tạo nào.', bad: true }
  if (!data.programs_with_courses)
    return {
      text: `Cả ${formatNumber(total)} khung đều trống; cần nạp tệp Khung chương trình trước khi kiểm tra đăng ký học phần.`,
      bad: true,
    }
  const empty = total - data.programs_with_courses
  const credits = data.programs.filter((p) => p.courses).map((p) => p.credits)
  const range = `${Math.min(...credits)}–${Math.max(...credits)} tín chỉ`
  return empty
    ? {
        text: `${formatNumber(data.programs_with_courses)}/${formatNumber(total)} chương trình đã có học phần (${range}); còn ${formatNumber(empty)} khung trống.`,
        bad: true,
      }
    : { text: `Mọi chương trình đã có học phần trong khung (${range}).`, bad: false }
}

function ProgramChart({
  data,
  onlyEmpty,
  onOnlyEmpty,
}: {
  data: CurriculumSummary
  onlyEmpty: boolean
  onOnlyEmpty: (value: boolean) => void
}) {
  const [faculty, setFaculty] = useState('')
  const [search, setSearch] = useState('')
  const [courseSearch, setCourseSearch] = useState('')
  const keyword = search.trim().toLocaleLowerCase('vi')
  const course = findCourses(data.courses ?? [], courseSearch)
  const faculties = [
    ...new Map(
      data.programs.map((p) => [p.faculty_code ?? '', p.faculty_name ?? 'Chưa phân khoa'] as const)
    ),
  ]
  const rows = data.programs.filter(
    (p) =>
      (!faculty || (p.faculty_code ?? '') === faculty) &&
      (!onlyEmpty || !p.courses) &&
      (!keyword ||
        `${p.program_code} ${p.program_name}`.toLocaleLowerCase('vi').includes(keyword)) &&
      (!course || course.placed.has(p.program_code))
  )
  const groups = new Map<string, ProgramCurriculum[]>()
  for (const p of rows) {
    const key = p.faculty_name ?? 'Chưa phân khoa'
    groups.set(key, [...(groups.get(key) ?? []), p])
  }
  const max = Math.max(1, ...data.programs.map((p) => p.courses))
  const conclusion = curriculumConclusion(data)

  return (
    <Card
      title="Số học phần trong khung của từng chương trình"
      subtitle="Bấm một chương trình để xem khung theo học kỳ."
    >
      <div className="space-y-3 p-4" data-testid="program-chart">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Khoa
            <select
              className={filterControlClassName}
              value={faculty}
              onChange={(event) => setFaculty(event.target.value)}
            >
              <option value="">Tất cả khoa</option>
              {faculties.map(([code, name]) => (
                <option key={code} value={code}>
                  {name} (
                  {formatNumber(
                    data.programs.filter((p) => (p.faculty_code ?? '') === code).length
                  )}
                  )
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-[220px] flex-1 gap-1 text-xs font-medium text-slate-600">
            Tìm chương trình
            <span className="relative">
              <Search
                className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                className={cn(filterControlClassName, 'w-full pl-8')}
                placeholder="Mã hoặc tên chương trình"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </span>
          </label>
          <label className="grid min-w-[220px] flex-1 gap-1 text-xs font-medium text-slate-600">
            Tìm học phần
            <span className="relative">
              <Search
                className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                className={cn(filterControlClassName, 'w-full pl-8')}
                placeholder="Mã hoặc tên học phần"
                value={courseSearch}
                onChange={(event) => setCourseSearch(event.target.value)}
              />
            </span>
          </label>
          <label className="flex items-center gap-2 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="accent-[#BE123C]"
              checked={onlyEmpty}
              onChange={(event) => onOnlyEmpty(event.target.checked)}
            />
            Chỉ chương trình chưa có học phần
          </label>
        </div>

        {course && (
          <p
            data-testid="course-search-result"
            className={cn(
              'rounded-lg border px-3 py-2 text-sm',
              course.text.bad
                ? 'border-rose-200 bg-rose-50 text-[#9F1239]'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            )}
          >
            {course.text.value}
          </p>
        )}
        {!rows.length ? (
          <EmptyState title="Không có chương trình khớp bộ lọc" />
        ) : (
          <div className="space-y-4">
            {[...groups].map(([name, programs]) => (
              <div key={name}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {name} · {formatNumber(programs.length)} chương trình
                </p>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {programs.map((p) => (
                    <li key={p.program_code}>
                      <Link
                        href={`/staff/academic/curriculum/${encodeURIComponent(p.program_code)}`}
                        className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)_auto_auto_auto] items-center gap-3 px-3 py-2 hover:bg-rose-50/40"
                        data-testid={`program-${p.program_code}`}
                      >
                        <span className="min-w-0">
                          <span className="block break-words text-sm font-medium text-[#172033]">
                            {p.program_name}
                          </span>
                          <span className="font-mono text-xs text-slate-500">{p.program_code}</span>
                          {course?.notes.get(p.program_code) && (
                            <span className="block text-xs text-slate-600">
                              Có {course.notes.get(p.program_code)}
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-2">
                          {p.courses ? (
                            <>
                              <span className="h-2.5 flex-1 overflow-hidden rounded bg-slate-100">
                                <span
                                  className="block h-full rounded bg-slate-400"
                                  style={{ width: `${(p.courses / max) * 100}%` }}
                                />
                              </span>
                              <span className="w-24 text-xs tabular-nums text-slate-700">
                                {formatNumber(p.courses)} học phần
                              </span>
                            </>
                          ) : (
                            <span className={cn('text-xs font-semibold', RED_TEXT)}>
                              Chưa có học phần
                            </span>
                          )}
                        </span>
                        <span className="w-20 text-right text-xs tabular-nums text-slate-600">
                          {p.courses ? `${formatNumber(p.credits)} tín chỉ` : '—'}
                        </span>
                        <span className="w-20 text-right text-xs tabular-nums text-slate-600">
                          {formatNumber(p.students)} SV
                        </span>
                        <ChevronRight className="size-4 text-slate-400" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <Conclusion bad={conclusion.bad}>{conclusion.text}</Conclusion>
      </div>
    </Card>
  )
}

/**
 * Ô "Tìm học phần": các học phần khớp từ khóa, chương trình có chúng trong khung, và câu trả lời
 * "học phần này nằm ở đâu". null khi ô trống.
 */
export function findCourses(courses: CourseInCurricula[], term: string) {
  const keyword = term.trim().toLocaleLowerCase('vi')
  if (!keyword) return null
  const matches = courses.filter((c) =>
    `${c.course_code} ${c.course_name}`.toLocaleLowerCase('vi').includes(keyword)
  )
  const placed = new Set(matches.flatMap((c) => c.placements.map((p) => p.program_code)))
  const notes = new Map<string, string>()
  for (const c of matches)
    for (const p of c.placements) {
      const label = `${c.course_code}${p.semester_no != null ? ` (học kỳ ${p.semester_no})` : ''}`
      notes.set(p.program_code, [notes.get(p.program_code), label].filter(Boolean).join(', '))
    }
  const only = matches.length === 1 ? matches[0] : null
  const text = !matches.length
    ? { value: `Không có học phần nào khớp “${term.trim()}”.`, bad: false }
    : only && !only.placements.length
      ? {
          value: `${only.course_code} · ${only.course_name} chưa nằm trong khung chương trình nào.`,
          bad: true,
        }
      : only
        ? {
            value: `${only.course_code} · ${only.course_name} (${formatNumber(only.credits)} tín chỉ) có trong ${formatNumber(placed.size)} chương trình.`,
            bad: false,
          }
        : {
            value: `${formatNumber(matches.length)} học phần khớp, có trong ${formatNumber(placed.size)} chương trình.`,
            bad: false,
          }
  return { matches, placed, notes, text }
}
