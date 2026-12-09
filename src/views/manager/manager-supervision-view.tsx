'use client'

import { useState } from 'react'

import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { Search, ShieldCheck } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerIngestion, API_ManagerQualityDatasets } from '@/api/manager/analytics'
import type { DomainName } from '@/api/manager/analytics'
import type { ManagerContext } from '@/api/manager/reports'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'
import { fileStatus } from '@/views/staff/staff-file-details'

import { ManagerGate } from './report-parts'

type SupervisionTab = 'quality' | 'ingestion'

const INGESTION_STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'COMPLETED', label: 'Đã cập nhật' },
  { value: 'NEEDS_FIX', label: 'Cần hiệu chỉnh' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'PROCESSING', label: 'Đang xử lý' },
  { value: 'AWAITING_REVIEW', label: 'Chờ kiểm tra' },
]

function QualityTabContent({ domain }: { domain: DomainName }) {
  const query = useQuery({
    queryKey: ['manager', 'quality', 'datasets', domain],
    queryFn: () => API_ManagerQualityDatasets({ domain }),
  })

  if (query.isPending) return <LoadingState label="Đang tải tổng hợp chất lượng dữ liệu…" />
  if (query.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, 'Không thể tải dữ liệu giám sát chất lượng.')}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const items = query.data?.items ?? []
  if (items.length === 0) {
    return <EmptyState title="Chưa có bộ dữ liệu nào trong phạm vi quản lý" />
  }

  return (
    <div className="space-y-3 p-4">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="py-2.5 pr-4">Bộ dữ liệu</th>
              <th className="px-3 py-2.5 text-right">Đã đánh giá</th>
              <th className="px-3 py-2.5 text-right">Hợp lệ</th>
              <th className="px-3 py-2.5 text-right">Không hợp lệ</th>
              <th className="px-3 py-2.5 text-right">Cách ly</th>
              <th className="px-3 py-2.5 text-right">Chưa xử lý</th>
              <th className="px-3 py-2.5 text-right">Đã xác minh (VERIFIED)</th>
              <th className="px-3 py-2.5">Đánh giá gần nhất</th>
              <th className="py-2.5 pl-3 text-right">Đồng bộ Gold</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((row) => (
              <tr key={row.dataset_id} className="hover:bg-slate-50/70">
                <td className="py-2.5 pr-4 font-medium text-[#172033]">{row.dataset_name}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {row.evaluated_records != null ? formatNumber(row.evaluated_records) : 'Chưa đánh giá'}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">
                  {row.valid_records != null ? formatNumber(row.valid_records) : '—'}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-[#BE123C]">
                  {row.invalid_records != null ? formatNumber(row.invalid_records) : '—'}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-amber-700">
                  {row.quarantined_records != null ? formatNumber(row.quarantined_records) : '—'}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#172033]">
                  {formatNumber(row.open_issues)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {formatNumber(row.verified_issues)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                  {row.last_evaluation_time ? formatDateTime(row.last_evaluation_time) : 'Chưa có'}
                </td>
                <td className="py-2.5 pl-3 text-right">
                  {row.gold_updated ? (
                    <Tag tone="emerald">GOLD_UPDATED</Tag>
                  ) : (
                    <Tag tone="amber">{row.gold_sync_status || row.publication_status}</Tag>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {query.data?.note && <p className="text-xs text-slate-500">{query.data.note}</p>}
    </div>
  )
}

function IngestionTabContent({ domain }: { domain: DomainName }) {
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
  })

  const items = query.data?.items ?? []
  const total = query.data?.total ?? 0

  return (
    <div className="space-y-4 p-4">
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
          {INGESTION_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value || 'all'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {query.isPending ? (
        <LoadingState label="Đang tải hoạt động nhập liệu…" />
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
                <th className="px-3 py-2.5">Kết quả xử lý</th>
                <th className="px-3 py-2.5 text-right">Dòng cần xử lý</th>
                <th className="py-2.5 pl-3 text-right">Trạng thái đồng bộ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((row) => {
                const state = fileStatus(row.processing_status)
                const rowsToFix = row.quality_summary.rows_to_fix
                return (
                  <tr key={row.job_id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-medium text-[#172033]">{row.file_name}</td>
                    <td className="px-3 py-2.5 text-slate-700">{row.dataset_name}</td>
                    <td className="px-3 py-2.5 text-slate-600">{row.uploaded_by || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                      {row.uploaded_at ? formatDateTime(row.uploaded_at) : '—'}
                    </td>
                    <td className="px-3 py-2.5">
                      {state ? <Tag tone={state.tone}>{state.label}</Tag> : row.processing_status}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                      {rowsToFix != null ? formatNumber(rowsToFix) : 'Chưa đánh giá'}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-xs font-medium text-slate-600">
                      {row.synchronization_status.business_sync_status ||
                        row.synchronization_status.gold_status ||
                        '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>{formatNumber(total)} lần nhập liệu</span>
          <div className="flex items-center gap-3">
            <span>
              {offset + 1}–{Math.min(offset + limit, total)} trên {formatNumber(total)}
            </span>
            {total > limit && (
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
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function SupervisionContent({ context }: { context: ManagerContext }) {
  const searchParams = useSearchParams()
  const initialTab: SupervisionTab =
    searchParams.get('tab') === 'ingestion' ? 'ingestion' : 'quality'
  const [tab, setTab] = useState<SupervisionTab>(initialTab)
  const [chosen, setChosen] = useState('')

  const domain = (
    context.domains.find((d) => d.domain === chosen)?.domain ??
    context.default_domain ??
    context.domains[0]?.domain
  ) as DomainName | undefined

  if (!domain) return <EmptyState title="Chưa có phòng ban được phân công" />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          icon={<ShieldCheck />}
          title="Giám sát dữ liệu"
          subtitle="Theo dõi chất lượng theo bộ dữ liệu và hoạt động nhập liệu của phòng ban (chỉ đọc)."
        />
        {context.domains.length > 1 && (
          <select
            aria-label="Phòng ban quản lý"
            className={filterControlClassName}
            value={domain}
            onChange={(e) => setChosen(e.target.value)}
          >
            {context.domains.map((d) => (
              <option key={d.domain} value={d.domain}>
                {d.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex gap-6 border-b border-slate-200 px-4">
          <button
            type="button"
            onClick={() => setTab('quality')}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'quality'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Chất lượng dữ liệu
          </button>
          <button
            type="button"
            onClick={() => setTab('ingestion')}
            className={cn(
              '-mb-px border-b-2 py-3 text-sm font-semibold transition-colors',
              tab === 'ingestion'
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            )}
          >
            Hoạt động nhập liệu
          </button>
        </div>

        {tab === 'quality' ? (
          <QualityTabContent domain={domain} />
        ) : (
          <IngestionTabContent domain={domain} />
        )}
      </div>
    </div>
  )
}

export function ManagerSupervisionView() {
  return <ManagerGate>{(context) => <SupervisionContent context={context} />}</ManagerGate>
}
