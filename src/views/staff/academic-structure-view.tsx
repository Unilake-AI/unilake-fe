'use client'

/**
 * Trang "Sinh viên" của nhân viên Đào tạo: tìm sinh viên và xem hồ sơ đã đủ chưa.
 *
 * Thứ tự trên trang:
 *   1. Cảnh báo hồ sơ thiếu (chỉ hiện khi có), kèm nút lọc nhanh và Nạp lại bộ Sinh viên.
 *   2. Bốn ô chỉ số; bấm "Chưa xếp lớp sinh hoạt" để lọc bảng.
 *   3. Cây tổ chức bên trái làm bộ lọc nhanh: số cạnh mỗi khoa/ngành/lớp là SỐ SINH VIÊN;
 *      đơn vị chưa có sinh viên để chữ xám.
 *   4. Bảng sinh viên (phần chính, hiện ngay): tìm theo mã/họ tên, lọc Khoa → Ngành → Khóa →
 *      Lớp sinh hoạt → Trạng thái. Bộ lọc chỉ đưa ra lựa chọn có sinh viên, kèm số.
 *      Bấm một dòng để mở hồ sơ: học phần đã đăng ký và điểm.
 *
 * Màu: đỏ thương hiệu cho nút, link, biểu tượng; chữ đỏ chỉ ở chỗ thiếu dữ liệu.
 * Số đếm lấy từ /staff/academic/students/summary, cùng truy vấn với bảng nên luôn khớp.
 */

import { Fragment, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Layers,
  Search,
  Upload,
  UserX,
  Users,
  X,
} from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { academicPage, allAcademicRows } from '@/api/staff/academic-teaching'
import { API_StaffStudentSummary } from '@/api/staff/dashboard'
import type { StudentFacet, StudentSummary } from '@/api/staff/dashboard'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { StaffContextGate } from './staff-context-gate'

type RecordRow = Record<string, string | number | boolean | null>

const LIMIT = 20
const RED = 'text-[#BE123C]'
const RED_LINK = 'font-semibold text-[#BE123C] hover:underline'
const NO_COHORT = '__none__' // lựa chọn "Chưa xếp lớp" trong ô Lớp sinh hoạt

/** Trạng thái sinh viên lưu bằng tiếng Anh; hiển thị bằng tiếng Việt. */
const STATUS_LABELS: Record<string, string> = {
  active: 'Đang học',
  studying: 'Đang học',
  graduated: 'Đã tốt nghiệp',
  suspended: 'Bảo lưu',
  reserved: 'Bảo lưu',
  dropped: 'Thôi học',
  withdrawn: 'Thôi học',
}
export function statusLabel(value: string | number | boolean | null | undefined): string {
  const raw = value == null ? '' : String(value)
  return STATUS_LABELS[raw.toLowerCase()] ?? (raw || '—')
}

export type StudentFilters = {
  search: string
  faculty_code: string
  major_code: string
  year_label: string
  cohort: string // mã lớp sinh hoạt hoặc NO_COHORT
  status: string
}
const EMPTY: StudentFilters = {
  search: '',
  faculty_code: '',
  major_code: '',
  year_label: '',
  cohort: '',
  status: '',
}

/** Tham số gửi cho /staff/business/academic/students. */
export function studentParams(f: StudentFilters, offset: number) {
  return {
    limit: LIMIT,
    offset,
    search: f.search.trim() || undefined,
    faculty_code: f.faculty_code || undefined,
    major_code: f.major_code || undefined,
    year_label: f.year_label || undefined,
    cohort_code: f.cohort && f.cohort !== NO_COHORT ? f.cohort : undefined,
    subset: f.cohort === NO_COHORT ? 'no_cohort' : undefined,
    status: f.status || undefined,
  }
}

function str(value: string | number | boolean | null | undefined) {
  return value == null ? '' : String(value)
}

export function uploadStudentsHref(datasetId: number | null | undefined) {
  return datasetId ? `/staff/upload?dataset_id=${datasetId}` : '/staff/upload'
}

export function AcademicStructureView() {
  return <StaffContextGate>{() => <StudentsWorkspace />}</StaffContextGate>
}

