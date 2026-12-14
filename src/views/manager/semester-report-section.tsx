'use client'

import { useState } from 'react'

import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertCircle, ClipboardList, FileText, Printer, ShieldCheck, Users } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ManagerCourseResults,
  API_ManagerPeriodicReport,
  API_ManagerPeriodicReportPdf,
} from '@/api/manager/analytics'
import type {
  PeriodicReportKind,
  SemesterReport,
  SemesterReportParams,
} from '@/api/manager/analytics'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  ErrorState,
  LoadingState,
  formatDateTime,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { PeriodSelect } from './period-select'

/**
 * Danh mục báo cáo định kỳ. `byPeriod`: có chọn học kỳ và khoa không (báo cáo chất lượng dữ liệu
 * là tình trạng hiện tại nên không có). `file`: phần đầu tên file PDF, trùng với tên backend đặt.
 */
const REPORTS: {
  kind: PeriodicReportKind
  title: string
  detail: string
  icon: typeof FileText
  byPeriod: boolean
  file: string
}[] = [
  {
    kind: 'results',
    title: 'Kết quả học tập học kỳ',
    detail: 'Kết luận, học phần cần rà soát, theo khoa, theo lớp, tiến độ nhập điểm',
    icon: FileText,
    byPeriod: true,
    file: 'bao-cao-ket-qua-hoc-tap',
  },
  {
    kind: 'teaching',
    title: 'Tổ chức giảng dạy',
    detail: 'Lớp vắng hoặc vượt sức chứa, lớp chưa có giảng viên, phân công giảng viên',
    icon: ClipboardList,
    byPeriod: true,
    file: 'bao-cao-to-chuc-giang-day',
  },
  {
    kind: 'scale',
    title: 'Quy mô đào tạo',
    detail: 'Sinh viên theo khoa, ngành, khóa; chương trình chưa có sinh viên',
    icon: Users,
    byPeriod: true,
    file: 'bao-cao-quy-mo-dao-tao',
  },
  {
    kind: 'quality',
    title: 'Chất lượng dữ liệu',
    detail: 'Bộ dữ liệu đạt chuẩn, chỗ thiếu hoặc không khớp, phiếu lỗi',
    icon: ShieldCheck,
    byPeriod: false,
    file: 'bao-cao-chat-luong-du-lieu',
  },
]

