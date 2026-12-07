'use client'

import { useState } from 'react'

import { useMutation, useQuery } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'

import {
  exportGovernanceReport,
  getGovernanceReport,
  listGovernanceReports,
} from '@/api/admindata/reports'
import type {
  GovernanceDocument,
  GovernanceReportFilters,
  ReportCell,
} from '@/api/admindata/reports'
import { API_ListDatasets } from '@/api/shared/datasets'
import { filterBarClassName, filterControlClassName } from '@/components/page/filter-bar'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { DATA_DOMAINS, domainLabel } from './data-helpers'

export function reportValue(value: ReportCell | undefined) {
  if (value == null) return 'Chưa có số liệu'
  if (typeof value === 'number') return value.toLocaleString('vi-VN')
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('/')
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return formatDateTime(value)
  return value
}

export function ReportBars({ document }: { document: GovernanceDocument }) {
  const rows = document.chart_rows
  const metric = document.report.code === 'performance' ? 2 : 1
  const maximum = Math.max(1, ...rows.map((row) => Number(row[metric]) || 0))
  if (!rows.length) return null
  return (
    <figure className="space-y-3">
      <figcaption className="text-sm font-medium text-muted-foreground">
        {document.columns[metric]}
        {document.total > rows.length ? ` · Hiển thị ${rows.length}/${document.total} nhóm` : ''}
      </figcaption>
      <ul className="max-h-80 space-y-2 overflow-y-auto pe-2">
        {rows.map((row, index) => (
          <li
            key={index}
            className="grid gap-1 text-sm sm:grid-cols-[minmax(8rem,1fr)_minmax(5rem,2fr)] sm:items-center"
          >
            <span className="break-words">{reportValue(row[0])}</span>
            <div className="flex items-center gap-2">
              <div className="h-2 flex-1 rounded-full bg-rose-50 dark:bg-muted" aria-hidden="true">
                {typeof row[metric] === 'number' && (
                  <div
                    className="h-full rounded-full bg-[#B5122B]"
                    style={{ width: `${(Number(row[metric]) / maximum) * 100}%` }}
                  />
                )}
              </div>
              <span className="text-right font-medium tabular-nums">
                {reportValue(row[metric])}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </figure>
  )
}

export function GovernanceReportsView() {
  const [code, setCode] = useState('')
  const [domain, setDomain] = useState('')
  const [dataset, setDataset] = useState('')
  const [datasetOffset, setDatasetOffset] = useState(0)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [offset, setOffset] = useState(0)
  const [applied, setApplied] = useState<{ code: string; filters: GovernanceReportFilters }>()
  const catalog = useQuery({ queryKey: ['governance', 'reports'], queryFn: listGovernanceReports })
  const datasets = useQuery({
    queryKey: ['governance', 'report-datasets', domain, datasetOffset],
    queryFn: () =>
      API_ListDatasets({
        domain: (domain || undefined) as 'hr' | 'academic' | 'admissions' | undefined,
        limit: 100,
        offset: datasetOffset,
      }),
  })
  const preview = useQuery({
    queryKey: ['governance', 'report', applied, offset],
    queryFn: () => getGovernanceReport(applied!.code, { ...applied!.filters, offset }),
    enabled: Boolean(applied),
  })
  const download = useMutation({
    mutationFn: async (format: 'xlsx' | 'pdf') => {
      if (!applied) return
      const file = await exportGovernanceReport(applied.code, applied.filters, format)
      const objectUrl = URL.createObjectURL(file)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = `unilake-${applied.code}.${format}`
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    },
  })
  const draftCode = code || catalog.data?.[0]?.code || ''
  const draftFilters = {
    domain: domain || undefined,
    dataset_id: dataset ? Number(dataset) : undefined,
    start: start || undefined,
    end: end || undefined,
  }
  const changed =
    !applied ||
    applied.code !== draftCode ||
    JSON.stringify(applied.filters) !== JSON.stringify(draftFilters)
  const datesValid = !start || !end || start <= end

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<BarChart3 />}
        title="Báo cáo và thống kê"
        breadcrumb={['Quản trị dữ liệu', 'Báo cáo và thống kê']}
        description="Xem tiến độ tiếp nhận, kết quả kiểm tra và cập nhật dữ liệu theo phạm vi đã chọn."
      />
      {catalog.isPending ? (
        <LoadingState />
      ) : catalog.isError ? (
        <ErrorState
          message="Không thể tải danh mục báo cáo."
          onRetry={() => void catalog.refetch()}
        />
      ) : !catalog.data.length ? (
        <EmptyState title="Chưa có báo cáo khả dụng" />
      ) : (
        <Card title="Phạm vi báo cáo">
          <form
            className={filterBarClassName}
            onSubmit={(event) => {
              event.preventDefault()
              if (!draftCode || !datesValid) return
              setOffset(0)
              setApplied({ code: draftCode, filters: draftFilters })
              download.reset()
            }}
          >
            <label className="grid gap-1 text-sm">
              Báo cáo
              <select
                className={filterControlClassName}
                value={draftCode}
                onChange={(e) => setCode(e.target.value)}
              >
                {catalog.data.map((report) => (
                  <option value={report.code} key={report.code}>
                    {report.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Lĩnh vực
              <select
                className={filterControlClassName}
                value={domain}
                onChange={(e) => {
                  setDomain(e.target.value)
                  setDataset('')
                  setDatasetOffset(0)
                }}
              >
                <option value="">Toàn trường</option>
                {DATA_DOMAINS.map((entry) => (
                  <option value={entry.value} key={entry.value}>
                    {domainLabel(entry.value)}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Bộ dữ liệu
              <select
                className={filterControlClassName}
                value={dataset}
                onChange={(e) => setDataset(e.target.value)}
                disabled={datasets.isPending || datasets.isError}
              >
                <option value="">Tất cả bộ dữ liệu</option>
                {(datasets.data ?? []).map((entry) => (
                  <option key={entry.dataset_id} value={entry.dataset_id}>
                    {entry.dataset_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Từ ngày
              <input
                className={filterControlClassName}
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm">
              Đến ngày
              <input
                className={filterControlClassName}
                type="date"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
            <Button type="submit" disabled={!datesValid}>
              Xem trước báo cáo
            </Button>
          </form>
          {(datasetOffset > 0 || (datasets.data?.length ?? 0) >= 100) && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!datasetOffset}
                onClick={() => {
                  setDataset('')
                  setDatasetOffset(datasetOffset - 100)
                }}
              >
                Bộ dữ liệu trang trước
              </Button>
              <Button
                variant="outline"
                disabled={(datasets.data?.length ?? 0) < 100}
                onClick={() => {
                  setDataset('')
                  setDatasetOffset(datasetOffset + 100)
                }}
              >
                Bộ dữ liệu trang sau
              </Button>
            </div>
          )}
          {!datesValid && (
            <p className="mt-2 text-destructive">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>
          )}
          {datasets.isError && (
            <ErrorState
              message="Không thể tải bộ dữ liệu."
              onRetry={() => void datasets.refetch()}
            />
          )}
        </Card>
      )}
      {applied &&
        (preview.isPending ? (
          <LoadingState />
        ) : preview.isError ? (
          <ErrorState
            message="Không thể lập báo cáo theo phạm vi đã chọn."
            onRetry={() => void preview.refetch()}
          />
        ) : (
          preview.data && (
            <Card
              title={preview.data.report.title}
              subtitle={`Cập nhật khi xem trước · ${formatDateTime(preview.data.created_at)}`}
              right={
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    disabled={changed || download.isPending}
                    onClick={() => download.mutate('pdf')}
                  >
                    Tải PDF
                  </Button>
                  <Button
                    variant="outline"
                    disabled={changed || download.isPending}
                    onClick={() => download.mutate('xlsx')}
                  >
                    Tải Excel
                  </Button>
                </div>
              }
            >
              {changed && (
                <p className="mb-3 text-sm text-muted-foreground">
                  Hãy xem trước với bộ lọc mới để xuất báo cáo.
                </p>
              )}
              {download.isError && (
                <p role="alert" className="mb-3 text-destructive">
                  Không thể tải báo cáo. Hãy thu hẹp phạm vi hoặc thử lại.
                </p>
              )}
              {preview.data.note && (
                <p className="mb-3 text-sm text-muted-foreground">{preview.data.note}</p>
              )}
              {preview.data.status === 'NO_DATA' ? (
                <EmptyState title="Chưa có dữ liệu phù hợp" />
              ) : (
                <div className="space-y-4">
                  <ReportBars document={preview.data} />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-muted">
                        <tr>
                          {preview.data.columns.map((column) => (
                            <th key={column} scope="col" className="px-3 py-2">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {preview.data.rows.map((row, index) => (
                          <tr
                            className={cn('border-b', index % 2 === 1 && 'bg-muted/40')}
                            key={offset + index}
                          >
                            {row.map((value, columnIndex) => (
                              <td key={columnIndex} className="px-3 py-2">
                                {reportValue(value)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-muted-foreground">
                      {formatNumber(preview.data.total)} dòng báo cáo
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        disabled={!offset}
                        onClick={() => setOffset(Math.max(0, offset - 20))}
                      >
                        Trang trước
                      </Button>
                      <Button
                        variant="outline"
                        disabled={offset + 20 >= preview.data.total}
                        onClick={() => setOffset(offset + 20)}
                      >
                        Trang sau
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )
        ))}
    </div>
  )
}
