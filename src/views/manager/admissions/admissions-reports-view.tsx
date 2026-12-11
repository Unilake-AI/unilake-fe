'use client'

import { useState } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileSpreadsheet, GraduationCap, Printer, ScrollText, UserCheck } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_AdmissionsExports,
  API_AdmissionsInsights,
  API_AdmissionsList,
  API_AdmissionsListExcel,
  API_AdmissionsReport,
  API_AdmissionsReportPdf,
} from '@/api/manager/admissions-insights'
import type {
  AdmissionInsights,
  AdmissionListKind,
  AdmissionReportKind,
  InsightFilters,
  ReportExportItem,
} from '@/api/manager/admissions-insights'
import { API_ManagerDashboard } from '@/api/manager/analytics'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { Paging } from '../report-parts'
import { SemesterReportPreview } from '../semester-report-section'

/** Báo cáo tổng hợp: mỗi báo cáo ứng với một trang phân tích, số liệu khớp với trang đó. */
export const REPORTS: {
  kind: AdmissionReportKind
  title: string
  detail: string
  icon: typeof ScrollText
  file: string
}[] = [
  {
    kind: 'season',
    title: 'Báo cáo mùa tuyển sinh',
    detail: 'Hồ sơ theo ngành, phương thức, tỉnh; so với cùng kỳ năm trước',
    icon: ScrollText,
    file: 'bao-cao-mua-tuyen-sinh',
  },
  {
    kind: 'results',
    title: 'Báo cáo kết quả xét tuyển',
    detail: 'Tỷ lệ trúng tuyển, điểm trúng tuyển thấp nhất theo ngành, hồ sơ chờ lâu',
    icon: GraduationCap,
    file: 'bao-cao-ket-qua-xet-tuyen',
  },
  {
    kind: 'enrollment',
    title: 'Báo cáo nhập học',
    detail: 'Tỷ lệ xác nhận theo ngành và khoảng điểm, thí sinh chưa trả lời',
    icon: UserCheck,
    file: 'bao-cao-nhap-hoc',
  },
]

/** Danh sách xuất Excel; `count` lấy từ cùng số liệu của trang phân tích để báo trước số dòng. */
export const LISTS: {
  kind: AdmissionListKind
  title: string
  detail: string
  count: (data: AdmissionInsights) => number
}[] = [
  {
    kind: 'applications',
    title: 'Hồ sơ xét tuyển',
    detail: 'Tất cả hồ sơ trong năm',
    count: (d) => d.totals.applications,
  },
  {
    kind: 'results',
    title: 'Kết quả xét tuyển',
    detail: 'Hồ sơ đã có kết quả',
    count: (d) => d.totals.decided,
  },
  {
    kind: 'enrollment',
    title: 'Xác nhận nhập học',
    detail: 'Thí sinh trúng tuyển và trạng thái nhập học',
    count: (d) => d.totals.admitted,
  },
  {
    kind: 'pending',
    title: 'Hồ sơ chờ kết quả',
    detail: 'Chưa có kết quả, nộp sớm nhất ở trên',
    count: (d) => d.totals.pending,
  },
  {
    kind: 'awaiting',
    title: 'Trúng tuyển chưa trả lời',
    detail: 'Cần liên hệ, điểm cao ở trên',
    count: (d) => d.totals.awaiting,
  },
]

const FILTER_KEYS = ['major_code', 'method_code'] as const
const PAGE = 20
const HISTORY_KEY = ['manager', 'admissions-exports']

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function cell(value: string | number | null) {
  if (value === null || value === '') return '—'
  if (typeof value === 'number') return formatNumber(value)
  const date = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return date ? `${date[3]}/${date[2]}/${date[1]}` : value
}

