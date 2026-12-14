'use client'

import { useMemo, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  ClipboardCheck,
  FileText,
  GraduationCap,
  SearchCheck,
  TrendingUp,
} from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerCourseResults } from '@/api/manager/analytics'
import type { ClassResultItem, ScoreBandItem } from '@/api/manager/analytics'
import { DecisionChartView } from '@/components/ai/decision-chart'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiCard, KpiCardGrid } from '@/components/page/kpi-card'
import {
  Card,
  ErrorState,
  LoadingState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'
import type { DecisionChart } from '@/types/ai'

import {
  AllCoursesTable,
  GoodNews,
  Muted,
  buildClassChart,
  buildDistributionChart,
  buildFacultyChart,
  courseName,
  failureDelta,
  fmtPct,
  fmtScore,
  passRate,
} from './academic-overview'
import { PeriodSelect } from './period-select'

const TOP_N = 10

/** Mức điểm chiếm phần lớn: dồn điểm bất thường đáng xem lại cách chấm. */
const CLUSTER_SHARE = 80

export function buildScoreChart(bands: ScoreBandItem[]): DecisionChart | null {
  const total = bands.reduce((n, b) => n + b.count, 0)
  if (total === 0) return null
  const share = (count: number) => Math.round((count * 1000) / total) / 10
  const top = [...bands].sort((a, b) => b.count - a.count)[0]!
  const failed = bands.find((b) => b.key === 'F')?.count ?? 0
  const lines: string[] = []
  if (share(top.count) >= CLUSTER_SHARE) {
    lines.push(
      `${fmtPct(share(top.count))} lượt cùng nằm ở mức ${top.label}: điểm dồn vào một mức, nên xem lại cách ra đề và chấm điểm.`
    )
  } else {
    lines.push(`Nhiều nhất là mức ${top.label} với ${fmtPct(share(top.count))} lượt.`)
  }
  lines.push(
    failed
      ? `${formatNumber(failed)} lượt dưới 4 điểm (${fmtPct(share(failed))}).`
      : 'Không lượt nào dưới 4 điểm.'
  )
  return {
    title: 'Số lượt theo mức điểm',
    takeaway: lines.join(' '),
    unit: '',
    bars: [...bands].reverse().map((b) => ({
      label: b.label,
      value: b.count,
      display: formatNumber(b.count),
      note: `${formatNumber(b.count)} lượt · ${fmtPct(share(b.count))}`,
      tone: b.key === 'F' ? 'danger' : b.key === 'D' ? 'warning' : 'focus',
    })),
    legend: { danger: 'Không đạt', warning: 'Đạt mức thấp', focus: 'Đạt' },
  }
}

function SectionTitle({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <span>
      <span className="mr-1.5 text-[#BE123C]">{index}.</span>
      {children}
    </span>
  )
}

function ClassTable({ classes }: { classes: ClassResultItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" data-testid="class-result-table">
        <thead className="border-b border-slate-200 text-left text-xs text-slate-500">
          <tr>
            <th className="py-2 pr-3 font-medium">Lớp</th>
            <th className="py-2 pr-3 font-medium">Giảng viên</th>
            <th className="py-2 pr-3 text-right font-medium">Đạt</th>
            <th className="py-2 pr-3 text-right font-medium">Tỷ lệ đạt</th>
            <th className="py-2 text-right font-medium">Điểm cuối kỳ TB</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {classes.map((c) => {
            const rate = passRate(c)
            return (
              <tr key={c.class_code}>
                <td className="py-2 pr-3 text-[#172033]">{c.class_code}</td>
                <td className="py-2 pr-3 text-slate-600">
                  {c.lecturer_name ?? c.lecturer_code ?? '—'}
                </td>
                <td className="py-2 pr-3 text-right tabular-nums text-slate-700">
                  {formatNumber(c.graded_count - c.failed_count)}/{formatNumber(c.graded_count)}
                </td>
                <td
                  className={cn(
                    'py-2 pr-3 text-right tabular-nums',
                    c.failed_count ? 'font-semibold text-amber-700' : 'text-slate-700'
                  )}
                >
                  {fmtPct(rate)}
                </td>
                <td className="py-2 text-right tabular-nums text-slate-700">
                  {fmtScore(c.avg_final_score)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Trang "Kết quả học tập": nơi đào sâu sau khi trang Tổng quan báo có vấn đề. */
export function AcademicResultsView() {
  const [periodKey, setPeriodKey] = useState('')
  const [faculty, setFaculty] = useState('')
  const [focusCourse, setFocusCourse] = useState('')
  const [yearFilter, semesterFilter] = periodKey ? periodKey.split('|') : [undefined, undefined]

  const query = useQuery({
    queryKey: ['manager', 'course-results', periodKey],
    queryFn: () =>
      API_ManagerCourseResults({ academic_year: yearFilter, semester_code: semesterFilter }),
    placeholderData: (prev) => prev,
  })
  const data = query.data
  const alert = data?.alert_failure_rate ?? 25
  const passLine = 100 - alert
  const target = data?.completion_target ?? 90
  const faculties = data?.faculties ?? []
  // Khoa của sinh viên: chỉ để vẽ biểu đồ, không dùng lọc học phần (học phần chưa có khoa).
  const byStudent = data?.faculty_basis === 'student'

  const courses = useMemo(
    () => (data?.courses ?? []).filter((c) => !faculty || c.faculty_code === faculty),
    [data, faculty]
  )
  const courseCodes = useMemo(() => new Set(courses.map((c) => c.course_code)), [courses])
  const classes = useMemo(
    () => (data?.classes ?? []).filter((c) => courseCodes.has(c.course_code)),
    [data, courseCodes]
  )

  const graded = courses.reduce((n, c) => n + c.graded_count, 0)
  const failed = courses.reduce((n, c) => n + c.failed_count, 0)
  const pending = courses.reduce((n, c) => n + c.pending_count, 0)
  const overallPass = graded ? Math.round(((graded - failed) * 1000) / graded) / 10 : null
  const completion = graded + pending ? Math.round((graded * 1000) / (graded + pending)) / 10 : null
  const flagged = courses.filter((c) => (c.failure_rate ?? 0) > alert)
  const scored = courses.reduce((n, c) => n + (c.scored_count ?? 0), 0)
  const avgScore = scored
    ? Math.round(
        (courses.reduce((n, c) => n + (c.avg_total_score ?? 0) * (c.scored_count ?? 0), 0) * 100) /
          scored
      ) / 100
    : null
  const delta = faculty
    ? null
    : failureDelta(
        data?.summary ?? null,
        data?.previous_summary ?? null,
        data?.previous_period?.label
      )

  // Phân bố điểm chỉ có cho cả phòng; lọc theo khoa thì ước theo học phần không làm được.
  const scoreChart = faculty ? null : buildScoreChart(data?.score_bands ?? [])

  const withFailures = courses
    .filter((c) => c.failed_count > 0)
    .sort(
      (a, b) =>
        (b.failure_rate ?? 0) - (a.failure_rate ?? 0) || a.course_code.localeCompare(b.course_code)
    )
  const multiClass = courses.filter(
    (c) => classes.filter((k) => k.course_code === c.course_code).length > 1
  )
  const defaultFocus =
    [...multiClass].sort((a, b) => (b.failure_rate ?? 0) - (a.failure_rate ?? 0))[0]?.course_code ??
    ''
  const focusCode = multiClass.some((c) => c.course_code === focusCourse)
    ? focusCourse
    : defaultFocus
  const focus = courses.find((c) => c.course_code === focusCode)
  const focusClasses = classes.filter((c) => c.course_code === focusCode)

  const lagging = classes
    .filter((c) => c.pending_count > 0)
    .sort((a, b) => b.pending_count - a.pending_count || a.class_code.localeCompare(b.class_code))
  const courseByCode = new Map(courses.map((c) => [c.course_code, c]))

  const selectCourse = (code: string) => {
    setFocusCourse(code)
    document.getElementById('class-compare')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<BarChart3 />}
        title="Kết quả học tập"
        description="Học phần, lớp nào có kết quả bất thường, điểm phân bố ra sao và ai còn nợ điểm."
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <PeriodSelect
          periods={data?.periods ?? []}
          value={
            periodKey ||
            (data?.period ? `${data.period.academic_year}|${data.period.semester_code}` : '')
          }
          onChange={setPeriodKey}
        />
        {!byStudent && faculties.length > 0 && (
          <select
            aria-label="Khoa"
            className={filterControlClassName}
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
          >
            <option value="">Tất cả khoa</option>
            {faculties.map((f) => (
              <option key={f.faculty_code} value={f.faculty_code}>
                {f.faculty_name}
              </option>
            ))}
          </select>
        )}
        <span className="ml-auto flex items-center gap-3 text-xs text-slate-500">
          {data?.published_at && <>Số liệu công bố {formatDateTime(data.published_at)}</>}
          <Link
            href="/manager/reports"
            className="inline-flex items-center gap-1 font-semibold text-[#BE123C] hover:underline"
          >
            <FileText className="size-3.5" aria-hidden="true" />
            Tải báo cáo PDF
          </Link>
        </span>
      </div>

      {query.isPending ? (
        <LoadingState label="Đang tải kết quả học tập…" />
      ) : query.isError ? (
        <ErrorState
          message={getApiErrorMessage(query.error, 'Không tải được kết quả học tập.')}
          onRetry={() => void query.refetch()}
        />
      ) : !data?.period ? (
        <Muted>Chưa có kết quả học tập đã công bố.</Muted>
      ) : (
        <>
          <KpiCardGrid label="Chỉ số kết quả học tập" columns={4}>
            <KpiCard
              label="Tỷ lệ đạt"
              icon={<GraduationCap className="size-4" />}
              accent="green"
              value={fmtPct(overallPass)}
              tone={delta?.worse ? 'bad' : 'neutral'}
              context={
                delta?.text ??
                `${formatNumber(graded - failed)}/${formatNumber(graded)} lượt có điểm`
              }
            />
            <KpiCard
              label="Học phần cần rà soát"
              icon={<SearchCheck className="size-4" />}
              accent="rose"
              value={formatNumber(flagged.length)}
              tone={flagged.length ? 'bad' : 'neutral'}
              context={`trên ${formatNumber(courses.length)} học phần • không đạt trên ${fmtPct(alert)}`}
            />
            <KpiCard
              label="Tiến độ nhập điểm"
              icon={<ClipboardCheck className="size-4" />}
              accent="amber"
              value={fmtPct(completion)}
              tone={completion != null && completion < target ? 'warn' : 'neutral'}
              context={
                pending
                  ? `còn ${formatNumber(pending)} lượt chưa có điểm • mục tiêu ${fmtPct(target)}`
                  : `đã nhập đủ • mục tiêu ${fmtPct(target)}`
              }
            />
            <KpiCard
              label="Điểm trung bình"
              icon={<TrendingUp className="size-4" />}
              accent="brand"
              value={fmtScore(avgScore)}
              context={
                scored
                  ? `điểm tổng kết hệ 10 • ${formatNumber(scored)} lượt`
                  : 'chưa có điểm tổng kết'
              }
            />
          </KpiCardGrid>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title={<SectionTitle index={1}>Phân bố điểm tổng kết</SectionTitle>}
              subtitle="Số lượt theo thang điểm chữ A–F"
            >
              {scoreChart ? (
                <DecisionChartView variant="columns" chart={scoreChart} minBars={1} />
              ) : (
                <Muted>
                  {faculty
                    ? 'Phân bố điểm hiện chỉ xem được cho toàn phòng. Bỏ lọc khoa để xem.'
                    : 'Chưa đọc được điểm tổng kết của học kỳ này.'}
                </Muted>
              )}
            </Card>
            <Card
              title={<SectionTitle index={2}>Phân bố học phần theo tỷ lệ đạt</SectionTitle>}
              subtitle="Số học phần trong từng mức tỷ lệ đạt"
            >
              <DecisionChartView
                variant="columns"
                chart={buildDistributionChart(courses, passLine)}
                minBars={1}
              />
            </Card>
          </div>

          <Card
            title="Học phần có sinh viên không đạt"
            subtitle="Xếp theo tỷ lệ không đạt cao nhất. Bấm để so sánh các lớp của học phần."
          >
            {withFailures.length === 0 ? (
              <GoodNews testId="no-failures">
                Cả {formatNumber(courses.length)} học phần đều không có sinh viên trượt.
              </GoodNews>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="failing-courses">
                  <thead className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Học phần</th>
                      <th className="py-2 pr-3 text-right font-medium">Không đạt</th>
                      <th className="py-2 pr-3 text-right font-medium">Tỷ lệ đạt</th>
                      <th className="py-2 text-right font-medium">Điểm TB</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {withFailures.slice(0, TOP_N).map((c) => (
                      <tr
                        key={c.course_code}
                        className="cursor-pointer hover:bg-rose-50/40"
                        onClick={() => selectCourse(c.course_code)}
                      >
                        <td className="py-2 pr-3 text-[#172033]">{courseName(c)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {formatNumber(c.failed_count)}/{formatNumber(c.graded_count)}
                        </td>
                        <td
                          className={cn(
                            'py-2 pr-3 text-right font-semibold tabular-nums',
                            (c.failure_rate ?? 0) > alert ? 'text-rose-700' : 'text-amber-700'
                          )}
                        >
                          {fmtPct(passRate(c))}
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          {fmtScore(c.avg_total_score)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {withFailures.length > TOP_N && (
                  <p className="pt-2 text-xs text-slate-500">
                    và {formatNumber(withFailures.length - TOP_N)} học phần khác ·{' '}
                    <a href="#all-courses" className="font-semibold text-[#BE123C] hover:underline">
                      Xem tất cả
                    </a>
                  </p>
                )}
              </div>
            )}
          </Card>

          <div id="class-compare" className="scroll-mt-4">
            <Card
              title={<SectionTitle index={3}>So sánh tỷ lệ đạt giữa các lớp</SectionTitle>}
              subtitle="Lớp thấp hơn hẳn các lớp khác thường do cách dạy, cách chấm, không do học phần"
            >
              {!focus ? (
                <Muted>Chưa có học phần nào mở từ 2 lớp trở lên để so sánh.</Muted>
              ) : (
                <div className="space-y-3">
                  <select
                    aria-label="Học phần so sánh"
                    className={filterControlClassName}
                    value={focusCode}
                    onChange={(e) => setFocusCourse(e.target.value)}
                  >
                    {multiClass.map((c) => (
                      <option key={c.course_code} value={c.course_code}>
                        {courseName(c)}
                      </option>
                    ))}
                  </select>
                  <DecisionChartView
                    variant="columns"
                    chart={buildClassChart(focusClasses, focus)}
                    minBars={1}
                  />
                  <ClassTable classes={focusClasses} />
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title={<SectionTitle index={4}>Lớp chưa nhập đủ điểm</SectionTitle>}
              subtitle="Xếp theo số lượt còn thiếu điểm, nhiều nhất trước"
            >
              {lagging.length === 0 ? (
                <GoodNews testId="no-pending">Tất cả lớp đã nhập đủ điểm.</GoodNews>
              ) : (
                <ul className="divide-y divide-slate-100" data-testid="pending-classes">
                  {lagging.slice(0, TOP_N).map((c) => {
                    const course = courseByCode.get(c.course_code)
                    return (
                      <li
                        key={c.class_code}
                        className="flex items-center justify-between gap-3 py-2 text-sm"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[#172033]">
                            {c.lecturer_name ?? c.lecturer_code ?? 'Chưa rõ giảng viên'}
                          </span>
                          <span className="block truncate text-xs text-slate-500">
                            {course?.course_name ?? c.course_code} · {c.class_code}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-amber-700">
                          còn {formatNumber(c.pending_count)} lượt
                        </span>
                      </li>
                    )
                  })}
                  {lagging.length > TOP_N && (
                    <li className="pt-2 text-xs text-slate-500">
                      và {formatNumber(lagging.length - TOP_N)} lớp khác
                    </li>
                  )}
                </ul>
              )}
            </Card>
            <Card
              title={<SectionTitle index={5}>Tỷ lệ đạt theo khoa</SectionTitle>}
              subtitle={
                byStudent
                  ? 'Tỷ lệ đạt theo khoa của sinh viên'
                  : 'Tỷ lệ đạt theo khoa quản lý học phần'
              }
            >
              {faculties.length > 0 ? (
                <div className="space-y-2">
                  <DecisionChartView
                    variant="columns"
                    chart={buildFacultyChart(faculties, passLine, !byStudent)}
                    minBars={1}
                    onBarClick={
                      byStudent
                        ? undefined
                        : (label) => {
                            const code = faculties.find(
                              (f) => f.faculty_name === label
                            )?.faculty_code
                            if (code) setFaculty(code)
                          }
                    }
                  />
                  {byStudent && (
                    <p className="text-xs text-slate-500">
                      Học phần chưa gắn khoa trong khung chương trình, nên tỷ lệ tính theo khoa của
                      sinh viên.
                    </p>
                  )}
                </div>
              ) : (
                <Muted>
                  Chưa xem được theo khoa:{' '}
                  {formatNumber(data.unmapped_course_count ?? courses.length)} học phần chưa gắn vào
                  chương trình đào tạo nào.{' '}
                  <Link
                    href="/manager/supervision?tab=checks"
                    className="font-semibold text-[#BE123C] hover:underline"
                  >
                    Xem chỗ thiếu
                  </Link>
                </Muted>
              )}
            </Card>
          </div>

          <AllCoursesTable
            courses={courses}
            classes={data.classes}
            faculties={byStudent ? [] : faculties}
            faculty={faculty}
            onFacultyChange={setFaculty}
            // Bảng tự mở lớp ngay dưới dòng; chỉ đổi học phần so sánh ở mục 3, không cuộn đi.
            onSelectCourse={setFocusCourse}
            target={target}
            passLine={passLine}
          />
        </>
      )}
    </div>
  )
}
