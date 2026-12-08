'use client'

import Link from 'next/link'

import { Button, Tag, formatNumber } from '@/components/page/page-parts'

import { formatIssueMessage } from './staff-business-import'
import { formatBytes } from './staff-helpers'

export const fileStates = {
  PROCESSING: { label: 'Đang xử lý', tone: 'sky' },
  AWAITING_REVIEW: { label: 'Chờ kiểm tra', tone: 'amber' },
  RECEIVED: { label: 'Đã tiếp nhận tệp', tone: 'sky' },
  COMPLETED: { label: 'Đã cập nhật vào hệ thống', tone: 'emerald' },
  FAILED: { label: 'Thất bại', tone: 'rose' },
  NEEDS_FIX: { label: 'Có dữ liệu cần sửa', tone: 'amber' },
  NO_DATA: { label: 'Không có dữ liệu để cập nhật', tone: 'slate' },
} as const

export type FileStatus = keyof typeof fileStates
export type FileIdentity = {
  job_id: number
  uploader?: string | null
  uploaded_at?: string | null
  rows?: number | null
}

export type StaffFileDetail = FileIdentity & {
  filename: string
  sha256?: string | null
  bronze_version?: string | null
  mapping_revision?: number | null
  quality_policy_version?: string | null
  import_type?: string | null
  batch_id?: string | null
  dataset: string
  source_type: string | null
  size_bytes: number | null
  sheets: string[]
  sheet_count: number | null
  status: string
  processing_status: FileStatus | null
  review_status: string | null
  summary_status: string | null
  update_status: string | null
  valid_rows: number | null
  merged_rows: number | null
  rows_to_fix: number | null
  synced_records?: number | null
  processing_error: string | null
  can_download: boolean
}

export function fileIdentity(file: StaffFileDetail, selection: FileIdentity | null) {
  if (selection?.job_id !== file.job_id) return file
  return {
    ...file,
    uploader: file.uploader ?? selection.uploader,
    uploaded_at: file.uploaded_at ?? selection.uploaded_at,
    rows: file.rows ?? selection.rows,
  }
}

export function fileStatus(value: unknown) {
  return typeof value === 'string' && Object.hasOwn(fileStates, value)
    ? fileStates[value as FileStatus]
    : null
}

const received = {
  SUCCESS: 'Tiếp nhận thành công',
  FAILED: 'Thất bại',
  REJECTED: 'Tệp không được tiếp nhận',
  QUEUED: 'Đang chờ',
  RETRY_WAIT: 'Chờ thử lại',
  RUNNING: 'Đang tiếp nhận',
} as const

const checks = {
  PUBLISHED: 'Kiểm tra thành công',
  PUBLISHED_WITH_QUARANTINE: 'Kiểm tra xong, có dữ liệu cần sửa',
  QUARANTINED: 'Có dữ liệu cần sửa',
  FAILED: 'Thất bại',
  BLOCKED: 'Chưa thể hoàn tất',
  NOT_STARTED: 'Chưa bắt đầu',
  SKIPPED: 'Không có dữ liệu để cập nhật',
  EMPTY: 'Không có dữ liệu để cập nhật',
  RUNNING: 'Đang kiểm tra',
} as const

const summary = {
  SUCCEEDED: 'Tổng hợp thành công',
  FAILED: 'Thất bại',
  SUPERSEDED: 'Đã được thay thế',
  QUEUED: 'Đang chờ',
  RUNNING: 'Đang tổng hợp',
  RETRY_WAIT: 'Chờ thử lại',
} as const

const update = {
  SYNCED: 'Cập nhật thành công',
  BLOCKED: 'Chưa thể cập nhật',
  FAILED: 'Thất bại',
  SUPERSEDED: 'Đã được thay thế',
  QUEUED: 'Đang chờ',
  RUNNING: 'Đang cập nhật',
  RETRY_WAIT: 'Chờ thử lại',
} as const

function progressLabel(labels: Record<string, string>, status: string | null) {
  return status && Object.hasOwn(labels, status) ? labels[status] : 'Chưa có kết quả'
}

export function displayUploadedAt(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(/Z$|[+-]\d\d:?\d\d$/i.test(value) ? value : `${value}Z`)
  if (Number.isNaN(date.getTime())) return '—'
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const part = (name: Intl.DateTimeFormatPartTypes) =>
    parts.find(({ type }) => type === name)?.value
  return `${part('hour')}:${part('minute')} ${part('day')}-${part('month')}`
}