export function AdmissionsReports() {
  const [filters, setFilters] = useState<InsightFilters>({})
  const insights = useQuery({
    queryKey: ['manager', 'admissions-insights', filters],
    queryFn: () => API_AdmissionsInsights(filters),
    placeholderData: (prev) => prev,
  })
  // Ngành/phương thức để lọc (dùng chung cache với trang tổng quan).
  const options = useQuery({
    queryKey: ['manager', 'dashboard', 'admissions', {}],
    queryFn: () => API_ManagerDashboard({ domain: 'admissions' }),
    retry: false,
  })
  const data = insights.data
  const groups = (options.data?.filters ?? []).filter((g) =>
    (FILTER_KEYS as readonly string[]).includes(g.key)
  )
  // Gửi năm đang hiển thị để báo cáo, danh sách và số đếm cùng một năm.
  const scope: InsightFilters = {
    ...filters,
    year_label: filters.year_label ?? data?.selected_year ?? undefined,
  }

  function setFilter(key: keyof InsightFilters, value: string) {
    setFilters((prev) => {
      const next = { ...prev }
      if (value) next[key] = value
      else delete next[key]
      if (key === 'year_label' && next.compare_year === value) delete next.compare_year
      return next
    })
  }

  return (
    <div className="space-y-4">
      <div
        className="flex flex-wrap items-center gap-2 rounded-xl border bg-white px-4 py-3"
        role="group"
        aria-label="Phạm vi báo cáo"
      >
        <span className="mr-1 text-sm font-medium text-slate-700">Phạm vi báo cáo</span>
        {data && data.years.length > 0 && (
          <select
            aria-label="Năm tuyển sinh"
            className={filterControlClassName}
            value={scope.year_label ?? ''}
            onChange={(e) => setFilter('year_label', e.target.value)}
          >
            {[...data.years].reverse().map((year) => (
              <option key={year} value={year}>
                Năm {year}
              </option>
            ))}
          </select>
        )}
        {data && data.years.length > 1 && (
          <select
            aria-label="So với năm"
            className={filterControlClassName}
            value={filters.compare_year ?? data.previous_year ?? ''}
            onChange={(e) => setFilter('compare_year', e.target.value)}
          >
            {!data.previous_year && <option value="">Không so sánh</option>}
            {[...data.years]
              .reverse()
              .filter((year) => year !== data.selected_year)
              .map((year) => (
                <option key={year} value={year}>
                  So với năm {year}
                </option>
              ))}
          </select>
        )}
        {groups.map((group) => (
          <select
            key={group.key}
            aria-label={group.label}
            className={filterControlClassName}
            value={filters[group.key as keyof InsightFilters] ?? ''}
            onChange={(e) => setFilter(group.key as keyof InsightFilters, e.target.value)}
          >
            <option value="">{group.label}: tất cả</option>
            {group.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label || opt.value}
              </option>
            ))}
          </select>
        ))}
        {Object.keys(filters).length > 0 && (
          <Button variant="outline" onClick={() => setFilters({})}>
            Xóa lọc
          </Button>
        )}
      </div>

      {insights.isPending ? (
        <LoadingState label="Đang tải số liệu tuyển sinh…" />
      ) : insights.isError ? (
        <ErrorState
          message={getApiErrorMessage(insights.error, 'Không thể tải số liệu tuyển sinh.')}
          onRetry={() => void insights.refetch()}
        />
      ) : data && !data.years.length ? (
        <EmptyState
          title="Chưa có hồ sơ tuyển sinh để lập báo cáo"
          description="Báo cáo có số liệu sau khi Phòng Tuyển sinh nạp và công bố hồ sơ."
        />
      ) : (
        data && (
          <>
            <SummaryReports scope={scope} />
            <ListExport scope={scope} data={data} />
            <ExportHistory />
          </>
        )
      )}
    </div>
  )
}

