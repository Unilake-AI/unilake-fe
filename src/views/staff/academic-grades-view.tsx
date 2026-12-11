'use client'

/**
 * Trang "Kết quả học tập" của nhân viên Đào tạo: điểm đã nhập đủ chưa và có gì bất thường.
 *
 * Thứ tự trên trang:
 *   1. Cảnh báo: lần nạp tệp điểm đang lỗi, điểm còn thiếu, phân bố điểm bất thường.
 *   2. Bốn ô chỉ số: đã có điểm tổng kết, thiếu điểm thành phần, không đạt, điểm trung bình.
 *   3. Biểu đồ chính: mỗi học phần một thanh 100% chia theo điểm chữ A/B/C/D/F, kèm tỉ lệ đạt và
 *      số sinh viên. Bấm học phần → cùng biểu đồ đó theo từng lớp; bấm lớp → bảng điểm của lớp.
 *   4. Câu kết luận dưới biểu đồ.
 *
 * Màu điểm chữ: A, B, C dùng sắc xám → hồng nhạt; D và F đỏ đậm để mắt dừng ở chỗ có sinh viên rớt.
 * Số liệu lấy từ /staff/academic/grades/summary (cùng truy vấn với danh sách điểm).
 */

import { Fragment, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Sigma,
} from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { LETTERS, API_StaffGradeSummary } from '@/api/staff/academic-summaries'
import type {
  ClassGrades,
  CourseGrades,
  GradeStats,
  GradeSummary,
  Letter,
} from '@/api/staff/academic-summaries'
import { academicPage } from '@/api/staff/academic-teaching'
import { API_GetStaffWorkboard } from '@/api/staff/dashboard'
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
  percent,
  semesterLabel,
} from './staff-page-parts'
import { uploadHref } from './staff-workboard'

import type { Alert } from './staff-page-parts'

type RecordRow = Record<string, string | number | boolean | null>

export const LETTER_COLORS: Record<Letter, string> = {
  A: '#94A3B8',
  B: '#CBD5E1',
  C: '#FECDD3',
  D: '#FB7185',
  F: '#BE123C',
}
const VISIBLE = 10

type Order = 'code' | 'failing' | 'missing'

export function AcademicGradesView() {
  return <StaffContextGate>{() => <GradesWorkspace />}</StaffContextGate>
}

