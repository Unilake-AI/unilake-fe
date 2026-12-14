'use client'

import { useQuery } from '@tanstack/react-query'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerCatalogSummary } from '@/api/manager/catalog'
import type { ExplorerDataset, ManagerDatasetSummary } from '@/api/manager/catalog'
import {
  ErrorState,
  LoadingState,
  Tag,
  formatDateTime,
  formatNumber,
  statusTone,
} from '@/components/page/page-parts'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

import { label } from './report-parts'

const layerNames = {
  Bronze: 'Tiếp nhận tệp',
  Silver: 'Kiểm tra và làm sạch',
  Gold: 'Tổng hợp dữ liệu',
}
const layers = ['bronze', 'silver', 'gold'] as const

export function DatasetSummaryDialog({
  dataset,
  userId,
  onClose,
  restoreFocus,
}: {
  dataset: ExplorerDataset
  userId: number
  onClose: () => void
  restoreFocus: () => void
}) {
  const summary = useQuery({
    queryKey: ['manager', 'catalog', 'summary', userId, dataset.dataset_id],
    queryFn: ({ signal }) => API_ManagerCatalogSummary(dataset.dataset_id, signal),
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-3xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          restoreFocus()
        }}
      >
        <DialogHeader className="pr-7">
          <DialogTitle>Chi tiết bộ dữ liệu</DialogTitle>
          <DialogDescription>
            {summary.data?.dataset_name ?? dataset.dataset_name}
          </DialogDescription>
        </DialogHeader>

        {summary.isPending ? (
          <LoadingState label="Đang tải chi tiết bộ dữ liệu…" />
        ) : summary.isError ? (
          <ErrorState
            message={getApiErrorMessage(summary.error, 'Không thể tải chi tiết bộ dữ liệu.')}
            onRetry={() => void summary.refetch()}
            retrying={summary.isFetching}
          />
        ) : (
          <SummaryContent summary={summary.data} dataset={dataset} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function SummaryContent({
  summary,
  dataset,
}: {
  summary: ManagerDatasetSummary
  dataset: ExplorerDataset
}) {
  const { latest_upload: upload, quality_summary: quality } = summary
  const counts = [
    ['Dòng đã đọc', quality.records_total],
    ['Dòng hợp lệ', quality.records_valid],
    ['Dòng bị cách ly', quality.records_quarantined],
    ['Phiếu lỗi đang mở', quality.open_issues_count],
  ] as const

  return (
    <div className="space-y-5 text-sm">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone="indigo">{label(dataset.domain)}</Tag>
          <Tag tone={statusTone(summary.status)}>{label(summary.status)}</Tag>
        </div>
        {summary.description && <p className="text-slate-600">{summary.description}</p>}
      </div>

      <section className="space-y-3 border-t border-slate-200 pt-4">
        <h3 className="font-semibold">Lần tải lên gần nhất</h3>
        {upload ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <dt className="text-xs text-slate-500">Tên file</dt>
                <dd className="break-words font-medium">{upload.file_name ?? '—'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-slate-500">Người tải lên</dt>
                <dd className="break-words font-medium">{upload.uploaded_by ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Thời điểm tải lên</dt>
                <dd className="font-medium">
                  {upload.uploaded_at ? (
                    <time dateTime={upload.uploaded_at}>{formatDateTime(upload.uploaded_at)}</time>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </dl>
            <ol aria-label="Tiến độ xử lý" className="grid gap-2 sm:grid-cols-3">
              {layers.map((layer) => {
                const status = upload.pipeline_progress[layer]
                return (
                  <li
                    key={layer}
                    className="flex flex-wrap items-center justify-between gap-1 rounded-md bg-slate-50 p-2"
                  >
                    <span className="text-xs font-medium">{label(layer.toUpperCase())}</span>
                    <Tag tone={statusTone(status)}>{label(status)}</Tag>
                  </li>
                )
              })}
            </ol>
            {upload.stuck_reason && (
              <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                {upload.stuck_reason.replace(
                  /^(Bronze|Silver|Gold)\b/,
                  (layer) => layerNames[layer as keyof typeof layerNames]
                )}
              </p>
            )}
          </>
        ) : (
          <p className="text-slate-500">Chưa có file được tải lên.</p>
        )}
      </section>

      <section className="space-y-2 border-t border-slate-200 pt-4">
        <h3 className="font-semibold">Chất lượng dữ liệu</h3>
        <p className="text-xs text-slate-500">
          Số dòng tính theo lần tải gần nhất. Số phiếu lỗi tính trên toàn bộ bộ dữ liệu.
        </p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {counts.map(([name, value]) => (
            <div key={name} className="rounded-md bg-slate-50 p-2.5">
              <dt className="text-xs text-slate-600">{name}</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {value === null ? 'Chưa xác định' : formatNumber(value)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="space-y-2 border-t border-slate-200 pt-4">
        <h3 className="font-semibold">Báo cáo và KPI liên quan</h3>
        {summary.linked_reports.length > 0 ? (
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {summary.linked_reports.map((report) => (
              <li
                key={`${report.entity}:${report.metric}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <span className="break-words">{report.label}</span>
                <Tag tone="slate">{label(report.entity)}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">Chưa có số liệu báo cáo hiện hành.</p>
        )}
      </section>

      <section className="space-y-2 border-t border-slate-200 pt-4">
        <h3 className="font-semibold">Trường nghiệp vụ</h3>
        {summary.business_fields.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {summary.business_fields.map((field) => (
              <li key={field} className="max-w-full break-words rounded-md bg-slate-50 px-2 py-1">
                {field}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">Chưa có danh sách trường nghiệp vụ.</p>
        )}
      </section>
    </div>
  )
}