function StudentsWorkspace() {
  const [filters, setFilters] = useState<StudentFilters>(EMPTY)
  const [offset, setOffset] = useState(0)
  const tableRef = useRef<HTMLElement>(null)
  // Nút "Xem … sinh viên này" / ô "Chưa xếp lớp": lọc rồi cuộn tới bảng để thấy kết quả.
  function showWithoutCohort() {
    update({ ...EMPTY, cohort: NO_COHORT })
    // Đợi bảng vẽ lại (thêm dòng "Đang xem…") rồi mới cuộn, để không cuộn lố.
    window.setTimeout(
      () => tableRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }),
      80
    )
  }
  const summary = useQuery({
    queryKey: ['staff-student-summary'],
    queryFn: API_StaffStudentSummary,
  })

  function update(patch: Partial<StudentFilters>) {
    setFilters((current) => {
      const next = { ...current, ...patch }
      // Đổi khoa thì bỏ ngành/lớp không thuộc khoa đó; đổi ngành thì bỏ lớp không thuộc ngành.
      const majors = summary.data?.majors ?? []
      const cohorts = summary.data?.cohorts ?? []
      if (
        next.major_code &&
        next.faculty_code &&
        majors.find((m) => m.value === next.major_code)?.parent !== next.faculty_code
      )
        next.major_code = ''
      if (
        next.cohort &&
        next.cohort !== NO_COHORT &&
        next.major_code &&
        cohorts.find((c) => c.value === next.cohort)?.parent !== next.major_code
      )
        next.cohort = ''
      return next
    })
    setOffset(0)
  }

  const uploadHref = uploadStudentsHref(summary.data?.students_dataset_id)
  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users />}
        title="Sinh viên"
        description="Tìm sinh viên, xem hồ sơ và kiểm tra hồ sơ đã đủ chưa."
        actions={
          <Link
            className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
            href={uploadHref}
          >
            <Upload className="size-4" aria-hidden="true" />
            Nạp dữ liệu
          </Link>
        }
      />
      {summary.isPending ? (
        <LoadingState label="Đang tổng hợp sinh viên…" />
      ) : summary.isError ? (
        <ErrorState
          message={getApiErrorMessage(summary.error, 'Không tải được tóm tắt sinh viên.')}
          onRetry={() => void summary.refetch()}
        />
      ) : (
        <>
          <Gaps data={summary.data} uploadHref={uploadHref} onFilter={showWithoutCohort} />
          <Kpis
            data={summary.data}
            filters={filters}
            onChange={update}
            onShowWithoutCohort={showWithoutCohort}
          />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <aside className="min-w-0 xl:col-span-4 2xl:col-span-3">
              <OrgTree data={summary.data} filters={filters} onChange={update} />
            </aside>
            <section ref={tableRef} className="min-w-0 scroll-mt-20 xl:col-span-8 2xl:col-span-9">
              <StudentTable
                data={summary.data}
                filters={filters}
                offset={offset}
                onChange={update}
                onOffset={setOffset}
              />
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function Gaps({
  data,
  uploadHref,
  onFilter,
}: {
  data: StudentSummary
  uploadHref: string
  onFilter: () => void
}) {
  if (!data.gaps.length) return null
  return (
    <div
      data-testid="student-gaps"
      className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-[#881337]"
    >
      {data.gaps.map((gap) => (
        <div
          key={gap.key}
          className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className={cn('mt-0.5 size-4 shrink-0', RED)} aria-hidden="true" />
            <div>
              <p>{gap.text}</p>
              <p className="text-xs">
                <span className="font-semibold">Việc cần làm:</span> {gap.action}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs">
            <button type="button" className={RED_LINK} onClick={onFilter}>
              Xem {formatNumber(gap.count)} sinh viên này
            </button>
            <Link
              href={uploadHref}
              className="inline-flex items-center gap-1 rounded-lg bg-[#BE123C] px-2.5 py-1.5 font-semibold text-white hover:bg-[#9F1239]"
            >
              Nạp lại bộ Sinh viên
            </Link>
          </div>
        </div>
      ))}
    </div>
  )
}

function KpiButton({
  label,
  value,
  context,
  icon,
  bad = false,
  active = false,
  onClick,
}: {
  label: string
  value: string
  context: string
  icon: ReactNode
  bad?: boolean
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}: ${value}`}
      className={cn(
        'flex min-w-0 flex-col rounded-2xl border bg-white px-5 py-4 text-left shadow-sm transition hover:border-rose-200 hover:shadow',
        active ? 'border-[#BE123C]' : 'border-slate-100'
      )}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <span className="text-sm text-slate-600">{label}</span>
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#BE123C]"
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <span
        className={cn(
          'mt-1 text-3xl font-bold tabular-nums tracking-tight',
          bad ? RED : 'text-[#172033]'
        )}
      >
        {value}
      </span>
      <span className={cn('mt-2 text-xs leading-snug', bad ? RED : 'text-slate-500')}>
        {context}
      </span>
    </button>
  )
}

function Kpis({
  data,
  filters,
  onChange,
  onShowWithoutCohort,
}: {
  data: StudentSummary
  filters: StudentFilters
  onChange: (patch: Partial<StudentFilters>) => void
  onShowWithoutCohort: () => void
}) {
  const years = data.years
  return (
    <section aria-label="Chỉ số sinh viên" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiButton
        label="Sinh viên"
        value={formatNumber(data.total)}
        context={`${formatNumber(data.active)} đang học`}
        icon={<Users className="size-4" />}
        onClick={() => onChange(EMPTY)}
      />
      <KpiButton
        label="Chưa xếp lớp sinh hoạt"
        value={formatNumber(data.without_cohort)}
        context={
          data.without_cohort
            ? `${formatNumber(data.without_cohort)}/${formatNumber(data.total)} sinh viên · bấm để lọc`
            : 'tất cả đã có lớp sinh hoạt'
        }
        icon={<UserX className="size-4" />}
        bad={data.without_cohort > 0}
        active={filters.cohort === NO_COHORT}
        onClick={onShowWithoutCohort}
      />
      <KpiButton
        label="Khoa · Ngành có sinh viên"
        value={`${formatNumber(data.faculties.length)} · ${formatNumber(data.majors.length)}`}
        context={
          data.faculties[0]
            ? `đông nhất: ${data.faculties[0].label} (${formatNumber(data.faculties[0].count)})`
            : 'chưa có sinh viên'
        }
        icon={<Layers className="size-4" />}
        onClick={() => onChange(EMPTY)}
      />
      <KpiButton
        label="Khóa tuyển sinh"
        value={formatNumber(years.length)}
        context={
          years.length === 1
            ? `${years[0]!.label}, ${formatNumber(years[0]!.count)} sinh viên`
            : years.length
              ? `mới nhất: ${[...years].sort((a, b) => b.value.localeCompare(a.value))[0]!.label}`
              : 'chưa có khóa nào'
        }
        icon={<GraduationCap className="size-4" />}
        onClick={() => onChange(EMPTY)}
      />
    </section>
  )
}

/** Cây Khoa → Ngành → Lớp sinh hoạt, đếm sinh viên; bấm để lọc bảng. */
function OrgTree({
  data,
  filters,
  onChange,
}: {
  data: StudentSummary
  filters: StudentFilters
  onChange: (patch: Partial<StudentFilters>) => void
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({})
  // Danh mục đầy đủ (kể cả đơn vị chưa có sinh viên) để thấy chỗ trống.
  const faculties = useQuery({
    queryKey: ['academic-structure-faculties'],
    queryFn: ({ signal }) => allAcademicRows<RecordRow>('faculties', {}, signal),
  })
  const majors = useQuery({
    queryKey: ['academic-structure-majors'],
    queryFn: ({ signal }) => allAcademicRows<RecordRow>('majors', {}, signal),
  })
  const count = (list: StudentFacet[], code: string) =>
    list.find((f) => f.value === code)?.count ?? 0

  const facultyRows = (faculties.data ?? [])
    .map((f) => ({
      code: str(f.faculty_code),
      name: str(f.faculty_name) || str(f.faculty_code),
      id: str(f.faculty_id),
    }))
    .map((f) => ({ ...f, n: count(data.faculties, f.code) }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'vi'))

  return (
    <Card title="Cơ cấu đào tạo" subtitle="Số là số sinh viên; bấm để lọc danh sách.">
      <div className="p-2.5" data-testid="org-tree">
        {faculties.isPending || majors.isPending ? (
          <LoadingState />
        ) : faculties.isError ? (
          <ErrorState
            message="Không tải được danh sách khoa."
            onRetry={() => void faculties.refetch()}
          />
        ) : (
          <ul className="space-y-0.5 text-sm">
            {facultyRows.map((f) => {
              const children = (majors.data ?? [])
                .filter((m) => str(m.faculty_code) === f.code || str(m.faculty_id) === f.id)
                .map((m) => ({
                  code: str(m.major_code),
                  name: str(m.major_name) || str(m.major_code),
                }))
                .map((m) => ({ ...m, n: count(data.majors, m.code) }))
                .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'vi'))
              const withStudents = children.filter((m) => m.n > 0)
              const isOpen = open[f.code] ?? false
              return (
                <li key={f.code}>
                  <TreeRow
                    depth={0}
                    label={f.name}
                    n={f.n}
                    expandable={children.length > 0}
                    open={isOpen}
                    selected={filters.faculty_code === f.code && !filters.major_code}
                    onToggle={() => setOpen((o) => ({ ...o, [f.code]: !isOpen }))}
                    onSelect={() =>
                      onChange({ ...EMPTY, search: filters.search, faculty_code: f.code })
                    }
                  />
                  {isOpen && (
                    <ul>
                      {withStudents.map((m) => {
                        const cohorts = data.cohorts.filter((c) => c.parent === m.code)
                        const mOpen = open[`m:${m.code}`] ?? false
                        return (
                          <li key={m.code}>
                            <TreeRow
                              depth={1}
                              label={m.name}
                              n={m.n}
                              expandable={cohorts.length > 0}
                              open={mOpen}
                              selected={filters.major_code === m.code && !filters.cohort}
                              onToggle={() => setOpen((o) => ({ ...o, [`m:${m.code}`]: !mOpen }))}
                              onSelect={() =>
                                onChange({
                                  ...EMPTY,
                                  search: filters.search,
                                  faculty_code: f.code,
                                  major_code: m.code,
                                })
                              }
                            />
                            {mOpen &&
                              cohorts.map((c) => (
                                <TreeRow
                                  key={c.value}
                                  depth={2}
                                  label={c.label}
                                  n={c.count}
                                  selected={filters.cohort === c.value}
                                  onSelect={() =>
                                    onChange({
                                      ...EMPTY,
                                      search: filters.search,
                                      faculty_code: f.code,
                                      major_code: m.code,
                                      cohort: c.value,
                                    })
                                  }
                                />
                              ))}
                          </li>
                        )
                      })}
                      {children.length > withStudents.length && (
                        <li className="py-1 pl-9 text-xs text-slate-400">
                          {formatNumber(children.length - withStudents.length)} ngành chưa có sinh
                          viên
                        </li>
                      )}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}

function TreeRow({
  depth,
  label,
  n,
  expandable = false,
  open = false,
  selected,
  onToggle,
  onSelect,
}: {
  depth: number
  label: string
  n: number
  expandable?: boolean
  open?: boolean
  selected: boolean
  onToggle?: () => void
  onSelect: () => void
}) {
  const empty = n === 0
  return (
    <div
      className={cn(
        'flex items-center gap-1 rounded-lg pr-2',
        selected ? 'bg-rose-50' : 'hover:bg-slate-50'
      )}
      style={{ paddingLeft: depth * 16 }}
    >
      {expandable ? (
        <button
          type="button"
          aria-label={open ? `Thu gọn ${label}` : `Mở ${label}`}
          className="rounded p-1 text-slate-400 hover:text-slate-700"
          onClick={onToggle}
        >
          {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </button>
      ) : (
        <span className="w-[22px]" />
      )}
      <button
        type="button"
        disabled={empty}
        onClick={onSelect}
        className={cn(
          'flex min-w-0 flex-1 items-center justify-between gap-2 py-1.5 text-left',
          empty ? 'cursor-default text-slate-400' : 'text-[#172033]',
          selected && 'font-semibold text-[#BE123C]'
        )}
      >
        <span className="truncate">{label}</span>
        <span
          className={cn(
            'shrink-0 text-xs tabular-nums',
            empty ? 'text-slate-300' : 'text-slate-500'
          )}
        >
          {formatNumber(n)}
        </span>
      </button>
    </div>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
  extra,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: StudentFacet[]
  allLabel: string
  extra?: ReactNode
}) {
  // Chỉ một lựa chọn thì hiện chữ thay vì ô chọn.
  if (options.length === 1 && !extra) {
    return (
      <div className="grid gap-1 text-xs font-medium text-slate-600">
        {label}
        <span className="py-2 text-sm text-slate-800">
          {options[0]!.label} ({formatNumber(options[0]!.count)})
        </span>
      </div>
    )
  }
  return (
    <label className="grid gap-1 text-xs font-medium text-slate-600">
      {label}
      <select
        className={filterControlClassName}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{allLabel}</option>
        {extra}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label} ({formatNumber(o.count)})
          </option>
        ))}
      </select>
    </label>
  )
}

function StudentTable({
  data,
  filters,
  offset,
  onChange,
  onOffset,
}: {
  data: StudentSummary
  filters: StudentFilters
  offset: number
  onChange: (patch: Partial<StudentFilters>) => void
  onOffset: (offset: number) => void
}) {
  const [openId, setOpenId] = useState('')
  const students = useQuery({
    queryKey: ['staff-students', filters, offset],
    queryFn: ({ signal }) =>
      academicPage<RecordRow>('students', studentParams(filters, offset), signal),
    placeholderData: (previous) => previous,
  })
  const majors = data.majors.filter(
    (m) => !filters.faculty_code || m.parent === filters.faculty_code
  )
  const cohorts = data.cohorts.filter((c) => !filters.major_code || c.parent === filters.major_code)
  const statuses = data.statuses.map((s) => ({ ...s, label: statusLabel(s.value) }))
  const filtered = Object.entries(filters).some(([, v]) => v)
  const total = students.data?.total ?? 0

  return (
    <Card
      title="Danh sách sinh viên"
      subtitle={
        students.data
          ? `${formatNumber(total)} sinh viên${filtered ? ' khớp bộ lọc' : ''}. Bấm một dòng để xem hồ sơ.`
          : undefined
      }
    >
      <div className="space-y-3 p-3.5">
        {filters.cohort === NO_COHORT && (
          <div
            data-testid="filter-no-cohort"
            className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-[#881337]"
          >
            <span>
              Đang xem <strong>{formatNumber(total)}</strong> sinh viên chưa xếp lớp sinh hoạt.
            </span>
            <button
              type="button"
              className={cn('text-xs', RED_LINK)}
              onClick={() => onChange(EMPTY)}
            >
              Xem tất cả sinh viên
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-3" aria-label="Bộ lọc sinh viên">
          <label className="grid min-w-[220px] flex-1 gap-1 text-xs font-medium text-slate-600">
            Tìm sinh viên
            <span className="relative">
              <Search
                className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                className={cn(filterControlClassName, 'w-full pl-8')}
                placeholder="Mã sinh viên hoặc họ tên"
                value={filters.search}
                onChange={(event) => onChange({ search: event.target.value })}
              />
            </span>
          </label>
          <FilterSelect
            label="Khoa"
            value={filters.faculty_code}
            onChange={(v) => onChange({ faculty_code: v })}
            options={data.faculties}
            allLabel="Tất cả khoa"
          />
          <FilterSelect
            label="Ngành"
            value={filters.major_code}
            onChange={(v) => onChange({ major_code: v })}
            options={majors}
            allLabel="Tất cả ngành"
          />
          <FilterSelect
            label="Khóa"
            value={filters.year_label}
            onChange={(v) => onChange({ year_label: v })}
            options={data.years}
            allLabel="Tất cả khóa"
          />
          <FilterSelect
            label="Lớp sinh hoạt"
            value={filters.cohort}
            onChange={(v) => onChange({ cohort: v })}
            options={cohorts}
            allLabel="Tất cả lớp"
            extra={
              data.without_cohort > 0 ? (
                <option value={NO_COHORT}>
                  Chưa xếp lớp ({formatNumber(data.without_cohort)})
                </option>
              ) : undefined
            }
          />
          <FilterSelect
            label="Trạng thái"
            value={filters.status}
            onChange={(v) => onChange({ status: v })}
            options={statuses}
            allLabel="Tất cả trạng thái"
          />
          {filtered && (
            <Button
              variant="outline"
              icon={<X className="size-3.5" />}
              onClick={() => onChange(EMPTY)}
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>

        {students.isPending ? (
          <LoadingState />
        ) : students.isError ? (
          <ErrorState
            message={getApiErrorMessage(students.error, 'Không tải được danh sách sinh viên.')}
            onRetry={() => void students.refetch()}
          />
        ) : !students.data.items.length ? (
          <EmptyState title="Không có sinh viên khớp bộ lọc" />
        ) : (
          <div
            className="overflow-hidden rounded-lg border border-slate-200"
            aria-busy={students.isFetching}
            data-testid="student-table"
          >
            <table className="w-full table-fixed text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="w-[104px] px-3 py-2.5">Mã SV</th>
                  <th className="w-[22%] px-3 py-2.5">Họ tên</th>
                  <th className="px-3 py-2.5">Ngành · Khoa · Khóa</th>
                  <th className="w-[112px] px-3 py-2.5">Lớp sinh hoạt</th>
                  <th className="hidden w-[92px] px-3 py-2.5 md:table-cell">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.data.items.map((sv) => {
                  const id = str(sv.student_id)
                  const isOpen = openId === id
                  return (
                    <Fragment key={id}>
                      <tr
                        className={cn(
                          'cursor-pointer hover:bg-rose-50/40',
                          isOpen && 'bg-rose-50/60'
                        )}
                        onClick={() => setOpenId(isOpen ? '' : id)}
                        aria-expanded={isOpen}
                        data-testid={`student-row-${id}`}
                      >
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-xs font-medium text-[#BE123C]">
                          {str(sv.student_code)}
                        </td>
                        <td className="break-words px-3 py-2 font-medium text-[#172033]">
                          {str(sv.full_name)}
                        </td>
                        <td className="px-3 py-2">
                          <p className="text-slate-800">{str(sv.major_name) || '—'}</p>
                          <p className="text-xs text-slate-500">
                            {str(sv.faculty_name)}
                            {sv.year_label ? ` · Khóa ${str(sv.year_label)}` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-2">
                          {sv.cohort_code ? (
                            <span className="text-slate-700">
                              {str(sv.cohort_name) || str(sv.cohort_code)}
                            </span>
                          ) : (
                            <span className={cn('whitespace-nowrap text-xs font-semibold', RED)}>
                              Chưa xếp lớp
                            </span>
                          )}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-2 text-slate-600 md:table-cell">
                          {statusLabel(sv.student_status)}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={5} className="bg-slate-50/60 p-3">
                            <StudentRecord row={sv} />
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

        {total > LIMIT && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              {formatNumber(offset + 1)}–{formatNumber(Math.min(offset + LIMIT, total))} /{' '}
              {formatNumber(total)}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={!offset}
                onClick={() => onOffset(Math.max(0, offset - LIMIT))}
              >
                Trang trước
              </Button>
              <Button
                variant="outline"
                disabled={offset + LIMIT >= total}
                onClick={() => onOffset(offset + LIMIT)}
              >
                Trang sau
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}

/** Hồ sơ rút gọn: thông tin chương trình và các học phần đã đăng ký kèm điểm. */
function StudentRecord({ row }: { row: RecordRow }) {
  const id = str(row.student_id)
  const enrollments = useQuery({
    queryKey: ['staff-student-enrollments', id],
    queryFn: ({ signal }) =>
      academicPage<RecordRow>(`students/${id}/relations/enrollments`, { limit: 50 }, signal),
  })
  const grades = useQuery({
    queryKey: ['staff-student-grades', id],
    queryFn: ({ signal }) =>
      academicPage<RecordRow>(`students/${id}/relations/grades`, { limit: 50 }, signal),
  })
  const gradeByClass = new Map(
    (grades.data?.items ?? []).map((g) => [str(g.class_code), g] as const)
  )
  return (
    <div className="space-y-2" data-testid="student-record">
      <p className="text-xs text-slate-600">
        Chương trình:{' '}
        <span className="font-medium text-slate-800">{str(row.program_name) || '—'}</span>
        {row.program_code ? ` (${str(row.program_code)})` : ''} · Khóa {str(row.year_label) || '—'}
      </p>
      {enrollments.isPending ? (
        <LoadingState />
      ) : enrollments.isError ? (
        <p className="text-xs text-slate-500">Không tải được học phần đã đăng ký.</p>
      ) : !enrollments.data.items.length ? (
        <p className="text-xs text-slate-500">Chưa đăng ký học phần nào.</p>
      ) : (
        <table className="w-full text-left text-xs">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 pr-3 font-medium">Học phần</th>
              <th className="py-1 pr-3 font-medium">Lớp</th>
              <th className="py-1 pr-3 font-medium">Học kỳ</th>
              <th className="py-1 pr-3 text-right font-medium">Điểm tổng kết</th>
            </tr>
          </thead>
          <tbody>
            {enrollments.data.items.map((e) => {
              const g = gradeByClass.get(str(e.class_code))
              return (
                <tr key={str(e.enrollment_id)} className="border-t border-slate-100">
                  <td className="py-1 pr-3 text-slate-800">
                    {str(e.course_name)}{' '}
                    <span className="text-slate-400">({str(e.course_code)})</span>
                  </td>
                  <td className="py-1 pr-3 font-mono text-slate-600">{str(e.class_code)}</td>
                  <td className="py-1 pr-3 text-slate-600">{str(e.semester_code)}</td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    {g?.total_score != null ? (
                      <span className="text-slate-800">
                        {Number(g.total_score).toLocaleString('vi-VN')}
                        {g.letter_grade ? ` (${str(g.letter_grade)})` : ''}
                      </span>
                    ) : (
                      <span className="text-slate-400">Chưa có</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
