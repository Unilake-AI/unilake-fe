'use client'

/**
 * Tab "Hoạt động nhập liệu" của trang Giám sát dữ liệu.
 *
 * Trả lời câu hỏi của trưởng phòng: "Dữ liệu từng bộ đã cập nhật chưa, còn lần nhập lỗi nào đang
 * treo không?" thay vì chỉ liệt kê nhật ký. Thứ tự trên trang:
 *   1. Kết luận (do backend dựng từ số liệu).
 *   2. Bốn thẻ chỉ số.
 *   3. "Cần xử lý": lần lỗi CHƯA có lần nhập thành công sau đó, kèm lý do và việc cần làm.
 *   4. "Mỗi bộ dữ liệu, lần cập nhật gần nhất": bảng chính của tab.
 *   5. Toàn bộ nhật ký, thu gọn; lần lỗi đã được sửa hiện màu xám "Đã khắc phục".
 */

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Clock, Search, Upload, UserRound, Wrench } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerIngestion, API_ManagerIngestionSummary } from '@/api/manager/analytics'
import type {
  DomainName,
  IngestionDatasetStatus,
  IngestionSummaryResponse,
  ManagerIngestionItem,
} from '@/api/manager/analytics'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiCard, KpiCardGrid } from '@/components/page/kpi-card'
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'
import { fileStatus } from '@/views/staff/staff-file-details'

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả kết quả' },
  { value: 'COMPLETED', label: 'Đã cập nhật' },
  { value: 'NEEDS_FIX', label: 'Cần hiệu chỉnh' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'PROCESSING', label: 'Đang xử lý' },
  { value: 'AWAITING_REVIEW', label: 'Chờ kiểm tra' },
]

/** "Hôm nay", "Hôm qua", "5 ngày trước". */
export function agoText(days: number | null | undefined): string {
  if (days == null) return 'Chưa từng nhập thành công'
  if (days === 0) return 'Hôm nay'
  if (days === 1) return 'Hôm qua'
  return `${days} ngày trước`
}

/** Tình trạng một bộ dữ liệu: chỉ tô màu khi có vấn đề. */
export function datasetState(row: IngestionDatasetStatus): {
  label: string
  tone: 'rose' | 'amber' | null
} {
  if (row.has_open_failure) return { label: 'Lần nhập mới nhất bị lỗi', tone: 'rose' }
  if (row.last_success_at == null) return { label: 'Chưa có dữ liệu', tone: 'amber' }
  if (row.is_stale) return { label: `Quá mốc ${row.stale_after_days} ngày`, tone: 'amber' }
  return { label: 'Ổn', tone: null }
}

export function IngestionTab({ domain }: { domain: DomainName }) {
  const summary = useQuery({
    queryKey: ['manager', 'ingestion-summary', domain],
    queryFn: () => API_ManagerIngestionSummary(domain),
  })

  if (summary.isPending) return <LoadingState label="Đang tổng hợp hoạt động nhập liệu…" />
  if (summary.isError)
    return (
      <div className="p-4">
        <ErrorState
          message={getApiErrorMessage(summary.error, 'Không tổng hợp được hoạt động nhập liệu.')}
          onRetry={() => void summary.refetch()}
        />
      </div>
    )
  const data = summary.data
  return (
    <div className="space-y-5 p-4" data-testid="ingestion-tab">
      <Conclusion data={data} />
      <Kpis data={data} />
      <OpenFailures data={data} />
      <DatasetTable rows={data.datasets} />
      <AttemptLog domain={domain} />
    </div>
  )
}

function Conclusion({ data }: { data: IngestionSummaryResponse }) {
  const ok = data.open_failures.length === 0 && !data.datasets.some((d) => d.is_stale)
  return (
    <div
      data-testid="ingestion-conclusion"
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm',
        ok
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-amber-200 bg-amber-50 text-amber-900'
      )}
    >
      {ok ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
      ) : (
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
      )}
      <div className="space-y-1">
        {data.conclusion.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  )
}

