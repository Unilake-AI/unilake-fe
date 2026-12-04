'use client'

import Link from 'next/link'
import { RotateCcw } from 'lucide-react'

import { EmptyState, Tag, formatDateTime, statusLabel, statusTone } from '@/components/page/page-parts'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import type { IngestionJob } from '@/types/ingestion'

import { jobTypeLabel } from '../data-helpers'

export interface ImportTableProps {
  jobs: IngestionJob[]
  loading?: boolean
  retryingJobId?: number | null
  onRetry?: (jobId: number) => void
}

function isFailedStatus(status: string) {
  const normalized = status.toUpperCase()
  return normalized === 'FAILED' || normalized === 'REJECTED'
}

export function ImportTable({
  jobs,
  loading = false,
  retryingJobId = null,
  onRetry,
}: ImportTableProps) {
  if (loading) {
    return <TableSkeleton columns={5} label="Đang tải danh sách lượt nạp gần đây…" />
  }

  if (jobs.length === 0) {
    return <EmptyState title="Chưa có lượt nạp dữ liệu nào" />
  }

  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Lượt nạp gần đây">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">
              Job
            </th>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              Tệp / nghiệp vụ
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">
              Trạng thái
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">
              Thời gian
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">
              Hành động
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {jobs.map((job) => {
            const failed = isFailedStatus(job.status)
            const fileName = job.source_table ?? '—'
            const workflowName = job.import_type ? `${jobTypeLabel(job.job_type)} · ${job.import_type}` : jobTypeLabel(job.job_type)
            const isRetrying = retryingJobId === job.ingestion_job_id

            return (
              <tr key={job.ingestion_job_id} className="hover:bg-muted/40">
                <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums text-foreground">
                  <Link
                    href={`/data/ingestion?jobId=${job.ingestion_job_id}`}
                    className="text-primary hover:underline"
                  >
                    #{job.ingestion_job_id}
                  </Link>
                </td>
                <td className="max-w-[260px] px-4 py-3">
                  <div className="truncate font-medium text-foreground" title={fileName}>
                    {fileName}
                  </div>
                  <div className="truncate text-xs text-muted-foreground" title={workflowName}>
                    {workflowName}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <Tag tone={statusTone(job.status)}>{statusLabel(job.status)}</Tag>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-muted-foreground">
                  {formatDateTime(job.created_at)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {failed ? (
                    <div className="inline-flex items-center gap-3">
                      <Link
                        href={`/data/ingestion?jobId=${job.ingestion_job_id}`}
                        className="text-xs font-medium text-destructive hover:underline"
                      >
                        Xem lỗi
                      </Link>
                      {onRetry && (
                        <button
                          type="button"
                          disabled={isRetrying}
                          onClick={() => onRetry(job.ingestion_job_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          <RotateCcw className={`size-3 ${isRetrying ? 'animate-spin' : ''}`} aria-hidden="true" />
                          {isRetrying ? 'Đang thử…' : 'Thử lại'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <Link
                      href={`/data/ingestion?jobId=${job.ingestion_job_id}`}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                    >
                      Chi tiết
                    </Link>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