export function SemesterReportPreview({ report }: { report: SemesterReport }) {
  return (
    <article className="space-y-5" data-testid="semester-report">
      <header className="space-y-1 border-b border-slate-200 pb-3">
        <h2 className="text-xl font-semibold text-[#BE123C]">{report.title}</h2>
        <p className="text-xs text-slate-500">
          {report.department} · {report.period_label}
          {report.faculty_label ? ` · ${report.faculty_label}` : ''}
          {report.published_at ? ` · Số liệu công bố ${formatDateTime(report.published_at)}` : ''}
        </p>
      </header>

      <section
        className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3"
        data-testid="report-conclusion"
      >
        <h3 className="mb-1 text-sm font-semibold text-[#172033]">Kết luận</h3>
        <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-800">
          {report.conclusion.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <div
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        role="group"
        aria-label="Chỉ số báo cáo"
      >
        {report.kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">{kpi.label}</p>
            <p className="text-2xl font-bold tabular-nums text-[#172033]">{kpi.value}</p>
            <p className="text-xs text-slate-500">{kpi.context}</p>
          </div>
        ))}
      </div>

      {report.sections.map((section, idx) => {
        const biggest = Math.max(1, ...section.bands.map((b) => b.count))
        const table = section.table
        return (
          <section
            key={section.key}
            className="space-y-2"
            data-testid={`report-section-${section.key}`}
          >
            <h3 className="text-base font-semibold text-[#172033]">
              {idx + 1}. {section.title}
            </h3>
            {section.takeaway && <p className="text-sm text-slate-700">{section.takeaway}</p>}
            {section.bands.length > 0 && (
              <ul className="max-w-xl space-y-1.5">
                {section.bands.map((band) => (
                  <li
                    key={band.label}
                    className="grid grid-cols-[9rem_1fr_6rem] items-center gap-3 text-xs"
                  >
                    <span className="text-slate-600">{band.label}</span>
                    <span className="h-2 rounded-full bg-slate-100">
                      <span
                        className={cn(
                          'block h-2 rounded-full',
                          // Chỉ tô đỏ mức có vấn đề (backend đánh dấu tone="bad") khi thật sự có mục.
                          band.tone === 'bad' && band.count ? 'bg-[#BE123C]' : 'bg-slate-400'
                        )}
                        style={{ width: `${(band.count * 100) / biggest}%` }}
                      />
                    </span>
                    <span className="tabular-nums text-slate-700">
                      {band.count.toLocaleString('vi-VN')} {band.unit ?? 'học phần'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {table &&
              (table.rows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#BE123C] text-left text-xs text-white">
                      <tr>
                        {table.columns.map((col) => (
                          <th key={col} className="px-3 py-2 font-medium">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {table.rows.map((row) => (
                        <tr key={row.join('|')} className="even:bg-rose-50/40">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-1.5 text-slate-700">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {table.note && <p className="pt-1 text-xs text-slate-500">{table.note}</p>}
                </div>
              ) : (
                table.empty_text && <p className="text-xs text-slate-500">{table.empty_text}</p>
              ))}
          </section>
        )
      })}

      {report.data_warnings.length > 0 && (
        <section className="space-y-1" data-testid="report-warnings">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
            <AlertCircle className="size-4" aria-hidden="true" />
            Lưu ý về dữ liệu
          </h3>
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-slate-600">
            {report.data_warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-xs text-slate-500">{report.thresholds_note}</p>
    </article>
  )
}

/**
 * Báo cáo định kỳ của Phòng Đào tạo: chọn loại báo cáo, chọn học kỳ (và khoa) nếu báo cáo theo kỳ,
 * xem trước rồi tải PDF. Danh sách học kỳ và khoa lấy từ kết quả học tập đã công bố.
 */
export function SemesterReportSection() {
  const [kind, setKind] = useState<PeriodicReportKind>('results')
  const [periodKey, setPeriodKey] = useState('')
  const [faculty, setFaculty] = useState('')
  // Tham số của lần bấm "Xem trước" gần nhất; null khi chưa xem (đổi loại báo cáo cũng đặt lại).
  const [applied, setApplied] = useState<{
    kind: PeriodicReportKind
    params: SemesterReportParams
  } | null>(null)
  const meta = REPORTS.find((r) => r.kind === kind) ?? REPORTS[0]!

  const resultsQuery = useQuery({
    queryKey: ['manager', 'course-results', ''],
    queryFn: () => API_ManagerCourseResults({}),
    retry: false,
  })
  const periods = resultsQuery.data?.periods ?? []
  const faculties = resultsQuery.data?.faculties ?? []
  const current = resultsQuery.data?.period
  const selectedKey =
    periodKey || (current ? `${current.academic_year}|${current.semester_code}` : '')
  const [academicYear, semesterCode] = selectedKey ? selectedKey.split('|') : [undefined, undefined]
  // Báo cáo không theo kỳ thì không gửi học kỳ/khoa (backend cũng bỏ qua).
  const params: SemesterReportParams = meta.byPeriod
    ? {
        academic_year: academicYear,
        semester_code: semesterCode,
        faculty_code: faculty || undefined,
      }
    : {}

  const reportQuery = useQuery({
    queryKey: ['manager', 'periodic-report', applied],
    queryFn: () => API_ManagerPeriodicReport(applied!.kind, applied!.params),
    enabled: applied != null,
    retry: false,
  })
  const download = useMutation({
    mutationFn: async () => {
      const blob = await API_ManagerPeriodicReportPdf(kind, params)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      const suffix = meta.byPeriod
        ? (semesterCode ?? 'hoc-ky')
        : new Date().toISOString().slice(0, 10).replaceAll('-', '')
      link.download = `${meta.file}-${suffix.toLowerCase()}.pdf`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
  })

  function choose(next: PeriodicReportKind) {
    setKind(next)
    setApplied(null)
    download.reset()
  }

  // Báo cáo theo kỳ cần ít nhất một học kỳ đã có kết quả; báo cáo chất lượng thì luôn lập được.
  const needsPeriods = meta.byPeriod && !resultsQuery.isPending && periods.length === 0

  return (
    <Card
      title="Báo cáo định kỳ"
      subtitle="Chọn báo cáo, xem trước rồi tải PDF. Số liệu khớp với các trang tương ứng."
    >
      <div className="space-y-4">
        <div
          className="grid gap-3 md:grid-cols-2 lg:grid-cols-4"
          role="radiogroup"
          aria-label="Loại báo cáo"
        >
          {REPORTS.map(({ kind: k, title, detail, icon: Icon }) => {
            const active = k === kind
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(k)}
                data-testid={`report-card-${k}`}
                className={cn(
                  'rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE123C]',
                  active
                    ? 'border-2 border-[#BE123C]/40 bg-rose-50/40'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                )}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-[#172033]">
                  <Icon
                    className={cn('size-4', active ? 'text-[#BE123C]' : 'text-slate-500')}
                    aria-hidden="true"
                  />
                  {title}
                </span>
                <span className="mt-1 block text-xs text-slate-600">{detail}</span>
              </button>
            )
          })}
        </div>

        {meta.byPeriod && resultsQuery.isPending ? (
          <LoadingState label="Đang tải danh sách học kỳ…" />
        ) : needsPeriods ? (
          <p className="rounded-lg bg-slate-50 px-3.5 py-3 text-sm text-slate-600">
            Chưa có kết quả học tập đã công bố để lập báo cáo.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {meta.byPeriod ? (
              <>
                <PeriodSelect
                  label="Học kỳ báo cáo"
                  periods={periods}
                  value={selectedKey}
                  onChange={setPeriodKey}
                />
                {faculties.length > 0 && (
                  <select
                    aria-label="Khoa báo cáo"
                    className={filterControlClassName}
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                  >
                    <option value="">Toàn phòng</option>
                    {faculties.map((f) => (
                      <option key={f.faculty_code} value={f.faculty_code}>
                        {f.faculty_name}
                      </option>
                    ))}
                  </select>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-600" data-testid="report-current-state">
                Tình trạng dữ liệu tại thời điểm tạo báo cáo.
              </p>
            )}
            <Button variant="outline" onClick={() => setApplied({ kind, params: { ...params } })}>
              Xem trước báo cáo
            </Button>
            <Button onClick={() => download.mutate()} disabled={download.isPending}>
              <Printer className="size-4" aria-hidden="true" />
              {download.isPending ? 'Đang tạo PDF…' : 'Tải PDF'}
            </Button>
          </div>
        )}
        {download.isError && (
          <p className="text-sm text-rose-700">
            {getApiErrorMessage(download.error, 'Không tạo được file PDF.')}
          </p>
        )}

        {applied &&
          (reportQuery.isPending ? (
            <LoadingState label="Đang lập báo cáo…" />
          ) : reportQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(reportQuery.error, 'Không lập được báo cáo.')}
              onRetry={() => void reportQuery.refetch()}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <SemesterReportPreview report={reportQuery.data} />
            </div>
          ))}
      </div>
    </Card>
  )
}