export function StaffFileDetails({
  file,
  onDownload,
  downloadError,
  showProcessingLink = true,
  dataAdmin = false,
}: {
  file: StaffFileDetail
  onDownload: () => void
  downloadError: boolean
  showProcessingLink?: boolean
  dataAdmin?: boolean
}) {
  const outcome = fileStatus(file.processing_status)
  const extension = file.filename.split('.').at(-1)?.toLowerCase()
  const format =
    extension === 'xlsx' || extension === 'xlsm'
      ? 'Excel'
      : extension === 'csv'
        ? 'CSV'
        : file.source_type === 'EXCEL'
          ? 'Excel'
          : '—'
  const facts = [
    ['Định dạng', format],
    ['Dung lượng', file.size_bytes == null ? '—' : formatBytes(file.size_bytes)],
    ['Bộ dữ liệu', file.dataset],
    ['Người nạp', file.uploader ?? '—'],
    ['Ngày giờ nạp', displayUploadedAt(file.uploaded_at)],
    ['Mã lần nạp', formatNumber(file.job_id)],
    ['Số dòng dữ liệu nguồn', formatNumber(file.rows)],
    ['Số trang tính xử lý', format === 'CSV' ? 'Không áp dụng' : formatNumber(file.sheet_count)],
    [
      'Tên trang tính',
      file.sheets.length ? file.sheets.join(', ') : format === 'CSV' ? 'Không áp dụng' : '—',
    ],
  ]
  const steps = [
    ['Tiếp nhận tệp', progressLabel(received, file.status)],
    ['Kiểm tra và chuẩn hóa', progressLabel(checks, file.review_status)],
    ['Tổng hợp dữ liệu', progressLabel(summary, file.summary_status)],
    ['Cập nhật vào hệ thống', progressLabel(update, file.update_status)],
  ]
  const counts = [
    ['Số dòng hợp lệ', file.valid_rows],
    ['Số dòng trùng được gộp', file.merged_rows],
    ['Số dòng cần sửa', file.rows_to_fix],
    ['Bản ghi đã cập nhật vào hệ thống', file.synced_records],
  ] as const
  const error = file.processing_error
    ? formatIssueMessage(file.processing_error)
    : file.processing_status === 'FAILED'
      ? 'Lần nạp không hoàn tất. Mở chi tiết xử lý để xem thêm.'
      : null
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-muted/30 p-4">
        <p className="min-w-0 break-words font-semibold">{file.filename}</p>
        {outcome && <Tag tone={outcome.tone}>{outcome.label}</Tag>}
      </div>
      <dl className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="break-words text-sm">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-label="Tiến trình xử lý" className="space-y-3 rounded-lg border p-4 text-sm">
        <h3 className="font-semibold">Tiến trình xử lý</h3>
        <ol className="space-y-2">
          {steps.map(([label, value]) => (
            <li key={label} className="flex flex-wrap justify-between gap-x-4">
              <span>{label}</span>
              <span className="font-medium">{value}</span>
            </li>
          ))}
        </ol>
        <p className="border-t pt-3">
          <strong>Kết quả cuối cùng</strong> · {outcome?.label ?? 'Chưa có kết quả'}
        </p>
        {counts.some(([, value]) => value != null) && (
          <dl className="grid gap-2 border-t pt-3 sm:grid-cols-3">
            {counts.map(
              ([label, value]) =>
                value != null && (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{formatNumber(value)}</dd>
                  </div>
                )
            )}
          </dl>
        )}
        {error && <p className="text-destructive">{error}</p>}
      </section>
      {dataAdmin && (
        <details className="space-y-2 rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">Thông tin kỹ thuật</summary>
          <dl className="grid gap-3 pt-2 sm:grid-cols-2">
            {[
              ['Checksum', file.sha256],
              ['Bronze Version', file.bronze_version],
              ['Mapping Revision', file.mapping_revision],
              ['Quality Policy Version', file.quality_policy_version],
              ['ImportContract', file.import_type],
              ['Batch ID', file.batch_id],
              ['Job ID', file.job_id],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="break-all font-mono">{value ?? 'Chưa ghi nhận'}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {downloadError && (
        <p role="alert" className="text-sm text-destructive">
          Không thể tải tệp gốc.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t pt-4">
        {file.can_download && (
          <Button variant="outline" onClick={onDownload}>
            Tải tệp gốc
          </Button>
        )}
        {showProcessingLink && (
          <Link
            className="font-medium text-primary hover:underline"
            href={`${dataAdmin ? '/data/ingestion' : '/staff/ingestion'}?jobId=${file.job_id}`}
          >
            Xem chi tiết xử lý
          </Link>
        )}
        {!dataAdmin && (
          <Link
            className="font-medium text-primary hover:underline"
            href={`/staff/files/${file.job_id}`}
          >
            Mở trang chi tiết tệp
          </Link>
        )}
      </div>
    </div>
  )
}