function Kpis({ data }: { data: IngestionSummaryResponse }) {
  const stale = data.datasets.filter((d) => d.is_stale && !d.has_open_failure).length
  const open = data.open_failures.length
  return (
    <KpiCardGrid label="Chỉ số nhập liệu" columns={4}>
      <KpiCard
        label={`Lượt nhập ${data.window_days} ngày qua`}
        icon={<Upload className="size-4" />}
        accent="brand"
        value={formatNumber(data.uploads_recent)}
        context={`${formatNumber(data.succeeded_recent)} thành công · ${formatNumber(data.failed_recent)} lỗi`}
      />
      <KpiCard
        label="Lỗi chưa khắc phục"
        icon={<Wrench className="size-4" />}
        accent="rose"
        value={formatNumber(open)}
        tone={open ? 'bad' : 'neutral'}
        context={open ? `trên ${data.datasets.length} bộ dữ liệu` : 'mọi lần lỗi đã được sửa'}
      />
      <KpiCard
        label="Lâu chưa cập nhật"
        icon={<Clock className="size-4" />}
        accent="amber"
        value={formatNumber(stale)}
        tone={stale ? 'warn' : 'neutral'}
        context={stale ? 'bộ quá mốc cập nhật' : 'đều trong mốc cập nhật'}
      />
      <KpiCard
        label="Người nhập"
        icon={<UserRound className="size-4" />}
        accent="brand-dark"
        value={formatNumber(data.uploaders_recent)}
        context={`trong ${data.window_days} ngày qua`}
      />
    </KpiCardGrid>
  )
}

