'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Info, Layers, Plus, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'

import {
  API_CreateDataset,
  API_DatasetHealth,
  API_GetDataset,
  API_ListDatasetOwnerDepartments,
  API_ListSourceSystems,
} from '@/api/admindata/datasets'
import type { DatasetHealthItem, DatasetHealthState } from '@/api/admindata/datasets'
import { getApiErrorMessage } from '@/api/http'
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

import { DATA_DOMAINS, domainLabel } from './data-helpers'
import { DatasetDetail } from './dataset-detail'

const createDatasetSchema = z.object({
  dataset_code: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập mã bộ dữ liệu (dataset_code).')
    .max(100, 'Mã bộ dữ liệu tối đa 100 ký tự.'),
  dataset_name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên bộ dữ liệu.')
    .max(200, 'Tên bộ dữ liệu tối đa 200 ký tự.'),
  domain: z.enum(['hr', 'academic', 'admissions'], {
    message: 'Vui lòng chọn lĩnh vực hợp lệ.',
  }),
  source_system_id: z.number().int().positive('Vui lòng chọn hệ thống nguồn.'),
  owner_department_id: z.number().int().positive().optional(),
  description: z.string().max(4000, 'Mô tả tối đa 4000 ký tự.').optional(),
})

const inputClass =
  'h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91830]/30'

function CreateDatasetPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [datasetCode, setDatasetCode] = useState('')
  const [datasetName, setDatasetName] = useState('')
  const [domain, setDomain] = useState<'hr' | 'academic' | 'admissions'>('hr')
  const [sourceSystemId, setSourceSystemId] = useState('')
  const [description, setDescription] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const systemsQuery = useQuery({
    queryKey: ['source-systems'],
    queryFn: API_ListSourceSystems,
  })

  const departmentsQuery = useQuery({
    queryKey: ['dataset-owner-departments'],
    queryFn: API_ListDatasetOwnerDepartments,
  })

  const createMutation = useMutation({
    mutationFn: API_CreateDataset,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['datasets'] })
      toast.success(`Đã đăng ký bộ dữ liệu “${created.dataset_name}” (#${created.dataset_id}).`)
      onClose()
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (createMutation.isPending) return
    setFormError(null)
    createMutation.reset()

    const parsed = createDatasetSchema.safeParse({
      dataset_code: datasetCode,
      dataset_name: datasetName,
      domain,
      source_system_id: Number(sourceSystemId),
      owner_department_id: ownerId ? Number(ownerId) : undefined,
      description: description.trim() ? description.trim() : undefined,
    })

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Thông tin đăng ký chưa hợp lệ.')
      return
    }

    createMutation.mutate({
      ...parsed.data,
      description: parsed.data.description ?? null,
    })
  }

  return (
    <Card
      title="Đăng ký bộ dữ liệu Bronze mới"
      subtitle="Đăng ký metadata bộ dữ liệu trong catalog để liên kết khi nạp dữ liệu"
      right={
        <Button variant="ghost" onClick={onClose} aria-label="Đóng biểu mẫu đăng ký bộ dữ liệu">
          <X className="size-4" aria-hidden="true" />
        </Button>
      }
    >
      <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit} noValidate>
        <div className="space-y-1.5">
          <label htmlFor="ds-code" className="block text-xs font-semibold text-slate-700">
            Mã bộ dữ liệu (dataset_code) *
          </label>
          <input
            id="ds-code"
            className={`${inputClass} font-mono`}
            value={datasetCode}
            onChange={(e) => setDatasetCode(e.target.value)}
            placeholder="HR_EMPLOYEES"
            maxLength={100}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ds-name" className="block text-xs font-semibold text-slate-700">
            Tên bộ dữ liệu *
          </label>
          <input
            id="ds-name"
            className={inputClass}
            value={datasetName}
            onChange={(e) => setDatasetName(e.target.value)}
            placeholder="Danh sách nhân viên"
            maxLength={200}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ds-domain" className="block text-xs font-semibold text-slate-700">
            Lĩnh vực *
          </label>
          <select
            id="ds-domain"
            className={inputClass}
            value={domain}
            onChange={(e) => setDomain(e.target.value as 'hr' | 'academic' | 'admissions')}
          >
            {DATA_DOMAINS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ds-system" className="block text-xs font-semibold text-slate-700">
            Hệ thống nguồn *
          </label>
          <select
            id="ds-system"
            className={inputClass}
            value={sourceSystemId}
            onChange={(e) => setSourceSystemId(e.target.value)}
          >
            <option value="">
              {systemsQuery.isPending ? 'Đang tải hệ thống nguồn…' : 'Chọn hệ thống nguồn'}
            </option>
            {(systemsQuery.data ?? []).map((sys) => (
              <option key={sys.source_system_id} value={String(sys.source_system_id)}>
                {sys.source_name} ({sys.source_code})
              </option>
            ))}
          </select>
          {systemsQuery.isError && (
            <p className="text-[11px] text-rose-600">
              {getApiErrorMessage(systemsQuery.error, 'Không tải được danh sách hệ thống nguồn.')}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ds-owner" className="block text-xs font-semibold text-slate-700">
            Phòng ban sở hữu
          </label>
          <select
            id="ds-owner"
            className={inputClass}
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
          >
            <option value="">Dùng phòng ban mặc định</option>
            {departmentsQuery.data?.map((department) => (
              <option key={department.department_id} value={department.department_id}>
                {department.department_name} ({department.department_code})
              </option>
            ))}
          </select>
          {departmentsQuery.isError && (
            <p role="alert" className="text-xs text-rose-700">
              Không tải được danh sách phòng ban.
            </p>
          )}
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label htmlFor="ds-description" className="block text-xs font-semibold text-slate-700">
            Mô tả (tùy chọn)
          </label>
          <textarea
            id="ds-description"
            rows={2}
            maxLength={4000}
            className="w-full rounded-md border border-slate-300 bg-white p-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91830]/30"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Dữ liệu nhân sự dùng cho tầng Bronze"
          />
        </div>

        {(formError || createMutation.isError) && (
          <div
            role="alert"
            className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 md:col-span-2"
          >
            {formError ??
              getApiErrorMessage(createMutation.error, 'Không thể đăng ký bộ dữ liệu mới.')}
          </div>
        )}

        <div className="flex justify-end gap-2 md:col-span-2">
          <Button variant="outline" onClick={onClose} disabled={createMutation.isPending}>
            Hủy
          </Button>
          <Button loading={createMutation.isPending} type="submit" variant="primary">
            {createMutation.isPending ? 'Đang đăng ký…' : 'Đăng ký bộ dữ liệu'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** Nhãn, màu và mô tả của từng tình trạng; thứ tự = thứ tự thẻ tóm tắt. */
export const HEALTH: Record<DatasetHealthState, { label: string; card: string; tone: StatusTone }> =
  {
    issues: { label: 'Có lỗi cần xử lý', card: 'có lỗi cần xử lý', tone: 'rose' },
    stale: { label: 'Lâu chưa cập nhật', card: 'lâu chưa cập nhật', tone: 'amber' },
    never: { label: 'Chưa có dữ liệu', card: 'chưa từng có dữ liệu', tone: 'slate' },
    ok: { label: 'Tốt', card: 'đang tốt', tone: 'emerald' },
    inactive: { label: 'Ngừng dùng', card: 'ngừng dùng', tone: 'slate' },
  }

const CARDS: DatasetHealthState[] = ['issues', 'stale', 'never', 'ok']

/** "6 ngày trước" / "Hôm nay" / "Chưa từng nạp". */
export function lastImport(item: DatasetHealthItem): string {
  if (!item.last_success_at || item.days_since_success == null) return 'Chưa từng nạp'
  if (item.days_since_success === 0) return 'Hôm nay'
  return `${formatNumber(item.days_since_success)} ngày trước`
}

/** Lý do ngắn của tình trạng, hiện dưới nhãn. */
export function healthReason(item: DatasetHealthItem): string | null {
  if (item.health === 'issues') {
    const parts = []
    if (item.open_issues) parts.push(`${formatNumber(item.open_issues)} phiếu lỗi đang mở`)
    if (item.last_job_status === 'FAILED') parts.push('lần nạp gần nhất thất bại')
    return parts.join(', ')
  }
  if (item.health === 'stale') return `quá hạn ${formatNumber(item.stale_after_days)} ngày`
  return null
}

export function filterDatasets(
  items: DatasetHealthItem[],
  { search, domain, department, health }: Filters
): DatasetHealthItem[] {
  const term = search.trim().toLowerCase()
  return items.filter(
    (item) =>
      (!term ||
        item.dataset_name.toLowerCase().includes(term) ||
        item.dataset_code.toLowerCase().includes(term)) &&
      (!domain || item.domain === domain) &&
      (!department || item.department_name === department) &&
      (!health || item.health === health)
  )
}

interface Filters {
  search: string
  domain: string
  department: string
  health: DatasetHealthState | ''
}

export function DatasetsView() {
  const [showCreate, setShowCreate] = useState(false)
  const [filters, setFilters] = useState<Filters>({
    search: '',
    domain: '',
    department: '',
    health: '',
  })
  const [selectedId, setSelectedId] = useState<number | null>(null)

  // Danh sách nhỏ (vài chục bộ): tải một lần, lọc ngay trên trình duyệt.
  const healthQuery = useQuery({
    queryKey: ['datasets', 'health'],
    queryFn: API_DatasetHealth,
  })
  const detailQuery = useQuery({
    queryKey: ['datasets', 'detail', selectedId],
    queryFn: () => API_GetDataset(selectedId!),
    enabled: selectedId !== null,
  })
  const departmentsQuery = useQuery({
    queryKey: ['dataset-owner-departments'],
    queryFn: API_ListDatasetOwnerDepartments,
  })

  const data = healthQuery.data
  const items = data?.items ?? []
  const rows = filterDatasets(items, filters)
  const departments = [...new Set(items.map((i) => i.department_name).filter(Boolean))] as string[]
  const filtered = Object.values(filters).some(Boolean)

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<Layers />}
        breadcrumb={['Quản trị dữ liệu', 'Bộ dữ liệu']}
        title="Quản lý bộ dữ liệu"
        description="Tình trạng từng bộ dữ liệu: phòng sở hữu, lần nạp gần nhất, chất lượng và lỗi đang mở."
        actions={
          <Button
            variant="primary"
            onClick={() => setShowCreate(true)}
            icon={<Plus className="size-3.5" aria-hidden="true" />}
          >
            Đăng ký bộ dữ liệu
          </Button>
        }
      />

      <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
        <Info className="mt-0.5 size-4 shrink-0 text-[#b91830]" aria-hidden="true" />
        <p>
          Đăng ký bộ dữ liệu chỉ khai báo thông tin trong hệ thống. Phòng ban sở hữu nạp tệp vào bộ
          này; quản trị dữ liệu theo dõi các lần nạp ở{' '}
          <Link href="/data/ingestion" className="font-semibold text-[#b91830] hover:underline">
            Lịch sử tiếp nhận
          </Link>
          .
        </p>
      </div>

      {showCreate && <CreateDatasetPanel onClose={() => setShowCreate(false)} />}

      {data && (
        <div
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          role="group"
          aria-label="Lọc theo tình trạng"
        >
          {CARDS.map((key) => {
            const active = filters.health === key
            const count = data.counts[key] ?? 0
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => set('health', active ? '' : key)}
                className={cn(
                  'rounded-xl border bg-white p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91830]',
                  active
                    ? 'border-2 border-[#b91830]/50 bg-rose-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                )}
              >
                <span className="block text-2xl font-semibold tabular-nums text-[#172033]">
                  {formatNumber(count)}
                  <span className="ml-1 text-sm font-normal text-slate-500">
                    / {formatNumber(data.counts.total)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
                  <Tag tone={HEALTH[key].tone}>{HEALTH[key].label}</Tag>
                  <span>bộ {HEALTH[key].card}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:basis-72">
          <label htmlFor="datasets-search" className="sr-only">
            Tìm theo tên hoặc mã bộ dữ liệu
          </label>
          <Search
            className="pointer-events-none absolute left-2.5 top-3 size-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="datasets-search"
            type="search"
            value={filters.search}
            onChange={(e) => set('search', e.target.value)}
            placeholder="Tìm tên hoặc mã bộ dữ liệu…"
            className={`${filterControlClassName} w-full pl-8`}
          />
        </div>
        <select
          aria-label="Lĩnh vực"
          value={filters.domain}
          onChange={(e) => set('domain', e.target.value)}
          className={filterControlClassName}
        >
          <option value="">Tất cả lĩnh vực</option>
          {DATA_DOMAINS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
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
          value={filters.health}
          onChange={(e) => set('health', e.target.value as DatasetHealthState | '')}
          className={filterControlClassName}
        >
          <option value="">Mọi tình trạng</option>
          {(Object.keys(HEALTH) as DatasetHealthState[]).map((key) => (
            <option key={key} value={key}>
              {HEALTH[key].label}
            </option>
          ))}
        </select>
        {filtered && (
          <Button
            variant="outline"
            icon={<X className="size-3.5" aria-hidden="true" />}
            onClick={() => setFilters({ search: '', domain: '', department: '', health: '' })}
          >
            Xóa lọc
          </Button>
        )}
      </div>

      <Card
        title="Bộ dữ liệu"
        subtitle="Bộ cần chú ý đứng trước. Bấm vào tên để xem chi tiết và quy định tiếp nhận."
        bodyClassName="p-0"
      >
        {healthQuery.isPending ? (
          <TableSkeleton columns={7} label="Đang tải danh sách bộ dữ liệu…" />
        ) : healthQuery.isError ? (
          <div className="p-4">
            <ErrorState
              message={getApiErrorMessage(
                healthQuery.error,
                'Không tải được danh sách bộ dữ liệu.'
              )}
              retrying={healthQuery.isFetching}
              onRetry={() => void healthQuery.refetch()}
            />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={items.length ? 'Không có bộ dữ liệu phù hợp với bộ lọc' : 'Chưa có bộ dữ liệu'}
            description={
              items.length ? 'Thử bỏ bớt điều kiện lọc.' : 'Bấm Đăng ký bộ dữ liệu để tạo mới.'
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    {[
                      'Bộ dữ liệu',
                      'Phòng sở hữu',
                      'Lần nạp gần nhất',
                      'Số dòng',
                      'Hợp lệ',
                      'Lỗi mở',
                      'Tình trạng',
                    ].map((heading, index) => (
                      <th
                        key={heading}
                        scope="col"
                        className={cn(
                          'px-3 py-2 font-medium',
                          index >= 3 && index <= 5 && 'text-right'
                        )}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((item) => {
                    const isSelected = selectedId === item.dataset_id
                    const reason = healthReason(item)
                    return (
                      <tr
                        key={item.dataset_id}
                        className={isSelected ? 'bg-[#fff3f5]/60' : 'hover:bg-slate-50'}
                      >
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => setSelectedId(isSelected ? null : item.dataset_id)}
                            className="text-left font-semibold text-slate-900 hover:underline"
                          >
                            {item.dataset_name}
                          </button>
                          <span className="block font-mono text-[11px] text-slate-500">
                            {item.dataset_code} · {domainLabel(item.domain)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {item.department_name ?? (
                            <span className="text-amber-700">Chưa có phòng sở hữu</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {lastImport(item)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                          {item.records == null ? '—' : formatNumber(item.records)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                          {item.valid_rate == null
                            ? '—'
                            : `${item.valid_rate.toLocaleString('vi-VN')}%`}
                        </td>
                        <td
                          className={cn(
                            'px-3 py-2.5 text-right tabular-nums',
                            item.open_issues ? 'font-semibold text-rose-700' : 'text-slate-500'
                          )}
                        >
                          {formatNumber(item.open_issues)}
                        </td>
                        <td className="px-3 py-2.5">
                          <Tag tone={HEALTH[item.health].tone}>{HEALTH[item.health].label}</Tag>
                          {reason && <span className="block text-xs text-slate-500">{reason}</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
              {filtered
                ? `${formatNumber(rows.length)}/${formatNumber(items.length)} bộ dữ liệu khớp bộ lọc.`
                : `${formatNumber(items.length)} bộ dữ liệu.`}{' '}
              Số dòng và tỷ lệ hợp lệ lấy từ lần kiểm tra gần nhất.
            </p>
          </>
        )}
      </Card>

      <DetailDrawer
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title={detailQuery.data?.dataset_name ?? 'Chi tiết bộ dữ liệu'}
      >
        {detailQuery.isPending ? (
          <LoadingState />
        ) : detailQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(detailQuery.error, 'Không tải được chi tiết bộ dữ liệu.')}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          detailQuery.data && (
            <DatasetDetail
              key={detailQuery.data.dataset_id}
              dataset={detailQuery.data}
              department={
                departmentsQuery.data?.find(
                  (department) => department.department_id === detailQuery.data.owner_department_id
                )?.department_name
              }
            />
          )
        )}
      </DetailDrawer>
    </div>
  )
}
