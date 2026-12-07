'use client'

import { Fragment, useMemo, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { History, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert } from 'lucide-react'

import { getApiErrorMessage, getErrorMessageForCode } from '@/api/http'
import { API_ListDatasets } from '@/api/shared/datasets'
import {
  API_GetIngestionJob,
  API_GetIngestionStats,
  API_ListIngestionJobs,
} from '@/api/shared/ingestion'
import { filterBarClassName, filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
  Tag,
  formatDateTime,
  formatNumber,
  statusLabel,
  statusTone,
} from '@/components/page/page-parts'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import type { IngestionJobStatusFilter } from '@/types/ingestion'

import { StaffBusinessImportStatus } from './staff-business-import'
import { StaffContextGate } from './staff-context-gate'
import {
  BRONZE_SUCCESS_MESSAGE,
  INGESTION_POLL_INTERVAL_MS,
  extractSafeValidationDetails,
  isIngestionJobActive,
  jobTypeLabel,
} from './staff-helpers'

const PAGE_SIZE = 20

const JOB_STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái tiếp nhận' },
  { value: 'QUEUED', label: 'Đang chờ (QUEUED)' },
  { value: 'RUNNING', label: 'Đang chạy (RUNNING)' },
  { value: 'RETRY_WAIT', label: 'Chờ thử lại (RETRY_WAIT)' },
  { value: 'SUCCESS', label: 'Tiếp nhận thành công' },
  { value: 'FAILED', label: 'Không thành công (FAILED)' },
  { value: 'REJECTED', label: 'Bị từ chối (REJECTED)' },
] as const