function OpenFailures({ data }: { data: IngestionSummaryResponse }) {
  if (data.open_failures.length === 0) return null
  return (
    <section aria-labelledby="ingestion-todo" className="space-y-2">
      <h3 id="ingestion-todo" className="text-sm font-semibold text-[#172033]">
        Cần xử lý
      </h3>
      <ul className="space-y-2" data-testid="ingestion-open-failures">
        {data.open_failures.map((f) => (
          <li
            key={f.job_id}
            className="rounded-lg border border-rose-200 bg-rose-50/40 px-3.5 py-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-semibold text-[#172033]">
                {f.dataset_name}
                <span className="ml-2 font-normal text-slate-500">{f.file_name}</span>
              </p>
              <p className="text-xs text-slate-500">
                {f.uploaded_by ?? 'Không rõ người nhập'} ·{' '}
                {f.uploaded_at ? formatDateTime(f.uploaded_at) : '—'}
              </p>
            </div>
            <p className="mt-1 text-sm text-slate-700">{f.error_text}</p>
            <p className="mt-0.5 text-sm text-slate-700">
              <span className="font-medium">Việc cần làm:</span> {f.action}
            </p>
            <p className="mt-1 text-xs text-rose-700">
              {f.fallback_at
                ? `Hệ thống vẫn đang dùng dữ liệu nhập lúc ${formatDateTime(f.fallback_at)}.`
                : 'Bộ này chưa có dữ liệu nào trong hệ thống.'}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DatasetTable({ rows }: { rows: IngestionDatasetStatus[] }) {
  return (
    <section aria-labelledby="ingestion-datasets" className="space-y-2">
      <h3 id="ingestion-datasets" className="text-sm font-semibold text-[#172033]">
        Mỗi bộ dữ liệu, lần cập nhật gần nhất
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm" data-testid="ingestion-datasets">
          <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="py-2.5 pr-4">Bộ dữ liệu</th>
              <th className="px-3 py-2.5">Cập nhật thành công</th>
              <th className="px-3 py-2.5 text-right">Bản ghi</th>
              <th className="px-3 py-2.5">Người nhập</th>
              <th className="py-2.5 pl-3">Tình trạng</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const state = datasetState(row)
              return (
                <tr key={row.dataset_id}>
                  <td className="py-2.5 pr-4 font-medium text-[#172033]">{row.dataset_name}</td>
                  <td className="px-3 py-2.5">
                    <span className="text-slate-700">{agoText(row.days_since_success)}</span>
                    {row.last_success_at && (
                      <span className="block text-xs text-slate-500">
                        {formatDateTime(row.last_success_at)} · {row.last_success_file}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                    {row.last_success_rows != null ? formatNumber(row.last_success_rows) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{row.last_success_by ?? '—'}</td>
                  <td className="py-2.5 pl-3">
                    {state.tone ? (
                      <Tag tone={state.tone}>{state.label}</Tag>
                    ) : (
                      <span className="text-xs text-slate-500">{state.label}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Kết quả của một lượt nhập trong nhật ký; lỗi đã được sửa thì xám, không đỏ. */
function AttemptResult({ row }: { row: ManagerIngestionItem }) {
  if (row.processing_status === 'FAILED' && row.resolved_at) {
    return (
      <div>
        <Tag tone="slate">Lỗi, đã khắc phục</Tag>
        <span className="block pt-0.5 text-xs text-slate-500">
          bằng lần nhập {formatDateTime(row.resolved_at)}
        </span>
      </div>
    )
  }
  const state = fileStatus(row.processing_status)
  return (
    <div>
      {state ? <Tag tone={state.tone}>{state.label}</Tag> : row.processing_status}
      {row.error_text && (
        <span className="block pt-0.5 text-xs text-rose-700">{row.error_text}</span>
      )}
    </div>
  )
}

function AttemptLog({ domain }: { domain: DomainName }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 25

  const query = useQuery({
    queryKey: ['manager', 'ingestion', domain, search, statusFilter, offset],
    queryFn: () =>
      API_ManagerIngestion({
        domain,
        limit,
        offset,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { processing_status: statusFilter } : {}),
      }),
    enabled: open, // chỉ tải nhật ký khi người dùng mở ra
  })
  const items = query.data?.items ?? []
  const total = query.data?.total ?? 0

  return (
    <section className="rounded-lg border border-slate-200">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-medium text-[#172033] hover:bg-slate-50"
      >
        {open ? 'Ẩn lịch sử nhập' : 'Xem tất cả lượt nhập'}
        <span className="text-xs font-normal text-slate-500">
          Nhật ký từng tệp, kể cả lần lỗi đã được sửa
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-slate-200 p-3.5" data-testid="ingestion-log">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setOffset(0)
                }}
                placeholder="Tìm theo tên tệp hoặc bộ dữ liệu…"
                aria-label="Tìm kiếm lần nhập"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
              />
            </div>
            <select
              aria-label="Trạng thái xử lý"
              className={filterControlClassName}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setOffset(0)
              }}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {query.isPending ? (
            <LoadingState label="Đang tải lịch sử nhập…" />
          ) : query.isError ? (
            <ErrorState
              message={getApiErrorMessage(query.error, 'Không thể tải danh sách nhập liệu.')}
              onRetry={() => void query.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState title="Không có lần nhập liệu phù hợp" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-4">Tên tệp</th>
                    <th className="px-3 py-2.5">Bộ dữ liệu</th>
                    <th className="px-3 py-2.5">Người nhập</th>
                    <th className="px-3 py-2.5">Thời gian nhập</th>
                    <th className="px-3 py-2.5">Kết quả</th>
                    <th className="py-2.5 pl-3 text-right">Bản ghi cập nhật</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row) => (
                    <tr key={row.job_id} className="align-top">
                      <td className="py-2.5 pr-4 font-medium text-[#172033]">{row.file_name}</td>
                      <td className="px-3 py-2.5 text-slate-700">{row.dataset_name}</td>
                      <td className="px-3 py-2.5 text-slate-600">{row.uploaded_by || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                        {row.uploaded_at ? formatDateTime(row.uploaded_at) : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <AttemptResult row={row} />
                      </td>
                      <td className="py-2.5 pl-3 text-right tabular-nums text-slate-700">
                        {row.synchronization_status.synced_records != null
                          ? formatNumber(row.synchronization_status.synced_records)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {total > limit && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                {offset + 1}–{Math.min(offset + limit, total)} trên {formatNumber(total)} lượt nhập
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  disabled={!offset}
                  onClick={() => setOffset(Math.max(0, offset - limit))}
                >
                  Trang trước
                </Button>
                <Button
                  variant="outline"
                  disabled={offset + limit >= total}
                  onClick={() => setOffset(offset + limit)}
                >
                  Trang sau
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
