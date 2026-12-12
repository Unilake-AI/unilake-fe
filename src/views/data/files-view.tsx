'use client'

import { Fragment, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, FileSpreadsheet, Search, X } from 'lucide-react'

import { API_DataFileOverview } from '@/api/admindata/data-sources'
import type { FileAttempt, FileRow } from '@/api/admindata/data-sources'
import { getApiErrorMessage, http } from '@/api/http'
import { DetailDrawer } from '@/components/page/detail-drawer'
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
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { cn } from '@/lib/utils'
import type { StatusTone } from '@/types/page/page-parts'
import { formatIssueMessage } from '@/views/staff/staff-business-import'
import { StaffFileDetails, displayUploadedAt } from '@/views/staff/staff-file-details'
import type { StaffFileDetail } from '@/views/staff/staff-file-details'

import { domainLabel } from './data-helpers'

const STATES: Record<string, { label: string; tone: StatusTone }> = {
  COMPLETED: { label: 'Thành công', tone: 'emerald' },
  FAILED: { label: 'Thất bại', tone: 'rose' },
  NEEDS_FIX: { label: 'Có dòng cần sửa', tone: 'amber' },
  PROCESSING: { label: 'Đang xử lý', tone: 'sky' },
  AWAITING_REVIEW: { label: 'Chờ kiểm tra', tone: 'amber' },
  RECEIVED: { label: 'Đã tiếp nhận', tone: 'sky' },
  NO_DATA: { label: 'Không có dữ liệu', tone: 'slate' },
}

export function stateOf(status: string) {
  return STATES[status] ?? { label: status, tone: 'slate' as StatusTone }
}

type StatusFilter = '' | 'FAILED' | 'NEEDS_FIX' | 'unresolved' | 'COMPLETED'

interface Filters {
  search: string
  department: string
  status: StatusFilter
}

const EMPTY: Filters = { search: '', department: '', status: '' }

const PERIODS = [
  { days: 7, label: '7 ngày gần nhất' },
  { days: 30, label: '30 ngày gần nhất' },
  { days: 90, label: '90 ngày gần nhất' },
  { days: 0, label: 'Toàn bộ' },
]

// Lỗi ở các bước xử lý sau khi tiếp nhận: lỗi phía hệ thống, Data Admin cần xem chứ không phải phòng ban.
const PIPELINE_REASONS: Record<string, string> = {
  AUTO_PIPELINE_PROCESSING_FAILED:
    'Bước xử lý tự động gặp lỗi hệ thống. Kiểm tra ở Vận hành dữ liệu.',
  CLEANING_PROCESSING_FAILED:
    'Bước làm sạch dữ liệu gặp lỗi hệ thống. Kiểm tra ở Vận hành dữ liệu.',
  GOLD_SYNC_BUSINESS_CONSTRAINT:
    'Dữ liệu vi phạm ràng buộc nghiệp vụ khi cập nhật vào hệ thống (trùng hoặc thiếu bản ghi liên quan).',
  INGESTION_VALIDATING_FAILED: 'Tệp không qua được bước kiểm tra khi tiếp nhận.',
}

/** Lý do thất bại bằng tiếng Việt. */
export function failureReason(item: FileAttempt) {
  return (
    (item.error_code && PIPELINE_REASONS[item.error_code]) ||
    (item.error_message && PIPELINE_REASONS[item.error_message.trim()]) ||
    formatIssueMessage(item.error_code, item.error_message)
  )
}

/** Kết quả một dòng: "Thành công · 94 dòng, 0 cần sửa". */
export function resultText(item: FileRow) {
  if (item.processing_status !== 'COMPLETED' && item.processing_status !== 'NEEDS_FIX') return null
  const rows = item.valid_rows ?? item.rows
  if (rows == null) return null
  return `${formatNumber(rows)} dòng, ${formatNumber(item.rows_to_fix ?? 0)} cần sửa`
}

export function filterFiles(items: FileRow[], filters: Filters) {
  const term = filters.search.trim().toLowerCase()
  return items.filter(
    (item) =>
      (!term ||
        item.filename.toLowerCase().includes(term) ||
        item.dataset_name.toLowerCase().includes(term)) &&
      (!filters.department || item.department_name === filters.department) &&
      (filters.status === '' ||
        (filters.status === 'unresolved'
          ? item.unresolved
          : item.processing_status === filters.status))
  )
}

function earlierText(item: FileRow) {
  const count = item.earlier.length
  const first = item.earlier[count - 1]
  const last = item.earlier[0]
  const span =
    count > 1
      ? `${displayUploadedAt(first?.uploaded_at)} – ${displayUploadedAt(last?.uploaded_at)}`
      : displayUploadedAt(last?.uploaded_at)
  const outcome =
    item.processing_status === 'FAILED'
      ? 'lần này vẫn thất bại'
      : item.processing_status === 'COMPLETED'
        ? 'đã thành công ở lần này'
        : `lần này: ${stateOf(item.processing_status).label.toLowerCase()}`
  return `${formatNumber(count)} lần trước thất bại (${span}), ${outcome}`
}