function JobDetailSection({
  jobId,
  datasetNameMap,
}: {
  jobId: number
  datasetNameMap: Map<number, string>
}) {
  const jobQuery = useQuery({
    queryKey: ['ingestion-jobs', jobId],
    queryFn: () => API_GetIngestionJob(jobId),
    refetchInterval: (query) =>
      query.state.data && isIngestionJobActive(query.state.data.status)
        ? INGESTION_POLL_INTERVAL_MS
        : false,
  })

  if (jobQuery.isPending) {
    return <LoadingState label="Đang tải chi tiết lần nạp…" />
  }

  if (jobQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(jobQuery.error, 'Không tải được chi tiết lần nạp dữ liệu.')}
        retrying={jobQuery.isFetching}
        onRetry={() => void jobQuery.refetch()}
      />
    )
  }

  const job = jobQuery.data
  const status = job.status.toUpperCase()
  const datasetName = datasetNameMap.get(job.dataset_id)
  const validationDetails = extractSafeValidationDetails(job.validation_report)

  return (
    <div className="space-y-4 text-sm" id={`staff-ingestion-job-${jobId}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">Chi tiết lần nạp</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Bộ dữ liệu: {datasetName ?? `Bộ dữ liệu ${job.dataset_id}`} · Tệp nguồn:{' '}
            <span className="font-medium text-slate-700">{job.source_table ?? '—'}</span>
          </p>
        </div>
        <Tag tone={statusTone(status)}>
          {status === 'SUCCESS' ? 'Tiếp nhận thành công' : statusLabel(status)}
        </Tag>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Bước tiếp nhận tệp</dt>
          <dd className="mt-0.5 font-medium text-slate-900">
            {job.stage ? statusLabel(job.stage) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Số dòng đọc / ghi / loại</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
            {formatNumber(job.rows_read)} / {formatNumber(job.rows_written)} /{' '}
            {formatNumber(job.rows_rejected)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Bắt đầu</dt>
          <dd className="mt-0.5 tabular-nums text-slate-900">{formatDateTime(job.started_at)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Kết thúc</dt>
          <dd className="mt-0.5 tabular-nums text-slate-900">{formatDateTime(job.finished_at)}</dd>
        </div>
      </dl>

      {status === 'SUCCESS' && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-900"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{BRONZE_SUCCESS_MESSAGE}</span>
        </div>
      )}

      {status === 'SUCCESS' && job.import_type && <StaffBusinessImportStatus jobId={jobId} />}

      {job.quality_issue_id && (
        <div className="flex items-center justify-between rounded-md border border-[#ebc5cd] bg-[#fff3f5] px-3 py-2 text-[#7a1020]">
          <span>Lần nạp này gắn với yêu cầu xử lý dữ liệu lỗi.</span>
          <Link
            href={`/staff/quality-issues/${job.quality_issue_id}`}
            className="font-semibold text-[#a9162e] hover:underline"
          >
            Mở yêu cầu xử lý
          </Link>
        </div>
      )}

      {(status === 'FAILED' || status === 'REJECTED' || job.error_message) && (
        <div
          role="alert"
          className="space-y-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-800"
        >
          <div className="flex items-center gap-1.5 font-semibold text-rose-900">
            <CircleAlert className="size-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>Thông tin lỗi</span>
          </div>
          <p>
            {getErrorMessageForCode(job.error_message) ??
              'Lần nạp dữ liệu không thành công. Nếu là lỗi nội dung tệp, vui lòng chỉnh sửa tệp nguồn và tải lên bản mới.'}
          </p>
          {validationDetails.length > 0 && (
            <ul className="list-disc pl-4 text-rose-700">
              {validationDetails.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function IngestionContent({ initialJobId }: { initialJobId?: number }) {
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [datasetIdFilter, setDatasetIdFilter] = useState<string>('')
  const [offset, setOffset] = useState(0)
  const [selectedJobId, setSelectedJobId] = useState<number | null>(initialJobId ?? null)

  const parsedDatasetId = datasetIdFilter ? Number(datasetIdFilter) : undefined

  const statsQuery = useQuery({
    queryKey: ['ingestion-jobs', 'stats'],
    queryFn: API_GetIngestionStats,
  })

  const datasetsQuery = useQuery({
    queryKey: ['datasets', { limit: 100, offset: 0 }],
    queryFn: () => API_ListDatasets({ limit: 100, offset: 0 }),
  })

  const jobsQuery = useQuery({
    queryKey: [
      'ingestion-jobs',
      {
        limit: PAGE_SIZE,
        offset,
        status: statusFilter || undefined,
        dataset_id: parsedDatasetId,
      },
    ],
    queryFn: () =>
      API_ListIngestionJobs({
        limit: PAGE_SIZE,
        offset,
        status: (statusFilter as IngestionJobStatusFilter) || undefined,
        dataset_id: parsedDatasetId,
      }),
    refetchInterval: (query) =>
      query.state.data?.some((job) => isIngestionJobActive(job.status))
        ? INGESTION_POLL_INTERVAL_MS
        : false,
  })

  const datasetNameMap = useMemo(() => {
    const map = new Map<number, string>()
    for (const ds of datasetsQuery.data ?? []) {
      map.set(ds.dataset_id, ds.dataset_name)
    }
    return map
  }, [datasetsQuery.data])

  const jobs = jobsQuery.data ?? []

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<History />}
        breadcrumb={['Không gian nhân viên', 'Theo dõi nạp dữ liệu']}
        title="Theo dõi nạp dữ liệu"
        description="Theo dõi tiến trình nạp và kết quả kiểm tra dữ liệu."
      />

      {/* Thống kê */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Tổng lần nạp"
          value={statsQuery.data ? formatNumber(statsQuery.data.total) : '—'}
        />
        <KpiCard
          label="Đang chờ"
          value={statsQuery.data ? formatNumber(statsQuery.data.queued) : '—'}
          tone="amber"
        />
        <KpiCard
          label="Đang chạy"
          value={statsQuery.data ? formatNumber(statsQuery.data.running) : '—'}
          tone="amber"
        />
        <KpiCard
          label="Chờ thử lại"
          value={statsQuery.data ? formatNumber(statsQuery.data.retry_wait ?? 0) : '—'}
          tone="amber"
        />
        <KpiCard
          label="Tiếp nhận thành công"
          value={statsQuery.data ? formatNumber(statsQuery.data.success) : '—'}
          tone="emerald"
        />
        <KpiCard
          label="Thất bại"
          value={statsQuery.data ? formatNumber(statsQuery.data.failed) : '—'}
          tone="rose"
        />
      </div>

      {/* Bộ lọc */}
      <div className={filterBarClassName}>
        <div className="min-w-0 max-w-full">
          <label htmlFor="filter-job-status" className="sr-only">
            Trạng thái
          </label>
          <select
            id="filter-job-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setOffset(0)
            }}
            className={filterControlClassName}
          >
            {JOB_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 max-w-full">
          <label htmlFor="filter-job-dataset" className="sr-only">
            Bộ dữ liệu
          </label>
          <select
            id="filter-job-dataset"
            value={datasetIdFilter}
            onChange={(e) => {
              setDatasetIdFilter(e.target.value)
              setOffset(0)
            }}
            className={filterControlClassName}
          >
            <option value="">Tất cả bộ dữ liệu</option>
            {(datasetsQuery.data ?? []).map((ds) => (
              <option key={ds.dataset_id} value={String(ds.dataset_id)}>
                {ds.dataset_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bảng danh sách */}
      <Card
        title="Danh sách lần nạp dữ liệu"
        subtitle="Bấm vào một dòng để xem chi tiết và lịch sử các lần thử"
        bodyClassName="p-0"
      >
        {jobsQuery.isPending ? (
          <TableSkeleton columns={8} label="Đang tải danh sách lần nạp dữ liệu…" />
        ) : jobsQuery.isError ? (
          <div className="p-4">
            <ErrorState
              message={getApiErrorMessage(
                jobsQuery.error,
                'Không tải được danh sách lần nạp dữ liệu.'
              )}
              retrying={jobsQuery.isFetching}
              onRetry={() => void jobsQuery.refetch()}
            />
          </div>
        ) : jobs.length === 0 ? (
          <EmptyState
            title="Không có lần nạp dữ liệu phù hợp"
            description="Thử thay đổi bộ lọc hoặc bắt đầu tải tệp mới tại mục Nạp dữ liệu."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    {[
                      'Mã lần nạp',
                      'Ngày tạo',
                      'Tệp / Nguồn',
                      'Bộ dữ liệu',
                      'Loại',
                      'Bước tiếp nhận tệp',
                      'Trạng thái tiếp nhận',
                      'Đọc / Ghi / Loại',
                    ].map((heading) => (
                      <th key={heading} scope="col" className="px-3.5 py-2.5 font-semibold">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((job) => {
                    const isSelected = selectedJobId === job.ingestion_job_id
                    const dsName = datasetNameMap.get(job.dataset_id)
                    return (
                      <Fragment key={job.ingestion_job_id}>
                        <tr className={isSelected ? 'bg-[#fff3f5]/60' : 'hover:bg-slate-50'}>
                          <td className="px-3.5 py-3">
                            <button
                              type="button"
                              aria-expanded={isSelected}
                              aria-label={`${isSelected ? 'Thu gọn' : 'Xem chi tiết'} #${job.ingestion_job_id}`}
                              onClick={() =>
                                setSelectedJobId(isSelected ? null : job.ingestion_job_id)
                              }
                              className="font-semibold text-[#b91830] hover:underline"
                            >
                              {isSelected ? 'Thu gọn' : 'Xem chi tiết'}
                            </button>
                          </td>
                          <td className="px-3.5 py-3 tabular-nums text-slate-600">
                            {formatDateTime(job.created_at)}
                          </td>
                          <td className="max-w-[200px] break-words px-3.5 py-3 font-medium text-slate-900">
                            {job.source_table ?? '—'}
                          </td>
                          <td className="max-w-[180px] break-words px-3.5 py-3 text-slate-700">
                            {dsName ?? `Bộ dữ liệu ${job.dataset_id}`}
                          </td>
                          <td className="px-3.5 py-3 text-slate-600">
                            {jobTypeLabel(job.job_type)}
                          </td>
                          <td className="px-3.5 py-3 text-slate-600">
                            {job.stage ? statusLabel(job.stage) : '—'}
                          </td>
                          <td className="px-3.5 py-3">
                            <Tag tone={statusTone(job.status)}>
                              {job.status === 'SUCCESS'
                                ? 'Tiếp nhận thành công'
                                : statusLabel(job.status)}
                            </Tag>
                          </td>
                          <td className="px-3.5 py-3 tabular-nums text-slate-700">
                            {formatNumber(job.rows_read)} / {formatNumber(job.rows_written)} /{' '}
                            {formatNumber(job.rows_rejected)}
                          </td>
                        </tr>
                        {isSelected && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={8} className="p-4">
                              <JobDetailSection
                                jobId={job.ingestion_job_id}
                                datasetNameMap={datasetNameMap}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
              <span>
                Hiển thị {jobs.length} lần nạp (từ vị trí {offset + 1})
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  disabled={offset === 0 || jobsQuery.isFetching}
                  onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                  icon={<ChevronLeft className="size-3.5" aria-hidden="true" />}
                >
                  Trang trước
                </Button>
                <Button
                  disabled={jobs.length < PAGE_SIZE || jobsQuery.isFetching}
                  onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                  icon={<ChevronRight className="size-3.5" aria-hidden="true" />}
                >
                  Trang sau
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Nếu initialJobId không nằm ở trang hiện tại nhưng được chọn từ URL */}
      {selectedJobId !== null && !jobs.some((j) => j.ingestion_job_id === selectedJobId) && (
        <Card title={`Chi tiết lần nạp #${selectedJobId}`}>
          <JobDetailSection jobId={selectedJobId} datasetNameMap={datasetNameMap} />
        </Card>
      )}
    </div>
  )
}

export function StaffIngestionView({ initialJobId }: { initialJobId?: number }) {
  return (
    <StaffContextGate>{() => <IngestionContent initialJobId={initialJobId} />}</StaffContextGate>
  )
}