function GradesWorkspace() {
  const [semester, setSemester] = useState('')
  const summary = useQuery({
    queryKey: ['staff-grade-summary', semester],
    queryFn: () => API_StaffGradeSummary(semester),
    placeholderData: (previous) => previous,
  })
  const workboard = useQuery({
    queryKey: ['staff-workboard', 'academic'],
    queryFn: () => API_GetStaffWorkboard('academic'),
  })
  const data = summary.data
  const upload = uploadHref(data?.grades_dataset_id ?? undefined)

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<BarChart3 />}
        title="Kết quả học tập"
        description="Kiểm tra điểm đã nhập đủ chưa, phân bố điểm theo học phần và từng lớp."
        actions={<UploadLink href={upload} label="Nạp bảng điểm" />}
      />
      {summary.isPending ? (
        <LoadingState label="Đang tổng hợp điểm…" />
      ) : summary.isError ? (
        <ErrorState
          message={getApiErrorMessage(summary.error, 'Không tải được tóm tắt điểm.')}
          onRetry={() => void summary.refetch()}
        />
      ) : (
        <>
          <AlertList
            testId="grade-alerts"
            items={gradeAlerts(
              data!,
              (workboard.data?.open_failures ?? []).filter(
                (f) => f.dataset_id === data!.grades_dataset_id
              ),
              upload
            )}
          />
          {data!.semesters.length > 1 && (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Học kỳ
              <select
                className={filterControlClassName}
                value={semester}
                onChange={(event) => setSemester(event.target.value)}
              >
                <option value="">Tất cả học kỳ</option>
                {data!.semesters.map((code) => (
                  <option key={code} value={code}>
                    {semesterLabel(code)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <GradeKpis data={data!} />
          <GradeChart data={data!} />
        </>
      )}
    </div>
  )
}

function gradeAlerts(
  data: GradeSummary,
  failures: { job_id: number; file_name: string; error_text: string }[],
  upload: string
): Alert[] {
  return [
    ...failures.map((f) => ({
      key: `failure-${f.job_id}`,
      text: (
        <>
          Lần nạp <strong>{f.file_name}</strong> bị lỗi: {f.error_text}
        </>
      ),
      buttons: (
        <>
          <a className={RED_LINK} href={`/staff/files/${f.job_id}?tab=errors`}>
            Xem lỗi
          </a>
          <AlertButton href={upload}>Nạp lại</AlertButton>
        </>
      ),
    })),
    ...data.gaps.map((gap) => ({
      key: gap.key,
      text: gap.text,
      action: gap.action,
      buttons: <AlertButton href={upload}>Nạp lại tệp điểm</AlertButton>,
    })),
  ]
}

function GradeKpis({ data }: { data: GradeSummary }) {
  const t = data.totals
  const missingParts = Math.max(t.missing_midterm, t.missing_final)
  const pass = t.graded - t.failing
  return (
    <KpiRow label="Chỉ số kết quả học tập">
      <Kpi
        label="Đã có điểm tổng kết"
        value={`${formatNumber(t.graded)}/${formatNumber(t.enrolled)}`}
        context={
          t.graded < t.enrolled
            ? `còn ${formatNumber(t.enrolled - t.graded)} lượt đăng ký chưa có điểm`
            : 'đủ điểm cho mọi lượt đăng ký'
        }
        icon={<CheckCircle2 className="size-4" />}
        bad={t.graded < t.enrolled}
      />
      <Kpi
        label="Thiếu điểm giữa kỳ / cuối kỳ"
        value={`${formatNumber(t.missing_midterm)} / ${formatNumber(t.missing_final)}`}
        context={missingParts ? 'bản ghi thiếu điểm thành phần' : 'không thiếu điểm thành phần'}
        icon={<ClipboardList className="size-4" />}
        bad={missingParts > 0}
      />
      <Kpi
        label="Không đạt (dưới 4)"
        value={formatNumber(t.failing)}
        context={
          t.graded
            ? `${percent(t.failing, t.graded)}% số điểm · đạt ${percent(pass, t.graded)}%`
            : 'chưa có điểm'
        }
        icon={<AlertTriangle className="size-4" />}
        bad={t.failing > 0}
      />
      <Kpi
        label="Điểm trung bình"
        value={t.average == null ? '—' : t.average.toLocaleString('vi-VN')}
        context={`thang 10, trên ${formatNumber(t.graded)} điểm tổng kết`}
        icon={<Sigma className="size-4" />}
      />
    </KpiRow>
  )
}

/** Thanh 100% chia theo điểm chữ. */
export function LetterBar({ stats, label }: { stats: GradeStats; label: string }) {
  const graded = LETTERS.reduce((sum, letter) => sum + stats.letters[letter], 0)
  if (!graded)
    return <div className="h-5 rounded bg-slate-100 text-center text-xs text-slate-400">—</div>
  return (
    <div
      className="flex h-5 overflow-hidden rounded"
      role="img"
      aria-label={`${label}: ${LETTERS.filter((l) => stats.letters[l])
        .map((l) => `${l} ${percent(stats.letters[l], graded)}%`)
        .join(', ')}`}
    >
      {LETTERS.filter((letter) => stats.letters[letter]).map((letter) => {
        const n = stats.letters[letter]
        const pct = (n / graded) * 100
        return (
          <div
            key={letter}
            title={`${letter}: ${formatNumber(n)}/${formatNumber(graded)} sinh viên (${percent(n, graded)}%)`}
            className={cn(
              'flex items-center justify-center text-[11px] font-semibold',
              letter === 'D' || letter === 'F' ? 'text-white' : 'text-slate-700'
            )}
            style={{ width: `${pct}%`, background: LETTER_COLORS[letter] }}
          >
            {pct >= 12 ? `${letter} ${Math.round(pct)}%` : ''}
          </div>
        )
      })}
    </div>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600" aria-hidden="true">
      {LETTERS.map((letter) => (
        <span key={letter} className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm" style={{ background: LETTER_COLORS[letter] }} />
          {letter}
        </span>
      ))}
      <span className="text-slate-400">· Đạt = điểm tổng kết từ 4 (D trở lên)</span>
    </div>
  )
}

function passRate(s: GradeStats) {
  return s.graded ? percent(s.graded - s.failing, s.graded) : null
}

export function gradeConclusion(data: GradeSummary): { text: string; bad: boolean } {
  const t = data.totals
  const courses = data.courses.length
  if (!t.graded) return { text: 'Chưa có điểm tổng kết nào để vẽ phân bố.', bad: true }
  const used = LETTERS.filter((l) => t.letters[l])
  if (used.length === 1 && t.graded >= 20)
    return {
      text: `Cả ${courses} học phần đều 100% điểm ${used[0]}; phân bố bất thường, kiểm tra lại tệp điểm.`,
      bad: true,
    }
  const worst = [...data.courses]
    .filter((c) => c.graded)
    .sort((a, b) => b.failing / b.graded - a.failing / a.graded)[0]
  if (worst && worst.failing)
    return {
      text: `Tỉ lệ không đạt cao nhất: ${worst.course_name} (${percent(worst.failing, worst.graded)}%, ${formatNumber(worst.failing)} sinh viên). Toàn trường đạt ${passRate(t)}%.`,
      bad: false,
    }
  return {
    text: `Tất cả ${formatNumber(t.graded)} sinh viên có điểm đều đạt; trung bình ${t.average?.toLocaleString('vi-VN')}.`,
    bad: false,
  }
}

function GradeChart({ data }: { data: GradeSummary }) {
  const [order, setOrder] = useState<Order>('failing')
  const [openCourse, setOpenCourse] = useState('')
  const [showAll, setShowAll] = useState(false)
  const courses = [...data.courses].sort((a, b) =>
    order === 'code'
      ? a.course_code.localeCompare(b.course_code)
      : order === 'missing'
        ? b.enrolled - b.graded - (a.enrolled - a.graded) ||
          a.course_code.localeCompare(b.course_code)
        : (b.graded ? b.failing / b.graded : 0) - (a.graded ? a.failing / a.graded : 0) ||
          a.course_code.localeCompare(b.course_code)
  )
  const visible = showAll ? courses : courses.slice(0, VISIBLE)
  const conclusion = gradeConclusion(data)

  return (
    <Card
      title="Phân bố điểm chữ theo học phần"
      subtitle="Mỗi thanh là 100% sinh viên có điểm của học phần. Rê chuột để xem số; bấm học phần để xem từng lớp."
      right={
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Sắp xếp
          <select
            className={filterControlClassName}
            value={order}
            onChange={(event) => setOrder(event.target.value as Order)}
          >
            <option value="failing">Không đạt nhiều nhất</option>
            <option value="missing">Thiếu điểm nhiều nhất</option>
            <option value="code">Mã học phần</option>
          </select>
        </label>
      }
    >
      <div className="space-y-3 p-4" data-testid="grade-chart">
        <Legend />
        {!courses.length ? (
          <EmptyState title="Chưa có lớp học phần nào có đăng ký" />
        ) : (
          <div>
            <table className="w-full table-fixed text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="w-[30%] py-2 pr-3 font-medium">Học phần</th>
                  <th className="py-2 pr-3 font-medium">Điểm chữ</th>
                  <th className="w-14 py-2 pr-3 text-right font-medium">Đạt</th>
                  <th className="w-24 py-2 text-right font-medium">Có điểm/SV</th>
                </tr>
              </thead>
              <tbody>
                <ChartRow stats={data.totals} title="Tất cả học phần" strong />
                {visible.map((course) => {
                  const open = openCourse === course.course_code
                  return (
                    <Fragment key={course.course_code}>
                      <ChartRow
                        stats={course}
                        title={course.course_name}
                        code={course.course_code}
                        open={open}
                        onToggle={() => setOpenCourse(open ? '' : course.course_code)}
                      />
                      {open && <CourseClasses course={course} />}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {courses.length > VISIBLE && (
          <button
            type="button"
            className={cn('text-xs', RED_LINK)}
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? 'Thu gọn' : `Xem thêm ${courses.length - VISIBLE} học phần khác`}
          </button>
        )}
        <Conclusion bad={conclusion.bad}>{conclusion.text}</Conclusion>
      </div>
    </Card>
  )
}

function ChartRow({
  stats,
  title,
  code,
  strong = false,
  open,
  onToggle,
  depth = 0,
}: {
  stats: GradeStats
  title: string
  code?: string
  strong?: boolean
  open?: boolean
  onToggle?: () => void
  depth?: number
}) {
  const rate = passRate(stats)
  const lowPass = rate != null && rate < 80
  const missing = stats.enrolled - stats.graded
  return (
    <tr
      className={cn(
        'border-t border-slate-100',
        onToggle && 'cursor-pointer hover:bg-rose-50/40',
        open && 'bg-rose-50/60',
        strong && 'bg-slate-50/70'
      )}
      onClick={onToggle}
      aria-expanded={onToggle ? open : undefined}
      data-testid={code ? `course-row-${code}` : undefined}
    >
      <td className="py-2 pr-3" style={{ paddingLeft: depth * 20 }}>
        <div className="flex items-start gap-1.5">
          {onToggle &&
            (open ? (
              <ChevronDown className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
            ) : (
              <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
            ))}
          <div className="min-w-0">
            <p className={cn('break-words text-[#172033]', strong ? 'font-semibold' : 'font-medium')}>
              {title}
            </p>
            {code && <p className="font-mono text-xs text-slate-500">{code}</p>}
          </div>
        </div>
      </td>
      <td className="py-2 pr-3">
        <LetterBar stats={stats} label={title} />
      </td>
      <td
        className={cn(
          'whitespace-nowrap py-2 pr-3 text-right font-semibold tabular-nums',
          lowPass ? RED_TEXT : 'text-slate-700'
        )}
      >
        {rate == null ? '—' : `${rate}%`}
      </td>
      <td
        className={cn(
          'whitespace-nowrap py-2 text-right tabular-nums',
          missing > 0 ? cn('font-semibold', RED_TEXT) : 'text-slate-600'
        )}
      >
        {formatNumber(stats.graded)}/{formatNumber(stats.enrolled)}
      </td>
    </tr>
  )
}

function CourseClasses({ course }: { course: CourseGrades }) {
  const [openClass, setOpenClass] = useState('')
  return (
    <>
      {course.classes.map((cls) => {
        const open = openClass === cls.class_code
        return (
          <Fragment key={cls.class_code}>
            <ChartRow
              stats={cls}
              title={`Lớp ${cls.class_code}`}
              depth={1}
              open={open}
              onToggle={() => setOpenClass(open ? '' : cls.class_code)}
            />
            {open && (
              <tr>
                <td colSpan={4} className="bg-slate-50/60 p-3">
                  <ClassGradeTable cls={cls} />
                </td>
              </tr>
            )}
          </Fragment>
        )
      })}
    </>
  )
}

function str(value: string | number | boolean | null | undefined) {
  return value == null ? '' : String(value)
}
function score(value: string | number | boolean | null | undefined) {
  return value == null || value === '' ? null : Number(value)
}

/** Bảng điểm của một lớp: mọi sinh viên đã đăng ký, kể cả người chưa có điểm. */
function ClassGradeTable({ cls }: { cls: ClassGrades }) {
  const enrollments = useQuery({
    queryKey: ['staff-class-enrollments', cls.class_id],
    queryFn: ({ signal }) =>
      academicPage<RecordRow>(
        `classes/${cls.class_id}/relations/enrollments`,
        { limit: 100 },
        signal
      ),
    enabled: cls.class_id != null,
  })
  const grades = useQuery({
    queryKey: ['staff-class-grades', cls.class_code],
    queryFn: ({ signal }) =>
      academicPage<RecordRow>('grades', { limit: 100, search: cls.class_code }, signal),
  })
  if (enrollments.isPending || grades.isPending) return <LoadingState />
  if (enrollments.isError || grades.isError)
    return <p className="text-xs text-slate-500">Không tải được bảng điểm lớp.</p>
  const byStudent = new Map(
    grades.data.items
      .filter((g) => g.class_code === cls.class_code)
      .map((g) => [str(g.student_code), g] as const)
  )
  const rows = enrollments.data.items.map((e) => ({
    code: str(e.student_code),
    name: str(e.full_name),
    grade: byStudent.get(str(e.student_code)),
  }))
  return (
    <table className="w-full text-left text-xs" data-testid="class-grade-table">
      <thead className="text-slate-500">
        <tr>
          <th className="py-1 pr-3 font-medium">Mã SV</th>
          <th className="py-1 pr-3 font-medium">Họ tên</th>
          <th className="py-1 pr-3 text-right font-medium">Giữa kỳ</th>
          <th className="py-1 pr-3 text-right font-medium">Cuối kỳ</th>
          <th className="py-1 pr-3 text-right font-medium">Tổng kết</th>
          <th className="py-1 text-right font-medium">Điểm chữ</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ code, name, grade }) => {
          const total = score(grade?.total_score)
          return (
            <tr key={code} className="border-t border-slate-100">
              <td className="py-1 pr-3 font-mono text-[#BE123C]">{code}</td>
              <td className="py-1 pr-3 text-slate-800">{name}</td>
              <Score value={score(grade?.midterm_score)} />
              <Score value={score(grade?.final_score)} />
              <Score value={total} strong fail={total != null && total < 4} />
              <td className="py-1 text-right font-semibold">{str(grade?.letter_grade) || '—'}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function Score({
  value,
  strong,
  fail,
}: {
  value: number | null
  strong?: boolean
  fail?: boolean
}) {
  return (
    <td
      className={cn(
        'py-1 pr-3 text-right tabular-nums',
        value == null ? cn('font-semibold', RED_TEXT) : fail ? cn('font-semibold', RED_TEXT) : '',
        strong && 'font-semibold'
      )}
    >
      {value == null ? 'Thiếu' : value.toLocaleString('vi-VN')}
    </td>
  )
}
