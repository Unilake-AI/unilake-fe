'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Upload } from 'lucide-react'

import { allAcademicRows, semesterTeaching, teachingRoute } from '@/api/staff/academic-teaching'
import type { Course, SectionSummary, Semester } from '@/api/staff/academic-teaching'
import { filterControlClassName } from '@/components/page/filter-bar'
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

import { StaffAccessDeniedState, StaffContextGate } from './staff-context-gate'

const pageSize = 20

export function AcademicTeachingView({ initialSemester }: { initialSemester?: string }) {
  return (
    <StaffContextGate>
      {(context) =>
        context.domains.some(({ domain }) => domain === 'academic') ? (
          <TeachingWorkspace initialSemester={initialSemester} canUpload={context.can_upload} />
        ) : (
          <StaffAccessDeniedState />
        )
      }
    </StaffContextGate>
  )
}

function TeachingWorkspace({
  initialSemester,
  canUpload,
}: {
  initialSemester?: string
  canUpload: boolean
}) {
  const [year, setYear] = useState('')
  const [semesterCode, setSemesterCode] = useState(initialSemester ?? '')
  const semesters = useQuery({
    queryKey: ['teaching-semesters'],
    queryFn: ({ signal }) =>
      allAcademicRows<Semester>('semesters', { sort: 'start_date', descending: 'true' }, signal),
  })
  const choices = semesters.data ?? []
  const selected =
    choices.find(
      (term) => term.semester_code === semesterCode && (!year || term.academic_year === year)
    ) ?? choices.find((term) => !year || term.academic_year === year)
  const years = [...new Set(choices.map(({ academic_year }) => academic_year))]
  const filterYear = year || selected?.academic_year || ''
  return (
    <div className="space-y-5">
      <PageHeader
        title="Tổ chức giảng dạy"
        breadcrumb={['Nghiệp vụ đào tạo', 'Tổ chức giảng dạy']}
        description="Theo dõi học phần được mở, lớp học phần, sinh viên đăng ký và phân công giảng dạy theo học kỳ."
        actions={
          canUpload && (
            <Link
              href="/staff/upload"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              <Upload className="size-4" aria-hidden="true" />
              Nạp dữ liệu
            </Link>
          )
        }
      />
      {semesters.isPending ? (
        <LoadingState label="Đang tải học kỳ…" />
      ) : semesters.isError ? (
        <ErrorState
          message="Không tải được danh sách học kỳ."
          onRetry={() => void semesters.refetch()}
        />
      ) : !selected ? (
        <EmptyState title="Chưa có học kỳ" />
      ) : (
        <SemesterWorkspace
          key={selected.semester_code}
          semester={selected}
          terms={choices.filter(({ academic_year }) => academic_year === filterYear)}
          years={years}
          onYear={setYear}
          onSemester={setSemesterCode}
        />
      )}
    </div>
  )
}