function SummaryReports({ scope }: { scope: InsightFilters }) {
  const [kind, setKind] = useState<AdmissionReportKind | null>(null)
  const meta = REPORTS.find((r) => r.kind === kind)
  const report = useQuery({
    queryKey: ['manager', 'admissions-report', kind, scope],
    queryFn: () => API_AdmissionsReport(kind!, scope),
    enabled: kind != null,
    retry: false,
  })
  const client = useQueryClient()
  const download = useMutation({
    mutationFn: async () => {
      const blob = await API_AdmissionsReportPdf(kind!, scope)
      save(blob, `${meta!.file}-${scope.year_label ?? 'tuyen-sinh'}.pdf`)
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: HISTORY_KEY }),
  })

  return (
    <Card
      title="Báo cáo tổng hợp"
      subtitle="Bản PDF có câu kết luận, chỉ số chính và bảng theo ngành. Số liệu khớp với các trang phân tích."
    >
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="Loại báo cáo">
          {REPORTS.map(({ kind: k, title, detail, icon: Icon }) => {
            const active = k === kind
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setKind(k)
                  download.reset()
                }}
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

        {!kind ? (
          <p className="text-sm text-slate-600">Chọn một báo cáo để xem trước và tải PDF.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                icon={<Printer className="size-4" />}
                disabled={!report.isSuccess || download.isPending}
                onClick={() => download.mutate()}
              >
                {download.isPending ? 'Đang tạo PDF…' : 'Tải PDF'}
              </Button>
              {download.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {getApiErrorMessage(download.error, 'Không thể tạo PDF. Hãy thử lại.')}
                </p>
              )}
            </div>
            {report.isPending ? (
              <LoadingState label="Đang lập báo cáo…" />
            ) : report.isError ? (
              <ErrorState
                message={getApiErrorMessage(report.error, 'Không thể lập báo cáo.')}
                onRetry={() => void report.refetch()}
              />
            ) : (
              report.data && <SemesterReportPreview report={report.data} />
            )}
          </>
        )}
      </div>
    </Card>
  )
}

