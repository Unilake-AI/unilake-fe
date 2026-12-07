'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, Printer } from 'lucide-react'

import { http } from '@/api/http'
import { API_ManagerCatalog } from '@/api/manager/catalog'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatDateTime,
} from '@/components/page/page-parts'

import { AnalyticsCharts } from './analytics-charts'
import { ManagerGate, Paging, number } from './report-parts'

type Format = 'pdf' | 'xlsx'
type Report = {
  code: string
  title: string
  category: string
  date_label: string
  supports_search: boolean
  chart?: boolean
  formats: Format[]
}
type Cell = string | number | null
type ReportPreview = {
  report?: Report
  department: string
  created_at: string
  status: 'READY' | 'NO_DATA' | 'NOT_UPDATED'
  note: string | null
  total: number
  offset: number
  columns: string[]
  rows: Cell[][]
  summary: [string, number][]
  filters: Record<string, string | null>
}
type Filters = { report: string; dataset: string; start: string; end: string; search: string }
const blank: Filters = { report: '', dataset: '', start: '', end: '', search: '' }
const pageSize = 25
const formats = { pdf: 'PDF', xlsx: 'Excel' }

function reportCell(value: Cell) {
  if (value === null) return 'Chưa có'
  if (typeof value === 'number') return number(value)
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return formatDateTime(value)
  const date = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return date ? `${date[3]}/${date[2]}/${date[1]}` : value
}

