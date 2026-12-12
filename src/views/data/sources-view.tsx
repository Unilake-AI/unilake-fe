'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Database, Plus, Search, X } from 'lucide-react'
import { toast } from 'sonner'

import { API_DataSourceOverview, API_UpdateDataSource } from '@/api/admindata/data-sources'
import type { DataSourceOverviewItem } from '@/api/admindata/data-sources'
import { API_CreateSourceSystem } from '@/api/admindata/datasets'
import { getApiErrorMessage } from '@/api/http'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Tag,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { cn } from '@/lib/utils'

import { domainLabel } from './data-helpers'

const selectClass =
  'h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91830]'

function CreateSourceSystemDialog() {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const create = useMutation({
    mutationFn: API_CreateSourceSystem,
    onSuccess: async (system) => {
      await queryClient.invalidateQueries({ queryKey: ['source-systems'] })
      toast.success(`Đã đăng ký hệ thống nguồn “${system.source_name}”.`)
      setOpen(false)
    },
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!create.isPending) {
          create.reset()
          setOpen(next)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">Đăng ký hệ thống nguồn</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Đăng ký hệ thống nguồn</DialogTitle>
        <DialogDescription>
          Hệ thống đã đăng ký sẽ xuất hiện khi thêm nguồn kết nối hoặc tạo bộ dữ liệu Bronze.
        </DialogDescription>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (create.isPending) return
            const data = new FormData(event.currentTarget)
            const sourceCode = (data.get('code') as string).trim()
            const sourceName = (data.get('name') as string).trim()
            if (!sourceCode || !sourceName) return
            create.mutate({
              source_code: sourceCode,
              source_name: sourceName,
              source_type: data.get('type') as string,
              description: (data.get('description') as string).trim() || undefined,
            })
          }}
        >
          <label className="grid gap-1 text-sm font-medium">
            Mã hệ thống
            <input name="code" className={selectClass} required maxLength={50} />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Tên hệ thống
            <input name="name" className={selectClass} required maxLength={200} />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Loại hệ thống
            <select name="type" className={selectClass}>
              <option value="DATABASE">Cơ sở dữ liệu</option>
              <option value="FILE">Tệp hoặc kho lưu trữ</option>
              <option value="API">API</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Mô tả
            <textarea
              name="description"
              rows={3}
              maxLength={4000}
              className="rounded-md border p-2 text-sm"
            />
          </label>
          {create.isError && (
            <p role="alert" className="text-xs text-rose-700">
              {getApiErrorMessage(create.error, 'Không đăng ký được hệ thống nguồn.')}
            </p>
          )}
          <Button type="submit" variant="primary" loading={create.isPending}>
            Đăng ký
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

type StatusFilter = '' | 'failing' | 'active' | 'inactive'

interface Filters {
  search: string
  department: string
  status: StatusFilter
}

const EMPTY_FILTERS: Filters = { search: '', department: '', status: '' }

/** "Hôm nay" / "Hôm qua" / "6 ngày trước" / "Chưa chạy lần nào". */
export function ago(iso: string | null, now = new Date()): string {
  if (!iso) return 'Chưa chạy lần nào'
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((start(now) - start(new Date(iso))) / 86_400_000)
  if (days <= 0) return 'Hôm nay'
  if (days === 1) return 'Hôm qua'
  return `${formatNumber(days)} ngày trước`
}

export function filterSources(items: DataSourceOverviewItem[], filters: Filters) {
  const term = filters.search.trim().toLowerCase()
  return items.filter(
    (item) =>
      (!term ||
        [item.dataset_name, item.dataset_code, item.source_name, item.location]
          .filter(Boolean)
          .some((text) => text!.toLowerCase().includes(term))) &&
      (!filters.department || item.department_name === filters.department) &&
      (filters.status === '' ||
        (filters.status === 'failing' && item.failing) ||
        (filters.status === 'active' && item.is_active) ||
        (filters.status === 'inactive' && !item.is_active))
  )
}

/** "2/5 lần gần nhất lỗi" khi có lần lỗi trong các lần gần nhất, ngược lại null. */
export function recentFailures(statuses: string[]) {
  const failed = statuses.filter((status) => status === 'FAILED').length
  return failed ? `${failed}/${statuses.length} lần gần nhất lỗi` : null
}

function ConfirmDisable({
  source,
  pending,
  onCancel,
  onConfirm,
}: {
  source: DataSourceOverviewItem | null
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={source !== null} onOpenChange={(open) => !open && !pending && onCancel()}>
      <DialogContent>
        <DialogTitle>Tắt nguồn {source?.dataset_name ?? source?.source_name}?</DialogTitle>
        <DialogDescription>
          {source?.kind === 'upload'
            ? `${source.department_name ?? 'Phòng ban sở hữu'} sẽ không nạp được tệp vào bộ “${source.dataset_name ?? source.source_name}” cho tới khi nguồn được bật lại.`
            : 'Kết nối sẽ ngừng thu thập dữ liệu cho tới khi được bật lại.'}
        </DialogDescription>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            Hủy
          </Button>
          <Button variant="primary" loading={pending} onClick={onConfirm}>
            Tắt nguồn
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function SourcesView() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [confirming, setConfirming] = useState<DataSourceOverviewItem | null>(null)

  const overview = useQuery({
    queryKey: ['datasources', 'overview'],
    queryFn: API_DataSourceOverview,
  })

  const toggle = useMutation({
    mutationFn: (source: DataSourceOverviewItem) =>
      API_UpdateDataSource(source.data_source_id, { is_active: !source.is_active }),
    onSuccess: async (saved) => {
      setConfirming(null)
      await queryClient.invalidateQueries({ queryKey: ['datasources'] })
      toast.success(`Đã ${saved.is_active ? 'bật' : 'tắt'} nguồn “${saved.source_name}”.`)
    },
  })

  const data = overview.data
  const items = data?.items ?? []
  const rows = filterSources(items, filters)
  const connections = rows.filter((item) => item.kind === 'connection')
  const uploads = rows.filter((item) => item.kind === 'upload')
  const departments = [
    ...new Set(items.map((item) => item.department_name).filter(Boolean)),
  ] as string[]
  const filtered = filters.search !== '' || filters.department !== '' || filters.status !== ''
  const selected = items.find((item) => item.data_source_id === selectedId) ?? null

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  function requestToggle(source: DataSourceOverviewItem) {
    if (source.is_active) setConfirming(source)
    else toggle.mutate(source)
  }

  function toggleButton(source: DataSourceOverviewItem) {
    const label = source.dataset_name ?? source.source_name
    return (
      <Button
        variant="ghost"
        loading={toggle.isPending && toggle.variables?.data_source_id === source.data_source_id}
        disabled={toggle.isPending}
        onClick={() => requestToggle(source)}
        aria-label={`${source.is_active ? 'Tắt' : 'Bật'} nguồn ${label}`}
      >
        {source.is_active ? 'Tắt' : 'Bật'}
      </Button>
    )
  }

  function nameButton(source: DataSourceOverviewItem, children: string) {
    const open = selectedId === source.data_source_id
    return (
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setSelectedId(open ? null : source.data_source_id)}
        className="text-left font-semibold text-slate-900 hover:underline"
      >
        {children}
      </button>
    )
  }

  function state(source: DataSourceOverviewItem) {
    if (!source.is_active) return <Tag tone="slate">Đã tắt</Tag>
    const failures = recentFailures(source.recent_statuses)
    return (
      <>
        {source.failing ? (
          <Tag tone="rose">Lỗi lần gần nhất</Tag>
        ) : (
          <Tag tone="emerald">Đang chạy</Tag>
        )}
        {failures && <span className="mt-1 block text-xs text-rose-700">{failures}</span>}
      </>
    )
  }

  const cards: { key: StatusFilter; label: string; value: number; tone: string }[] = data
    ? [
        {
          key: 'active',
          label: 'nguồn đang chạy',
          value: data.counts.active,
          tone: 'text-emerald-700',
        },
        {
          key: 'failing',
          label: 'nguồn lỗi lần gần nhất',
          value: data.counts.failing,
          tone: 'text-rose-700',
        },
        {
          key: 'inactive',
          label: 'nguồn đã tắt',
          value: data.counts.inactive,
          tone: 'text-slate-700',
        },
      ]
    : []

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<Database />}
        breadcrumb={['Quản trị dữ liệu', 'Nguồn dữ liệu']}
        title="Quản lý nguồn dữ liệu"
        description="Dữ liệu vào từng bộ bằng đường nào, của phòng nào, và các lần nạp gần đây có ổn không."
        actions={
          <>
            <CreateSourceSystemDialog />
            <Link
              href="/data/sources/new"
              className="action-positive inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Thêm kết nối
            </Link>
          </>
        }
      />

      {data && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <span className="block text-2xl font-semibold tabular-nums text-[#172033]">
              {formatNumber(data.counts.systems)}
            </span>
            <span className="text-sm text-slate-600">
              hệ thống nguồn · {formatNumber(data.counts.total)} nguồn
            </span>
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
                <span className={cn('block text-2xl font-semibold tabular-nums', card.tone)}>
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
          <label htmlFor="sources-search" className="sr-only">
            Tìm theo bộ dữ liệu hoặc tên nguồn
          </label>
          <Search
            className="pointer-events-none absolute left-2.5 top-3 size-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="sources-search"
            type="search"
            value={filters.search}
            onChange={(e) => set('search', e.target.value)}
            placeholder="Tìm bộ dữ liệu hoặc tên nguồn…"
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
          aria-label="Tình trạng"
          value={filters.status}
          onChange={(e) => set('status', e.target.value as StatusFilter)}
          className={filterControlClassName}
        >
          <option value="">Mọi tình trạng</option>
          <option value="active">Đang chạy</option>
          <option value="failing">Lỗi lần gần nhất</option>
          <option value="inactive">Đã tắt</option>
        </select>
        {filtered && (
          <Button
            variant="outline"
            icon={<X className="size-3.5" aria-hidden="true" />}
            onClick={() => setFilters(EMPTY_FILTERS)}
          >
            Xóa lọc
          </Button>
        )}
      </div>

      {overview.isPending ? (
        <Card title="Nguồn dữ liệu" bodyClassName="p-0">
          <TableSkeleton columns={7} label="Đang tải nguồn dữ liệu…" />
        </Card>
      ) : overview.isError ? (
        <ErrorState
          message={getApiErrorMessage(overview.error, 'Không tải được danh sách nguồn dữ liệu.')}
          retrying={overview.isFetching}
          onRetry={() => void overview.refetch()}
        />
      ) : (
        <>
          <Card
            title={`Kết nối tự động (${formatNumber(connections.length)})`}
            subtitle="Cơ sở dữ liệu hoặc API mà hệ thống tự thu thập theo lịch. Quản trị dữ liệu cấu hình và chịu trách nhiệm phần này."
            bodyClassName="p-0"
          >
            {connections.length === 0 ? (
              <EmptyState
                title={filtered ? 'Không có kết nối khớp bộ lọc' : 'Chưa có kết nối tự động nào'}
                description={
                  filtered
                    ? 'Thử bỏ bớt điều kiện lọc.'
                    : 'Hiện dữ liệu chỉ vào qua tệp do phòng ban nạp. Bấm Thêm kết nối để thu thập thẳng từ một cơ sở dữ liệu hoặc API.'
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      {[
                        'Kết nối',
                        'Nạp vào bộ',
                        'Vị trí',
                        'Lần chạy gần nhất',
                        'Tình trạng',
                        '',
                      ].map((head) => (
                        <th key={head} scope="col" className="px-3 py-2 font-medium">
                          {head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {connections.map((source) => (
                      <tr key={source.data_source_id} className="align-top hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          {nameButton(source, source.source_name)}
                          <span className="block text-xs text-slate-500">
                            {source.system_name} · {source.source_type}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {source.dataset_name ?? (
                            <span className="text-amber-700">Chưa gắn bộ</span>
                          )}
                        </td>
                        <td className="max-w-[240px] truncate px-3 py-2.5 font-mono text-xs text-slate-600">
                          {source.location ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {ago(source.last_run_at)}
                        </td>
                        <td className="px-3 py-2.5">{state(source)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <Link
                            href={`/data/sources/${source.data_source_id}`}
                            className="inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold text-[#a9162e] hover:bg-[#fff3f5]"
                            aria-label={`Sửa kết nối ${source.source_name}`}
                          >
                            Sửa
                          </Link>
                          {toggleButton(source)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card
            title={`Tệp tải lên (${formatNumber(uploads.length)})`}
            subtitle="Hệ thống tự tạo khi phòng ban nạp tệp lần đầu vào một bộ dữ liệu. Nguồn lỗi đứng trước."
            bodyClassName="p-0"
          >
            {uploads.length === 0 ? (
              <EmptyState
                title={filtered ? 'Không có nguồn khớp bộ lọc' : 'Chưa có phòng ban nào nạp tệp'}
                description={filtered ? 'Thử bỏ bớt điều kiện lọc.' : undefined}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      {[
                        'Nạp vào bộ',
                        'Phòng sở hữu',
                        'Định dạng',
                        'Lần nạp gần nhất',
                        'Số lần',
                        'Tình trạng',
                        '',
                      ].map((head) => (
                        <th
                          key={head}
                          scope="col"
                          className={cn('px-3 py-2 font-medium', head === 'Số lần' && 'text-right')}
                        >
                          {head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {uploads.map((source) => (
                      <tr
                        key={source.data_source_id}
                        className={cn(
                          'align-top',
                          selectedId === source.data_source_id
                            ? 'bg-[#fff3f5]/60'
                            : 'hover:bg-slate-50'
                        )}
                      >
                        <td className="px-3 py-2.5">
                          {nameButton(source, source.dataset_name ?? source.source_name)}
                          <span className="block font-mono text-[11px] text-slate-500">
                            {source.source_name}
                            {source.domain ? ` · ${domainLabel(source.domain)}` : ''}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {source.department_name ?? (
                            <span className="text-amber-700">Chưa có phòng</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <Tag tone="sky">
                            {source.source_type === 'EXCEL' ? 'Excel' : source.source_type}
                          </Tag>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {ago(source.last_run_at)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                          {formatNumber(source.ingestion_count)}
                        </td>
                        <td className="px-3 py-2.5">{state(source)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          {toggleButton(source)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {toggle.isError && (
            <p role="alert" className="text-xs text-rose-600">
              {getApiErrorMessage(toggle.error, 'Không đổi được trạng thái nguồn dữ liệu.')}
            </p>
          )}
        </>
      )}

      {selected && (
        <Card
          title={selected.dataset_name ?? selected.source_name}
          subtitle={`${selected.source_name} · ${selected.system_name}`}
          right={
            <Button variant="ghost" onClick={() => setSelectedId(null)}>
              Đóng
            </Button>
          }
        >
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ['Phòng sở hữu', selected.department_name ?? '—'],
                [
                  'Loại',
                  `${selected.kind === 'upload' ? 'Tệp tải lên' : 'Kết nối tự động'} · ${selected.source_type}`,
                ],
                ['Lần chạy gần nhất', formatDateTime(selected.last_run_at)],
                ['Tổng số lần', formatNumber(selected.ingestion_count)],
                ['Tạo lúc', formatDateTime(selected.created_at)],
                ['Vị trí', selected.location ?? '—'],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="mt-0.5 break-all text-slate-900">{value}</dd>
              </div>
            ))}
            {selected.failing && selected.last_error && (
              <div className="sm:col-span-4">
                <dt className="text-xs text-slate-500">Lỗi lần gần nhất</dt>
                <dd className="mt-0.5 rounded-md bg-rose-50 px-3 py-2 text-rose-800">
                  {selected.last_error}
                </dd>
              </div>
            )}
          </dl>
          <p className="mt-3 text-xs text-slate-500">
            Xem từng lần nạp ở{' '}
            <Link href="/data/ingestion" className="font-semibold text-[#b91830] hover:underline">
              Lịch sử tiếp nhận
            </Link>
            .
          </p>
        </Card>
      )}

      <ConfirmDisable
        source={confirming}
        pending={toggle.isPending}
        onCancel={() => setConfirming(null)}
        onConfirm={() => confirming && toggle.mutate(confirming)}
      />
    </div>
  )
}