function SemesterWorkspace({
  semester,
  terms,
  years,
  onYear,
  onSemester,
}: {
  semester: Semester
  terms: Semester[]
  years: string[]
  onYear: (year: string) => void
  onSemester: (code: string) => void
}) {
  const [mode, setMode] = useState<'course' | 'section'>('course')
  const [course, setCourse] = useState('')
  const [teacher, setTeacher] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [order, setOrder] = useState('code')
  const [page, setPage] = useState(0)

  const sections = useQuery({
    queryKey: ['teaching-semester-activity', semester.semester_code],
    queryFn: ({ signal }) => semesterTeaching(semester.semester_code, signal),
  })
  const courses = useQuery({
    queryKey: ['teaching-course-catalog'],
    queryFn: ({ signal }) => allAcademicRows<Course>('courses', {}, signal),
  })
  const rows = sections.data ?? []
  const courseOptions = new Map(
    rows.map((row) => [row.course_id, `${row.course_code} · ${row.course_name}`])
  )
  const teacherOptions = new Map(
    rows.flatMap((row) =>
      row.assignments.map((item) => [item.lecturer_id, item.full_name] as const)
    )
  )
  const creditHours = new Map(
    (courses.data ?? []).map((item) => [item.course_id, item.credit_hours])
  )
  const keyword = search.trim().toLocaleLowerCase('vi')
  const filtered = rows.filter(
    (row) =>
      (!course || String(row.course_id) === course) &&
      (!teacher || row.assignments.some((item) => String(item.lecturer_id) === teacher)) &&
      (!status || Boolean(row.assignments.length) === (status === 'assigned')) &&
      (!keyword ||
        [
          row.class_code,
          row.course_code,
          row.course_name,
          ...row.assignments.map(({ full_name }) => full_name),
        ].some((value) => value.toLocaleLowerCase('vi').includes(keyword)))
  )
  filtered.sort(
    (a, b) =>
      (order === 'count'
        ? b.enrollmentCount - a.enrollmentCount
        : order === 'course'
          ? a.course_name.localeCompare(b.course_name, 'vi')
          : 0) || a.class_code.localeCompare(b.class_code, 'vi')
  )
  const groups = new Map<number, { first: SectionSummary; rows: SectionSummary[] }>()
  for (const row of filtered) {
    const group = groups.get(row.course_id)
    if (group) group.rows.push(row)
    else groups.set(row.course_id, { first: row, rows: [row] })
  }
  const items = [...groups.values()].sort((a, b) =>
    a.first.course_code.localeCompare(b.first.course_code, 'vi')
  )
  const assigned = filtered.filter((row) => row.assignments.length > 0).length
  const metrics = [
    ['Học phần có lớp', groups.size],
    ['Lớp học phần', filtered.length],
    ['Lớp có phân công', assigned],
    ['Lớp chưa có phân công', filtered.length - assigned],
    ['Lượt đăng ký', filtered.reduce((total, row) => total + row.enrollmentCount, 0)],
  ] as const
  const total = mode === 'course' ? items.length : filtered.length
  const current = Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1))
  const start = current * pageSize

  return (
    <>
      <Card title="Ngữ cảnh giảng dạy">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="grid gap-1 text-sm">
            Năm học
            <select
              className={filterControlClassName}
              aria-label="Năm học"
              value={semester.academic_year}
              onChange={(event) => onYear(event.target.value)}
            >
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Học kỳ
            <select
              className={filterControlClassName}
              aria-label="Học kỳ"
              value={semester.semester_code}
              onChange={(event) => onSemester(event.target.value)}
            >
              {terms.map(({ semester_code }) => (
                <option key={semester_code}>{semester_code}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Học phần
            <select
              className={filterControlClassName}
              aria-label="Học phần"
              value={course}
              onChange={(event) => {
                setCourse(event.target.value)
                setPage(0)
              }}
            >
              <option value="">Tất cả học phần</option>
              {[...courseOptions]
                .sort((a, b) => a[1].localeCompare(b[1], 'vi'))
                .map(([id, title]) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Giảng viên
            <select
              className={filterControlClassName}
              aria-label="Giảng viên"
              value={teacher}
              onChange={(event) => {
                setTeacher(event.target.value)
                setPage(0)
              }}
            >
              <option value="">Tất cả giảng viên</option>
              {[...teacherOptions]
                .sort((a, b) => a[1].localeCompare(b[1], 'vi'))
                .map(([id, title]) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Tình trạng phân công
            <select
              className={filterControlClassName}
              aria-label="Tình trạng phân công"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(0)
              }}
            >
              <option value="">Tất cả tình trạng</option>
              <option value="assigned">Có phân công</option>
              <option value="unassigned">Chưa có phân công</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Tìm kiếm
            <input
              className={filterControlClassName}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(0)
              }}
              placeholder="Mã lớp, học phần hoặc giảng viên"
            />
          </label>
        </div>
      </Card>
      {sections.isPending ? (
        <LoadingState label="Đang tải hoạt động giảng dạy…" />
      ) : sections.isError ? (
        <ErrorState
          message="Không thể tải đầy đủ lớp, phân công hoặc đăng ký của học kỳ."
          onRetry={() => void sections.refetch()}
        />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5" aria-label="Thống kê theo bộ lọc">
            {metrics.map(([label, value]) => (
              <div key={label} className="rounded-lg border bg-card p-4">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{formatNumber(value)}</dd>
              </div>
            ))}
          </dl>
          <Card
            title={mode === 'course' ? 'Học phần và các lớp trực thuộc' : 'Đối soát lớp học phần'}
            subtitle="Tổng số tính trên tất cả lớp khớp bộ lọc. Lượt đăng ký bao gồm mọi trạng thái."
            right={
              <div className="flex flex-wrap gap-2" aria-label="Chế độ xem">
                <Button
                  aria-pressed={mode === 'course'}
                  variant={mode === 'course' ? 'primary' : 'outline'}
                  onClick={() => {
                    setMode('course')
                    setPage(0)
                  }}
                >
                  Theo học phần
                </Button>
                <Button
                  aria-pressed={mode === 'section'}
                  variant={mode === 'section' ? 'primary' : 'outline'}
                  onClick={() => {
                    setMode('section')
                    setPage(0)
                  }}
                >
                  Theo lớp học phần
                </Button>
              </div>
            }
          >
            {mode === 'section' && (
              <label className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                Sắp xếp
                <select
                  className={filterControlClassName}
                  aria-label="Sắp xếp"
                  value={order}
                  onChange={(event) => {
                    setOrder(event.target.value)
                    setPage(0)
                  }}
                >
                  <option value="code">Mã lớp tăng dần</option>
                  <option value="course">Tên học phần</option>
                  <option value="count">Lượt đăng ký giảm dần</option>
                </select>
              </label>
            )}
            {mode === 'course' && courses.isError && (
              <ErrorState
                message="Không tải được số tín chỉ."
                onRetry={() => void courses.refetch()}
              />
            )}
            {total === 0 ? (
              <EmptyState title="Chưa có lớp phù hợp trong học kỳ" />
            ) : mode === 'section' ? (
              <SectionTable rows={filtered.slice(start, start + pageSize)} showCourse />
            ) : (
              <div className="space-y-2">
                {items.slice(start, start + pageSize).map(({ first, rows: group }) => {
                  const lecturerCount = new Set(
                    group.flatMap((row) => row.assignments.map(({ lecturer_id }) => lecturer_id))
                  ).size
                  const count = group.reduce((total, row) => total + row.enrollmentCount, 0)
                  return (
                    <details key={first.course_id} className="group rounded-lg border">
                      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-3 hover:bg-muted/40">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-primary">{first.course_code}</p>
                          <p className="break-words font-semibold">{first.course_name}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                          {creditHours.has(first.course_id) && (
                            <span>{creditHours.get(first.course_id)} tín chỉ</span>
                          )}
                          <span>{formatNumber(group.length)} lớp</span>
                          <span>{formatNumber(lecturerCount)} giảng viên</span>
                          <span>{formatNumber(count)} lượt đăng ký</span>
                          <ChevronDown
                            aria-hidden="true"
                            className="size-4 transition-transform group-open:rotate-180"
                          />
                        </div>
                      </summary>
                      <SectionTable rows={group} />
                    </details>
                  )
                })}
              </div>
            )}
            {total > pageSize && (
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2 text-sm">
                <span>
                  {start + 1}–{Math.min(start + pageSize, total)} / {total}
                </span>
                <Button
                  variant="outline"
                  disabled={current === 0}
                  onClick={() => setPage(current - 1)}
                >
                  Trang trước
                </Button>
                <Button
                  variant="outline"
                  disabled={start + pageSize >= total}
                  onClick={() => setPage(current + 1)}
                >
                  Trang sau
                </Button>
              </div>
            )}
          </Card>
        </>
      )}
    </>
  )
}

function SectionTable({ rows, showCourse }: { rows: SectionSummary[]; showCourse?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted/50">
          <tr>
            {[
              'Mã lớp',
              ...(showCourse ? ['Học phần'] : []),
              'Giảng viên',
              'Lượt đăng ký',
              'Phân công',
              'Thao tác',
            ].map((label) => (
              <th scope="col" className="whitespace-nowrap p-3" key={label}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.class_id}>
              <td className="whitespace-nowrap p-3 font-medium">{row.class_code}</td>
              {showCourse && <td className="p-3">{row.course_name}</td>}
              <td className="min-w-32 p-3">
                {row.assignments.map(({ full_name }) => full_name).join(', ') || '—'}
              </td>
              <td className="p-3 tabular-nums">{formatNumber(row.enrollmentCount)}</td>
              <td className="whitespace-nowrap p-3">
                <Tag tone={row.assignments.length ? 'emerald' : 'amber'}>
                  {row.assignments.length ? 'Có phân công' : 'Chưa có phân công'}
                </Tag>
              </td>
              <td className="whitespace-nowrap p-3">
                <Link
                  className="font-medium text-primary hover:underline"
                  href={`${teachingRoute}/${row.class_id}`}
                >
                  Xem chi tiết
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