function ListExport({ scope, data }: { scope: InsightFilters; data: AdmissionInsights }) {
  const [kind, setKind] = useState<AdmissionListKind>('applications')
  const [page, setPage] = useState(0)
  const { compare_year: _ignored, ...listScope } = scope
  const meta = LISTS.find((l) => l.kind === kind) ?? LISTS[0]!
  const expected = meta.count(data)
  const preview = useQuery({
    queryKey: ['manager', 'admissions-list', kind, listScope, page],
    queryFn: () => API_AdmissionsList(kind, { ...listScope, limit: PAGE, offset: page * PAGE }),
    placeholderData: (prev) => prev,
    retry: false,
  })
  const client = useQueryClient()
  const download = useMutation({
    mutationFn: async () => {
      const blob = await API_AdmissionsListExcel(kind, listScope)
      save(blob, `tuyen-sinh-${kind}-${listScope.year_label ?? ''}.xlsx`)
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: HISTORY_KEY }),
  })
  const rows = preview.data?.rows ?? []

  return (
    <Card
      title="Xuất danh sách chi tiết"
      subtitle={`Mỗi hồ sơ một dòng, năm ${data.selected_year ?? ''}, theo ngành và phương thức đang lọc.`}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Danh sách">
          {LISTS.map((item) => {
            const active = item.kind === kind
            return (
              <button
                key={item.kind}
                type="button"
                role="radio"
                aria-checked={active}
                title={item.detail}
                aria-label={`${item.title}, ${formatNumber(item.count(data))} hồ sơ`}
                onClick={() => {
                  setKind(item.kind)
                  setPage(0)
                  download.reset()
                }}
                className={cn(
                  'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE123C]',
                  active
                    ? 'border-[#BE123C]/50 bg-rose-50 font-medium text-[#9F1239]'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                )}
              >
                {item.title}
                <span className="text-xs tabular-nums text-slate-500">
                  {formatNumber(item.count(data))}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5">
          <p className="text-sm text-slate-700">
            <span className="font-medium">{meta.title}</span> · {meta.detail}.{' '}
            {expected ? (
              <>
                Sẽ xuất <span className="font-semibold tabular-nums">{formatNumber(expected)}</span>{' '}
                hồ sơ.
              </>
            ) : (
              'Không có hồ sơ nào trong phạm vi này.'
            )}
          </p>
          <Button
            variant="outline"
            icon={<FileSpreadsheet className="size-4" />}
            disabled={!expected || download.isPending}
            onClick={() => download.mutate()}
          >
            {download.isPending ? 'Đang tạo tệp…' : 'Tải Excel'}
          </Button>
        </div>
        {download.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getApiErrorMessage(download.error, 'Không thể tạo tệp Excel. Hãy thử lại.')}
          </p>
        )}

        {preview.isPending ? (
          <LoadingState label="Đang tải danh sách…" />
        ) : preview.isError ? (
          <ErrorState
            message={getApiErrorMessage(preview.error, 'Không thể tải danh sách.')}
            onRetry={() => void preview.refetch()}
          />
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-600">Không có hồ sơ nào để xem trước.</p>
        ) : (
          preview.data && (
            <div aria-busy={preview.isFetching}>
              <div
                className="overflow-x-auto rounded-lg border"
                role="region"
                aria-label={`Xem trước: ${meta.title}`}
                tabIndex={0}
              >
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      {preview.data.columns.map((column) => (
                        <th
                          key={column}
                          scope="col"
                          className="whitespace-nowrap px-3 py-2 font-medium"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={preview.data.offset + index} className="border-t">
                        {row.map((value, i) => (
                          <td
                            key={preview.data.columns[i]}
                            className={cn(
                              'whitespace-nowrap px-3 py-2',
                              typeof value === 'number' && 'tabular-nums'
                            )}
                          >
                            {cell(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paging page={page} setPage={setPage} size={PAGE} total={preview.data.total} />
            </div>
          )
        )}
      </div>
    </Card>
  )
}

/** Tải lại một lần xuất: cùng loại và bộ lọc, số liệu là số liệu hiện tại. */
async function regenerate(item: ReportExportItem) {
  if (item.export_kind === 'report') {
    const meta = REPORTS.find((r) => r.kind === item.code)
    const blob = await API_AdmissionsReportPdf(item.code as AdmissionReportKind, item.params)
    save(blob, `${meta?.file ?? 'bao-cao-tuyen-sinh'}-${item.params.year_label ?? ''}.pdf`)
  } else {
    const blob = await API_AdmissionsListExcel(item.code as AdmissionListKind, item.params)
    save(blob, `tuyen-sinh-${item.code}-${item.params.year_label ?? ''}.xlsx`)
  }
}

function ExportHistory() {
  const client = useQueryClient()
  const history = useQuery({
    queryKey: HISTORY_KEY,
    queryFn: () => API_AdmissionsExports(10),
    retry: false,
  })
  const again = useMutation({
    mutationFn: regenerate,
    onSuccess: () => void client.invalidateQueries({ queryKey: HISTORY_KEY }),
  })
  const items = history.data?.items ?? []

  return (
    <Card
      title="Đã xuất gần đây"
      subtitle="Báo cáo và danh sách trưởng phòng đã tải. Tạo lại dùng cùng bộ lọc với số liệu mới nhất."
    >
      {history.isPending ? (
        <LoadingState label="Đang tải lịch sử…" />
      ) : history.isError ? (
        <ErrorState
          message={getApiErrorMessage(history.error, 'Không thể tải lịch sử xuất.')}
          onRetry={() => void history.refetch()}
        />
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-600">
          Chưa có lần xuất nào. Các tệp PDF và Excel tải ở trên sẽ hiện tại đây.
        </p>
      ) : (
        <div className="space-y-2">
          <ul className="divide-y rounded-lg border">
            {items.map((item) => {
              const busy = again.isPending && again.variables?.export_id === item.export_id
              const Icon = item.file_format === 'pdf' ? Printer : FileSpreadsheet
              return (
                <li
                  key={item.export_id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Icon className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#172033]">
                        {item.title}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          · {item.file_format === 'pdf' ? 'PDF' : 'Excel'}
                          {item.row_count != null && ` · ${formatNumber(item.row_count)} hồ sơ`}
                        </span>
                      </p>
                      <p className="text-xs text-slate-600">
                        {item.scope_label && `${item.scope_label} · `}
                        {item.mine ? 'Bạn' : item.exported_by} · {formatDateTime(item.created_at)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    disabled={again.isPending}
                    aria-label={`Tạo lại ${item.title}, ${item.scope_label ?? ''}`}
                    onClick={() => again.mutate(item)}
                  >
                    {busy ? 'Đang tạo…' : 'Tạo lại'}
                  </Button>
                </li>
              )
            })}
          </ul>
          {again.isError && (
            <p role="alert" className="text-sm text-destructive">
              {getApiErrorMessage(again.error, 'Không thể tạo lại tệp. Hãy thử lại.')}
            </p>
          )}
        </div>
      )}
    </Card>
  )
}