function FileDetail({ row }: { row: FileRow }) {
  const [downloadError, setDownloadError] = useState(false)
  const base = `/staff/files/${row.domain}/${row.job_id}`
  const detail = useQuery({
    queryKey: ['data-files', 'detail', row.job_id],
    queryFn: async () => (await http.get<StaffFileDetail>(base)).data,
  })
  async function download() {
    setDownloadError(false)
    try {
      const { data } = await http.get<Blob>(`${base}/download`, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = row.filename
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setDownloadError(true)
    }
  }
  if (detail.isPending) return <LoadingState />
  if (detail.isError)
    return (
      <ErrorState
        message={getApiErrorMessage(detail.error, 'Không tải được chi tiết tệp.')}
        onRetry={() => void detail.refetch()}
      />
    )
  return (
    <StaffFileDetails
      file={detail.data}
      dataAdmin
      downloadError={downloadError}
      onDownload={() => void download()}
    />
  )
}

export function FilesView() {
  const [days, setDays] = useState(7)
  const [filters, setFilters] = useState<Filters>(EMPTY)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [opened, setOpened] = useState<FileRow | null>(null)

  const overview = useQuery({
    queryKey: ['data-files', days],
    queryFn: () => API_DataFileOverview(days),
  })

  const data = overview.data
  const items = data?.items ?? []
  const rows = filterFiles(items, filters)
  const departments = [
    ...new Set(items.map((item) => item.department_name).filter(Boolean)),
  ] as string[]
  const filtered = filters.search !== '' || filters.department !== '' || filters.status !== ''
  const period = PERIODS.find((p) => p.days === days)?.label.toLowerCase() ?? ''

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const cards: { key: StatusFilter; value: number; label: string; tone: string }[] = data
    ? [
        {
          key: 'FAILED',
          value: data.counts.failed,
          label: 'lần nạp thất bại',
          tone: 'text-rose-700',
        },
        {
          key: 'unresolved',
          value: data.counts.unresolved,
          label: 'bộ chưa nạp lại sau khi thất bại',
          tone: 'text-rose-700',
        },
        {
          key: 'NEEDS_FIX',
          value: data.counts.needs_fix,
          label: 'tệp có dòng chờ phòng ban sửa',
          tone: 'text-amber-700',
        },
      ]
    : []

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<FileSpreadsheet />}
        breadcrumb={['Quản trị dữ liệu', 'Quản lý tệp']}
        title="Tệp đã nạp"
        description="Các tệp phòng ban đã nạp: vào bộ nào, ai nạp, kết quả ra sao và vì sao thất bại."
      />

      {data && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <span className="block text-2xl font-semibold tabular-nums text-[#172033]">
              {formatNumber(data.counts.files)}
            </span>
            <span className="text-sm text-slate-600">tệp trong {period}</span>
          </div>
          {cards.map((card) => {
            const active = filters.status === card.key
            return (
              <button
                key={card.key}
                type="button"
                aria-pressed={active}
                onClick={() => set('status', active ? '' : card.key)}
                className={cn(
                  'rounded-xl border bg-white p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91830]',
                  active
                    ? 'border-2 border-[#b91830]/50 bg-rose-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                )}
              >
                <span
                  className={cn(
                    'block text-2xl font-semibold tabular-nums',
                    card.value ? card.tone : 'text-slate-700'
                  )}
                >
                  {formatNumber(card.value)}
                </span>
                <span className="text-sm text-slate-600">{card.label}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:basis-72">
          <label htmlFor="files-search" className="sr-only">
            Tìm theo tên tệp hoặc bộ dữ liệu
          </label>
          <Search
            className="pointer-events-none absolute left-2.5 top-3 size-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="files-search"
            type="search"
            value={filters.search}
            onChange={(e) => set('search', e.target.value)}
            placeholder="Tìm tên tệp hoặc bộ dữ liệu…"
            className={`${filterControlClassName} w-full pl-8`}
          />
        </div>
        <select
          aria-label="Phòng sở hữu"
          value={filters.department}
          onChange={(e) => set('department', e.target.value)}
          className={filterControlClassName}
        >
          <option value="">Tất cả phòng</option>
          {departments.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Kết quả"
          value={filters.status}
          onChange={(e) => set('status', e.target.value as StatusFilter)}
          className={filterControlClassName}
        >
          <option value="">Mọi kết quả</option>
          <option value="COMPLETED">Thành công</option>
          <option value="FAILED">Thất bại</option>
          <option value="unresolved">Chưa nạp lại</option>
          <option value="NEEDS_FIX">Có dòng cần sửa</option>
        </select>
        <select
          aria-label="Khoảng thời gian"
          value={days}
          onChange={(e) => {
            setDays(Number(e.target.value))
            setExpanded(null)
          }}
          className={filterControlClassName}
        >
          {PERIODS.map((p) => (
            <option key={p.days} value={p.days}>
              {p.label}
            </option>
          ))}
        </select>
        {filtered && (
          <Button
            variant="outline"
            icon={<X className="size-3.5" aria-hidden="true" />}
            onClick={() => setFilters(EMPTY)}
          >
            Xóa lọc
          </Button>
        )}
      </div>

      <Card
        title="Tệp"
        subtitle="Mới nhất trước. Các lần thất bại liền trước vào cùng bộ được gộp vào lần nạp sau đó."
        bodyClassName="p-0"
      >
        {overview.isPending ? (
          <TableSkeleton columns={6} label="Đang tải danh sách tệp…" />
        ) : overview.isError ? (
          <div className="p-4">
            <ErrorState
              message={getApiErrorMessage(overview.error, 'Không tải được danh sách tệp.')}
              retrying={overview.isFetching}
              onRetry={() => void overview.refetch()}
            />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={items.length ? 'Không có tệp khớp bộ lọc' : `Không có tệp nào trong ${period}`}
            description={
              items.length ? 'Thử bỏ bớt điều kiện lọc.' : 'Thử chọn khoảng thời gian dài hơn.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  {['Tệp', 'Bộ dữ liệu', 'Người nạp', 'Lúc nạp', 'Kết quả', ''].map((head) => (
                    <th key={head} scope="col" className="px-3 py-2 font-medium">
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((item) => {
                  const state = stateOf(item.processing_status)
                  const result = resultText(item)
                  const open = expanded === item.job_id
                  return (
                    <Fragment key={item.job_id}>
                      <tr className="align-top hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          <span className="block break-all font-medium text-slate-900">
                            {item.filename}
                          </span>
                          {item.processing_status === 'FAILED' && (
                            <span className="mt-0.5 block text-xs text-rose-700">
                              {failureReason(item)}
                            </span>
                          )}
                          {item.earlier.length > 0 && (
                            <button
                              type="button"
                              aria-expanded={open}
                              onClick={() => setExpanded(open ? null : item.job_id)}
                              className="mt-1 inline-flex items-center gap-1 text-left text-xs text-slate-600 hover:text-slate-900"
                            >
                              {open ? (
                                <ChevronDown className="size-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="size-3.5" aria-hidden="true" />
                              )}
                              {earlierText(item)}
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {item.dataset_name}
                          <span className="block text-xs text-slate-500">
                            {domainLabel(item.domain)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {item.uploader ?? '—'}
                          <span className="block text-xs text-slate-500">
                            {item.department_name ?? 'Chưa có phòng'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">
                          {displayUploadedAt(item.uploaded_at)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <Tag tone={state.tone}>{state.label}</Tag>
                            {item.unresolved && <Tag tone="rose">Chưa nạp lại</Tag>}
                          </span>
                          {result && (
                            <span className="mt-0.5 block text-xs text-slate-500">{result}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <Button
                            variant="outline"
                            onClick={() => setOpened(item)}
                            aria-label={`Xem tệp ${item.filename} lúc ${displayUploadedAt(item.uploaded_at)}`}
                          >
                            Xem
                          </Button>
                        </td>
                      </tr>
                      {open &&
                        item.earlier.map((attempt) => (
                          <tr key={attempt.job_id} className="bg-slate-50/70 text-xs">
                            <td className="py-2 pl-8 pr-3 text-slate-700">
                              <span className="break-all">{attempt.filename}</span>
                              <span className="block text-rose-700">{failureReason(attempt)}</span>
                            </td>
                            <td className="px-3 py-2 text-slate-500">{item.dataset_name}</td>
                            <td className="px-3 py-2 text-slate-500">{attempt.uploader ?? '—'}</td>
                            <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-500">
                              {displayUploadedAt(attempt.uploaded_at)}
                            </td>
                            <td className="px-3 py-2">
                              <Tag tone={stateOf(attempt.processing_status).tone}>
                                {stateOf(attempt.processing_status).label}
                              </Tag>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <Button
                                variant="ghost"
                                onClick={() => setOpened({ ...item, ...attempt })}
                                aria-label={`Xem tệp ${attempt.filename} lúc ${displayUploadedAt(attempt.uploaded_at)}`}
                              >
                                Xem
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && rows.length > 0 && (
          <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
            {filtered
              ? `${formatNumber(rows.length)}/${formatNumber(items.length)} dòng khớp bộ lọc.`
              : `${formatNumber(items.length)} dòng.`}{' '}
            Lịch sử từng lần chạy xem ở{' '}
            <Link href="/data/ingestion" className="font-semibold text-[#b91830] hover:underline">
              Lịch sử tiếp nhận
            </Link>
            .
          </p>
        )}
      </Card>

      <DetailDrawer
        open={opened !== null}
        onClose={() => setOpened(null)}
        title={opened?.filename ?? 'Chi tiết tệp'}
      >
        {opened && <FileDetail key={opened.job_id} row={opened} />}
      </DetailDrawer>
    </div>
  )
}
