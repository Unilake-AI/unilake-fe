'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { API_ListCleaningRuns } from '@/api/admindata/cleaning'
import { API_UpdateDataset } from '@/api/admindata/datasets'
import { API_GoldSources } from '@/api/admindata/gold'
import { getGovernanceReport } from '@/api/admindata/reports'
import { getApiErrorMessage } from '@/api/http'
import { API_ListDataSources } from '@/api/shared/data-sources'
import { API_ListStaffImportTypes } from '@/api/staff/upload'
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  formatDateTime,
  statusLabel,
} from '@/components/page/page-parts'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { DatasetItem } from '@/types/datasets'

import { domainLabel } from './data-helpers'
import { DatasetOwner } from './dataset-owner'
import { reportValue } from './governance-reports-view'

function DatasetEditor({ dataset, policy = false }: { dataset: DatasetItem; policy?: boolean }) {
  const client = useQueryClient()
  const [name, setName] = useState(dataset.dataset_name)
  const [description, setDescription] = useState(dataset.description ?? '')
  const [inherit, setInherit] = useState(dataset.upload_import_types == null)
  const [selected, setSelected] = useState(dataset.upload_import_types ?? [])
  const workflows = useQuery({
    queryKey: ['mapping-admin', 'workflows'],
    queryFn: API_ListStaffImportTypes,
    enabled: policy,
  })
  const options =
    workflows.data?.filter(({ domain, enabled }) => domain === dataset.domain && enabled) ?? []
  const save = useMutation({
    mutationFn: () =>
      API_UpdateDataset(dataset.dataset_id, {
        dataset_name: policy ? dataset.dataset_name : name.trim(),
        description: policy ? (dataset.description ?? null) : description.trim() || null,
        expected_dataset_name: dataset.dataset_name,
        expected_description: dataset.description ?? null,
        ...(policy
          ? {
              upload_import_types: inherit
                ? null
                : options
                    .map(({ import_type }) => import_type)
                    .filter((code) => selected.includes(code)),
              expected_upload_import_types: dataset.upload_import_types ?? null,
            }
          : {}),
      }),
    onSuccess: (updated) => {
      client.setQueryData(['datasets', 'detail', dataset.dataset_id], updated)
      void client.invalidateQueries({ queryKey: ['datasets'] })
    },
  })
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate()
      }}
    >
      {policy ? (
        <div className="space-y-2">
          {workflows.isPending ? (
            <LoadingState />
          ) : workflows.isError ? (
            <ErrorState
              message="Không thể tải danh mục loại dữ liệu."
              onRetry={() => void workflows.refetch()}
            />
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={inherit}
                  onChange={(e) => setInherit(e.target.checked)}
                />
                Theo danh mục hỗ trợ của lĩnh vực
              </label>
              {!inherit && (
                <fieldset className="space-y-2 rounded-md border p-3">
                  <legend className="px-1 text-sm font-semibold">Loại dữ liệu được phép nạp</legend>
                  {options.map((entry) => (
                    <label key={entry.import_type} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selected.includes(entry.import_type)}
                        onChange={(event) =>
                          setSelected((current) =>
                            event.target.checked
                              ? [...current, entry.import_type]
                              : current.filter((value) => value !== entry.import_type)
                          )
                        }
                      />
                      {entry.label}
                    </label>
                  ))}
                  {!selected.some((code) =>
                    options.some(({ import_type }) => import_type === code)
                  ) && (
                    <p className="text-sm text-muted-foreground">
                      Danh sách trống sẽ tắt nạp tệp lẻ cho bộ dữ liệu này.
                    </p>
                  )}
                </fieldset>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          <label className="grid gap-1 text-sm">
            Tên bộ dữ liệu
            <Input
              value={name}
              required
              maxLength={200}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Mô tả
            <textarea
              className="min-h-20 rounded-md border bg-card p-2"
              value={description}
              maxLength={4000}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </>
      )}
      {save.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getApiErrorMessage(save.error, 'Không thể cập nhật bộ dữ liệu.')}
        </p>
      )}
      {save.isSuccess && (
        <p role="status" className="text-sm text-emerald-700">
          Đã lưu thay đổi.
        </p>
      )}
      <Button
        type="submit"
        loading={save.isPending}
        disabled={!name.trim() || (policy && !workflows.data)}
      >
        Lưu thay đổi
      </Button>
    </form>
  )
}