export function ManagerReportCenter({ explore = false }: { explore?: boolean } = {}) {
  const [selectedDomain, setSelectedDomain] = useState('')
  return (
    <ManagerGate>
      {(context) => {
        const domain =
          context.domains.find((item) => item.domain === selectedDomain)?.domain ??
          context.default_domain ??
          context.domains[0]?.domain
        if (!domain) return <EmptyState title="Chưa có phạm vi báo cáo" />
        return (
          <div className="space-y-4" data-manager-analytics="">
            <PageHeader
              title={explore ? 'Phân tích số liệu phòng ban' : 'Báo cáo và thống kê'}
              breadcrumb={['Quản lý phòng ban', 'Báo cáo và thống kê']}
              description="Chọn báo cáo, kiểm tra số liệu và tải bản PDF hoặc Excel."
              actions={
                context.domains.length > 1 ? (
                  <select
                    aria-label="Phòng ban"
                    className={filterControlClassName}
                    value={domain}
                    onChange={(event) => setSelectedDomain(event.target.value)}
                  >
                    {context.domains.map((item) => (
                      <option key={item.domain} value={item.domain}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                ) : undefined
              }
            />
            <Workspace
              key={`${context.user_id}:${domain}`}
              domain={domain}
              userId={context.user_id}
              explore={explore}
            />
            <Link
              href={explore ? '/manager/analytics' : '/manager/analytics/explore'}
              className="text-sm font-semibold text-primary underline"
            >
              {explore ? 'Về danh mục báo cáo' : 'Phân tích số liệu phòng ban'}
            </Link>
          </div>
        )
      }}
    </ManagerGate>
  )
}

function Workspace({
  domain,
  userId,
  explore,
}: {
  domain: string
  userId: number
  explore: boolean
}) {
  const [draftOverride, setDraft] = useState<Filters | null>(null)
  const [appliedOverride, setApplied] = useState<Filters | null>(null)
  const [format, setFormat] = useState<Format>('pdf')
  const [page, setPage] = useState(0)
  const [catalogPage, setCatalogPage] = useState(0)
  const catalog = useQuery({
    queryKey: ['manager', 'report-center', 'catalog', userId, domain, explore],
    queryFn: async () =>
      (
        await http.get<{ reports: Report[] }>(
          `/manager/reports/${domain}`,
          explore ? { params: { analysis: true } } : undefined
        )
      ).data,
  })
  const datasets = useQuery({
    queryKey: ['manager', 'report-center', 'datasets', userId, domain, catalogPage],
    queryFn: () => API_ManagerCatalog({ domain, limit: 100, offset: catalogPage * 100 }),
  })
  const ordered = [...(catalog.data?.reports ?? [])]
  if (explore) ordered.sort((a, b) => Number(Boolean(b.chart)) - Number(Boolean(a.chart)))
  const firstTopic = explore ? ordered[0] : undefined
  const initial = firstTopic ? { ...blank, report: firstTopic.code } : null
  const draft = draftOverride ?? initial ?? blank
  const applied = appliedOverride ?? initial
  const report = catalog.data?.reports.find((item) => item.code === draft.report)
  const invalidDates = Boolean(draft.start && draft.end && draft.start > draft.end)
  const endpoint = `/manager/reports/${domain}/${applied?.report ?? ''}`
  const params = {
    dataset_id: applied?.dataset || undefined,
    start: applied?.start || undefined,
    end: applied?.end || undefined,
    search: applied?.search.trim() || undefined,
  }
  const preview = useQuery({
    queryKey: ['manager', 'report-center', 'preview', userId, endpoint, params, page],
    queryFn: async () =>
      (
        await http.get<ReportPreview>(endpoint, {
          params: { ...params, limit: pageSize, offset: page * pageSize },
        })
      ).data,
    enabled: Boolean(applied),
    retry: false,
  })
  const download = useMutation({
    mutationFn: async () => {
      const { data } = await http.get<Blob>(endpoint, {
        params: { ...params, format },
        responseType: 'blob',
      })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = `unilake-${domain}-${applied?.report ?? 'bao-cao'}.${format}`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
  })
  const changed = JSON.stringify(draft) !== JSON.stringify(applied)
  const categories = [...new Set(ordered.map((item) => item.category))]
  const data = preview.data
  return (
    <>
      <Card title="Chọn báo cáo">
        {catalog.isPending ? (
          <LoadingState />
        ) : catalog.isError ? (
          <ErrorState
            message="Không thể tải danh mục báo cáo."
            onRetry={() => void catalog.refetch()}
          />
        ) : !ordered.length ? (
          <EmptyState title={explore ? 'Chưa có dữ liệu để phân tích' : 'Chưa có báo cáo'} />
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!draft.report || invalidDates) return
              download.reset()
              setPage(0)
              if (!changed) void preview.refetch()
              setApplied(draft)
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1 text-sm">
                {explore ? 'Chủ đề phân tích' : 'Loại báo cáo'}
                <select
                  required
                  value={draft.report}
                  className={filterControlClassName}
                  onChange={(e) => {
                    const next = { ...draft, report: e.target.value, search: '' }
                    setDraft(next)
                    if (explore && !invalidDates) {
                      download.reset()
                      setPage(0)
                      setApplied(next)
                    }
                  }}
                >
                  <option value="" disabled={explore}>
                    Chọn loại báo cáo
                  </option>
                  {categories.map((category) => (
                    <optgroup key={category} label={category}>
                      {ordered
                        .filter((item) => item.category === category)
                        .map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.title}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                Bộ dữ liệu
                <select
                  value={draft.dataset}
                  className={filterControlClassName}
                  onChange={(e) => setDraft({ ...draft, dataset: e.target.value })}
                >
                  <option value="">Tất cả bộ dữ liệu được cấp quyền</option>
                  {datasets.data?.items.map((item) => (
                    <option key={item.dataset_id} value={item.dataset_id}>
                      {datasets.data?.items.filter(
                        (other) => other.dataset_name === item.dataset_name
                      ).length !== 1
                        ? `${item.dataset_name} · ${item.dataset_code}`
                        : item.dataset_name}
                    </option>
                  ))}
                </select>
              </label>
              {report?.supports_search && (
                <label className="grid gap-1 text-sm">
                  Tìm theo nội dung
                  <input
                    value={draft.search}
                    maxLength={150}
                    className={filterControlClassName}
                    onChange={(e) => setDraft({ ...draft, search: e.target.value })}
                  />
                </label>
              )}
              <label className="grid gap-1 text-sm">
                {report?.date_label ?? 'Thời gian'} · Từ ngày
                <input
                  type="date"
                  value={draft.start}
                  className={filterControlClassName}
                  onChange={(e) => setDraft({ ...draft, start: e.target.value })}
                />
              </label>
              <label className="grid gap-1 text-sm">
                {report?.date_label ?? 'Thời gian'} · Đến ngày
                <input
                  type="date"
                  value={draft.end}
                  className={filterControlClassName}
                  onChange={(e) => setDraft({ ...draft, end: e.target.value })}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Định dạng xuất
                <select
                  value={format}
                  className={filterControlClassName}
                  onChange={(event) => setFormat(event.target.value === 'xlsx' ? 'xlsx' : 'pdf')}
                >
                  {(report?.formats ?? ['pdf', 'xlsx']).map((kind) => (
                    <option key={kind} value={kind}>
                      {kind === 'pdf' ? 'PDF' : 'Excel'}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {datasets.data && datasets.data.total > 100 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span>Trang bộ dữ liệu {catalogPage + 1}</span>
                <Button
                  variant="outline"
                  disabled={!catalogPage}
                  onClick={() => {
                    setCatalogPage(catalogPage - 1)
                    setDraft({ ...draft, dataset: '' })
                  }}
                >
                  Trang trước
                </Button>
                <Button
                  variant="outline"
                  disabled={(catalogPage + 1) * 100 >= datasets.data.total}
                  onClick={() => {
                    setCatalogPage(catalogPage + 1)
                    setDraft({ ...draft, dataset: '' })
                  }}
                >
                  Trang sau
                </Button>
              </div>
            )}
            {invalidDates && (
              <p role="alert" className="text-sm text-destructive">
                Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!draft.report || invalidDates}>
                {explore ? 'Áp dụng bộ lọc' : 'Xem trước báo cáo'}
              </Button>
              <Button
                variant="outline"
                disabled={changed || !preview.isSuccess || download.isPending}
                icon={
                  format === 'pdf' ? (
                    <Printer className="size-4" />
                  ) : (
                    <FileSpreadsheet className="size-4" />
                  )
                }
                onClick={() => download.mutate()}
              >
                {download.isPending ? 'Đang tạo tệp…' : `Tải ${formats[format]}`}
              </Button>
            </div>
            {applied && changed && (
              <p className="text-sm text-muted-foreground">
                {explore
                  ? 'Áp dụng bộ lọc để cập nhật kết quả.'
                  : 'Hãy xem trước lại sau khi thay đổi bộ lọc.'}
              </p>
            )}
            {download.isError && (
              <p role="alert" className="text-sm text-destructive">
                Không thể tải báo cáo. Hãy thử lại hoặc thu hẹp bộ lọc.
              </p>
            )}
          </form>
        )}
      </Card>
      {applied?.report && (
        <Card title={explore ? 'Kết quả phân tích' : 'Xem trước báo cáo'}>
          {preview.isPending ? (
            <LoadingState />
          ) : preview.isError ? (
            <ErrorState
              message="Không thể đọc số liệu trong phạm vi đã chọn."
              onRetry={() => void preview.refetch()}
            />
          ) : (
            data && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {catalog.data?.reports.find(({ code }) => code === applied.report)?.title}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {data.department} · Tạo bản xem trước {formatDateTime(data.created_at)}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">
                    {number(data.total)} dòng báo cáo
                  </p>
                </div>
                {data.summary && (
                  <dl className="grid gap-2 sm:grid-cols-3">
                    {data.summary.map(([label, value]) => (
                      <div key={label} className="rounded-xl border p-3">
                        <dt className="text-sm text-muted-foreground">{label}</dt>
                        <dd className="text-xl font-semibold tabular-nums">{number(value)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <dl className="flex flex-wrap gap-3 text-sm">
                  {Object.entries(data.filters)
                    .filter(([, value]) => value !== null)
                    .map(([label, value]) => (
                      <div key={label} className="rounded-lg bg-muted/50 px-3 py-2">
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd>{reportCell(value)}</dd>
                      </div>
                    ))}
                </dl>
                {data.note && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {data.note}
                  </p>
                )}
                {data.report?.chart && data.rows.length > 0 && (
                  explore ? (
                    <AnalyticsCharts
                      report={data.report}
                      columns={data.columns}
                      rows={data.rows}
                    />
                  ) : (
                    <ReportChart report={data.report} columns={data.columns} rows={data.rows} />
                  )
                )}
                {data.rows.length > 0 && (
                  <div
                    className="overflow-x-auto"
                    role="region"
                    aria-label="Số liệu chi tiết"
                    tabIndex={0}
                  >
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-muted/50">
                        <tr>
                          {data.columns.map((column) => (
                            <th key={column} scope="col" className="px-3 py-2">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.rows.map((row, index) => (
                          <tr key={data.offset + index} className="border-b">
                            {row.map((cell, cellIndex) => (
                              <td key={data.columns[cellIndex]} className="px-3 py-2">
                                {reportCell(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <Paging page={page} setPage={setPage} size={pageSize} total={data.total} />
              </div>
            )
          )}
        </Card>
      )}
    </>
  )
}

function ReportChart({
  report,
  columns,
  rows,
}: {
  report: Report
  columns: string[]
  rows: Cell[][]
}) {
  const entries = rows.filter((row): row is [Cell, number, ...Cell[]] => typeof row[1] === 'number')
  const max = Math.max(1, ...entries.map((row) => row[1]))
  if (!entries.length) return null
  return (
    <figure className="space-y-2 rounded-xl border p-4">
      <figcaption className="font-semibold">{report.title}</figcaption>
      <p className="text-xs text-muted-foreground">{columns[1]} · Các dòng trên trang hiện tại</p>
      <ol className="h-[300px] space-y-3 overflow-y-auto pr-2">
        {entries.map(([name, value, dataset, source, updated], index) => (
          <li
            key={index}
            className="grid gap-1 sm:grid-cols-[minmax(9rem,19rem)_minmax(3rem,1fr)_auto] sm:items-center"
          >
            <div className="min-w-0 break-words text-sm">
              <div>{reportCell(name)}</div>
              {dataset != null && (
                <div className="text-xs text-muted-foreground">
                  {[dataset, source, updated]
                    .filter((cell): cell is string | number => cell != null)
                    .map(reportCell)
                    .join(' · ')}
                </div>
              )}
            </div>
            <div aria-hidden="true" className="h-3 overflow-hidden rounded bg-muted">
              <div
                style={{ width: `${(value / max) * 100}%` }}
                className="h-full rounded bg-[#B5122B]"
              />
            </div>
            <span className="text-right text-sm font-semibold tabular-nums">{number(value)}</span>
          </li>
        ))}
      </ol>
    </figure>
  )
}