function DatasetRelated({ dataset, section }: { dataset: DatasetItem; section: string }) {
  const [offset, setOffset] = useState(0)
  const id = dataset.dataset_id
  const size = 20
  const sources = useQuery({
    queryKey: ['dataset-detail', id, 'sources', offset],
    queryFn: () =>
      API_ListDataSources({
        source_system_id: dataset.source_system_id!,
        page: offset / size + 1,
        page_size: size,
      }),
    enabled: section === 'sources' && dataset.source_system_id != null,
  })
  const history = useQuery({
    queryKey: ['dataset-detail', id, 'history', offset],
    queryFn: () => API_ListCleaningRuns({ dataset_id: id, limit: size, offset }),
    enabled: section === 'history',
  })
  const versions = useQuery({
    queryKey: ['dataset-detail', id, 'versions', offset],
    queryFn: () => API_GoldSources({ dataset_id: id, limit: size, offset }),
    enabled: section === 'version',
  })
  const quality = useQuery({
    queryKey: ['governance', 'report', 'dataset-quality', id],
    queryFn: () => getGovernanceReport('dataset-quality', { dataset_id: id }),
    enabled: section === 'quality',
  })
  if (section === 'sources' && dataset.source_system_id == null)
    return <EmptyState title="Chưa liên kết hệ thống nguồn" />
  const query =
    section === 'sources'
      ? sources
      : section === 'history'
        ? history
        : section === 'version'
          ? versions
          : quality
  if (query.isPending) return <LoadingState />
  if (query.isError)
    return (
      <ErrorState
        message="Không thể tải thông tin bộ dữ liệu."
        onRetry={() => void query.refetch()}
      />
    )
  const more =
    section === 'sources'
      ? offset + size < (sources.data?.total ?? 0)
      : (section === 'history' ? history.data : versions.data)?.length === size

  const sourceItems = sources.data?.items.map((source) => (
    <li key={source.data_source_id} className="py-2">
      <Link href={`/data/sources/${source.data_source_id}`} className="text-primary underline">
        {source.source_name}
      </Link>
      <span className="ml-2 text-muted-foreground">
        {source.is_active ? 'Đang hoạt động' : 'Đã tắt'}
      </span>
    </li>
  ))
  const historyItems = history.data?.map((run) => (
    <li key={run.run_id} className="space-y-1 py-2">
      <Link
        href={`/data/cleaning?jobId=${run.ingestion_job_id}`}
        className="text-primary underline"
      >
        Lần nạp {run.ingestion_job_id}
      </Link>
      <p>
        {formatDateTime(run.started_at)} · {statusLabel(run.cleaning_status)} ·{' '}
        {statusLabel(run.publication_status)}
      </p>
    </li>
  ))
  const versionItems = versions.data?.map((version) => (
    <li key={version.scope} className="space-y-1 py-2">
      <p>Phiên bản đang dùng để tổng hợp</p>
      <p>Tổng hợp · {statusLabel(version.sync_status)}</p>
      <p>
        Cập nhật nghiệp vụ ·{' '}
        {version.database_sync_status
          ? statusLabel(version.database_sync_status)
          : 'Chưa có kết quả'}
      </p>
      <details>
        <summary>Định danh phiên bản</summary>
        <p className="break-all font-mono text-xs">{version.silver_snapshot_id}</p>
      </details>
    </li>
  ))
  if (section === 'quality') {
    return quality.data?.status === 'READY' ? (
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {quality.data.summary.slice(1).map(([label, count]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{reportValue(count)}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <EmptyState title="Chưa có kết quả kiểm tra" />
    )
  }
  const items =
    section === 'sources' ? sourceItems : section === 'history' ? historyItems : versionItems
  return (
    <div className="space-y-2 text-sm">
      {section === 'sources' && (
        <p className="text-muted-foreground">Các nguồn đã đăng ký trong cùng hệ thống nguồn.</p>
      )}
      {items?.length ? (
        <ul className="divide-y">{items}</ul>
      ) : (
        <EmptyState title="Chưa có dữ liệu trong trang này" />
      )}
      {(offset > 0 || more) && (
        <div className="flex gap-2">
          <Button variant="outline" disabled={!offset} onClick={() => setOffset(offset - size)}>
            Trang trước
          </Button>
          <Button variant="outline" disabled={!more} onClick={() => setOffset(offset + size)}>
            Trang sau
          </Button>
        </div>
      )}
    </div>
  )
}

export function DatasetDetail({
  dataset,
  department,
}: {
  dataset: DatasetItem
  department?: string
}) {
  return (
    <Tabs defaultValue="overview" className="space-y-4">
      <TabsList className="h-auto flex-wrap justify-start">
        <TabsTrigger value="overview">Tổng quan</TabsTrigger>
        <TabsTrigger value="sources">Nguồn dữ liệu</TabsTrigger>
        <TabsTrigger value="policy">Cấu hình nhập liệu</TabsTrigger>
        <TabsTrigger value="quality">Chất lượng</TabsTrigger>
        <TabsTrigger value="history">Lịch sử xử lý</TabsTrigger>
        <TabsTrigger value="version">Phiên bản</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {[
            ['Mã bộ dữ liệu', dataset.dataset_code],
            ['Lĩnh vực', domainLabel(dataset.domain)],
            ['Phòng ban sở hữu', department ?? 'Chưa có tên phòng ban'],
            ['Trạng thái', statusLabel(dataset.status)],
            ['Ngày tạo', formatDateTime(dataset.created_at)],
            ['Cập nhật', formatDateTime(dataset.updated_at)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <DatasetEditor dataset={dataset} />
        <DatasetOwner key={dataset.owner_department_id ?? 'unassigned'} dataset={dataset} />
        <details className="rounded-md border p-2 text-sm">
          <summary>Thông tin lưu trữ</summary>
          <p>
            {dataset.storage_format ?? 'Chưa có định dạng'} ·{' '}
            {dataset.version ?? 'Chưa có phiên bản'}
          </p>
          {dataset.location && <p className="break-all font-mono text-xs">{dataset.location}</p>}
        </details>
      </TabsContent>
      <TabsContent value="policy" className="space-y-3">
        <DatasetEditor dataset={dataset} policy />
        <Link
          href={`/data/profiles?dataset_id=${dataset.dataset_id}#value-mapping-requests`}
          className="text-sm text-primary underline"
        >
          Xem cấu hình ánh xạ
        </Link>
      </TabsContent>
      {['sources', 'quality', 'history', 'version'].map((section) => (
        <TabsContent key={section} value={section}>
          <DatasetRelated dataset={dataset} section={section} />
        </TabsContent>
      ))}
    </Tabs>
  )
}
