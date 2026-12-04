'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'

import { API_RunCleaning } from '@/api/admindata/cleaning'
import { API_RetryIngestionJob } from '@/api/admindata/ingestion'
import { getApiErrorMessage, getErrorMessageForCode } from '@/api/http'
import { API_GetIngestionJob, API_ListIngestionAttempts } from '@/api/shared/ingestion'
import {
  Button,
  EmptyState,
  ErrorState,
  Tag,
  formatDateTime,
  formatNumber,
  statusLabel,
  statusTone,
} from '@/components/page/page-parts'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { IngestionJob } from '@/types/ingestion'

import {
  extractSafeValidationDetails,
  isJobActive,
  isJobRetryEligible,
  jobTypeLabel,
} from '../data-helpers'

export interface JobDetailDrawerProps {
  jobId: number | null
  datasetNameMap: Map<number, string>
  onClose: () => void
  onSelectJob: (nextJobId: number) => void
}

type StepState = 'done' | 'failed' | 'active' | 'pending'

function StepIcon({ state }: { state: StepState }) {
  if (state === 'done') {
    return <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
  }
  if (state === 'failed') {
    return <XCircle className="size-4 shrink-0 text-destructive" aria-hidden="true" />
  }
  if (state === 'active') {
    return <Clock className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
  }
  return <div className="size-4 shrink-0 rounded-full border-2 border-border bg-background" aria-hidden="true" />
}

function mapStageToStepState(status?: string | null): StepState {
  if (!status) return 'pending'
  const s = status.toUpperCase()
  if (['SUCCESS', 'SUCCEEDED', 'SYNCED', 'COMPLETED'].includes(s)) return 'done'
  if (['FAILED', 'REJECTED', 'QUARANTINED', 'BLOCKED', 'CANCELED'].includes(s)) return 'failed'
  if (['QUEUED', 'RUNNING', 'RETRY_WAIT', 'PROCESSING'].includes(s)) return 'active'
  return 'pending'
}

export function JobDetailDrawer({
  jobId,
  datasetNameMap,
  onClose,
  onSelectJob,
}: JobDetailDrawerProps) {
  const queryClient = useQueryClient()
  const [profileId, setProfileId] = useState('')
  const [confirmRetryOpen, setConfirmRetryOpen] = useState(false)

  useEffect(() => {
    if (jobId == null) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [jobId, onClose])

  const jobQuery = useQuery({
    queryKey: ['ingestion-jobs', jobId],
    queryFn: () => API_GetIngestionJob(jobId as number),
    enabled: jobId != null,
    refetchInterval: (query) =>
      query.state.data && isJobActive(query.state.data.status) ? 5000 : false,
  })

  const attemptsQuery = useQuery({
    queryKey: ['ingestion-jobs', jobId, 'attempts'],
    queryFn: () => API_ListIngestionAttempts(jobId as number),
    enabled: jobId != null,
    retry: false,
    refetchInterval: () =>
      jobQuery.data && isJobActive(jobQuery.data.status) ? 5000 : false,
  })

  const retryMutation = useMutation({
    mutationFn: () => API_RetryIngestionJob(jobId as number),
    onSuccess: async (newJob) => {
      setConfirmRetryOpen(false)
      toast.success(`Đã tạo lần chạy lại #${newJob.ingestion_job_id}.`)
      await queryClient.invalidateQueries({ queryKey: ['ingestion-jobs'] })
      onSelectJob(newJob.ingestion_job_id)
    },
    onError: () => {
      setConfirmRetryOpen(false)
    },
  })

  const cleaningKey = ['ingestion-cleaning', jobId]
  const cleaning = useMutation({
    mutationKey: cleaningKey,
    mutationFn: (profile: string) => API_RunCleaning(jobId as number, profile),
    onSuccess: async () => {
      toast.success('Đã gửi yêu cầu làm sạch dữ liệu.')
      await queryClient.invalidateQueries({ queryKey: ['cleaning-runs'] })
    },
  })
  const isCleaning = useIsMutating({ mutationKey: cleaningKey }) > 0

  if (jobId == null) return null

  const job: IngestionJob | undefined = jobQuery.data
  const status = job?.status.toUpperCase() ?? ''
  const retryEligible = job ? isJobRetryEligible(job) : false
  const datasetLabel = job ? datasetNameMap.get(job.dataset_id) : undefined
  const validationDetails = job ? extractSafeValidationDetails(job.validation_report) : []
  const bronzeStep = mapStageToStepState(job?.status)

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết lần nạp #${jobId}`}
        className="relative z-10 flex h-full w-full max-w-[680px] flex-col border-l border-border bg-background shadow-xl transition-transform duration-200"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-foreground">
                Lần nạp #{jobId}
              </h2>
              {job && <Tag tone={statusTone(status)}>{statusLabel(status)}</Tag>}
            </div>
            {job && (
              <p className="mt-1 truncate text-xs text-muted-foreground" title={job.source_table ?? ''}>
                {datasetLabel ?? `Bộ dữ liệu #${job.dataset_id}`} · {job.source_table ?? '—'}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {retryEligible && (
              <Button
                variant="outline"
                onClick={() => setConfirmRetryOpen(true)}
                disabled={retryMutation.isPending}
              >
                <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
                Thử lại
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {jobQuery.isPending ? (
            <div className="space-y-4" role="status">
              <span className="sr-only">Đang tải chi tiết lần nạp…</span>
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : jobQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(jobQuery.error, 'Không tải được thông tin lần nạp dữ liệu.')}
              retrying={jobQuery.isFetching}
              onRetry={() => void jobQuery.refetch()}
            />
          ) : job ? (
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="overview">Tổng quan</TabsTrigger>
                <TabsTrigger value="pipeline">Tiến trình xử lý</TabsTrigger>
                <TabsTrigger value="errors">Lỗi và xử lý</TabsTrigger>
                <TabsTrigger value="history">Lịch sử</TabsTrigger>
              </TabsList>

              {/* Tab 1: Tổng quan */}
              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-border bg-card p-3">
                    <p className="text-xs text-muted-foreground">Đã đọc</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                      {formatNumber(job.rows_read)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-card p-3">
                    <p className="text-xs text-muted-foreground">Đã ghi (Bronze)</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatNumber(job.rows_written)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-card p-3">
                    <p className="text-xs text-muted-foreground">Bị loại</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-destructive">
                      {formatNumber(job.rows_rejected)}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-4 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Loại nạp</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{jobTypeLabel(job.job_type)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Giai đoạn</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {job.stage ? statusLabel(job.stage) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Tạo lúc</dt>
                    <dd className="mt-0.5 tabular-nums text-foreground">{formatDateTime(job.created_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Hoàn thành</dt>
                    <dd className="mt-0.5 tabular-nums text-foreground">{formatDateTime(job.finished_at)}</dd>
                  </div>
                </dl>

                <details className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                  <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                    Thông tin kỹ thuật
                  </summary>
                  <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">Job ID</dt>
                      <dd className="font-mono text-foreground">{job.ingestion_job_id}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Dataset ID</dt>
                      <dd className="font-mono text-foreground">{job.dataset_id}</dd>
                    </div>
                    {job.import_type && (
                      <div>
                        <dt className="text-muted-foreground">Import Type</dt>
                        <dd className="font-mono text-foreground">{job.import_type}</dd>
                      </div>
                    )}
                    {job.error_message && (
                      <div className="sm:col-span-2">
                        <dt className="text-muted-foreground">Mã lỗi gốc</dt>
                        <dd className="font-mono text-destructive">{job.error_message}</dd>
                      </div>
                    )}
                  </dl>
                </details>
              </TabsContent>

              {/* Tab 2: Tiến trình xử lý */}
              <TabsContent value="pipeline" className="space-y-4">
                <div className="rounded-lg border border-border bg-card p-4">
                  <h3 className="text-sm font-semibold text-foreground">Tiến trình xử lý dữ liệu</h3>
                  <ol className="mt-4 space-y-4">
                    <li className="flex items-start gap-3">
                      <StepIcon state={bronzeStep} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">1. Tiếp nhận tệp (Bronze)</p>
                        <p className="text-xs text-muted-foreground">
                          Trạng thái: {statusLabel(status)} · Đọc {formatNumber(job.rows_read)} dòng, ghi{' '}
                          {formatNumber(job.rows_written)} dòng.
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <StepIcon state={bronzeStep === 'done' ? 'pending' : 'pending'} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">2. Làm sạch & Kiểm tra (Silver)</p>
                        <p className="text-xs text-muted-foreground">
                          Theo dõi chi tiết tại{' '}
                          <Link href="/data/cleaning" className="text-primary hover:underline">
                            Làm sạch & Kiểm tra
                          </Link>
                          .
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <StepIcon state="pending" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">3. Tổng hợp & Đồng bộ nghiệp vụ (Gold)</p>
                        <p className="text-xs text-muted-foreground">
                          Chỉ hoàn tất khi cả dữ liệu tổng hợp và đồng bộ hệ thống thành công.
                        </p>
                      </div>
                    </li>
                  </ol>
                </div>

                {status === 'SUCCESS' && (
                  <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                    <p className="text-sm font-semibold text-foreground">Chạy làm sạch thủ công</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label="Mã cấu hình làm sạch"
                        value={profileId}
                        onChange={(e) => setProfileId(e.target.value)}
                        placeholder="Nhập mã quy tắc làm sạch (vd: admissions-cleaning)"
                        className="h-9 min-w-[220px] flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
                      />
                      <Button
                        variant="primary"
                        disabled={!profileId.trim() || isCleaning}
                        onClick={() => cleaning.mutate(profileId.trim())}
                      >
                        {isCleaning ? 'Đang chạy…' : 'Làm sạch dữ liệu'}
                      </Button>
                    </div>
                    {cleaning.isSuccess && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400">
                        {formatNumber(cleaning.data.records_passed)} dòng đạt ·{' '}
                        {formatNumber(cleaning.data.records_quarantined)} dòng cần kiểm tra ·{' '}
                        {cleaning.data.publication?.snapshot_id
                          ? 'Đã lưu kết quả'
                          : 'Chưa lưu kết quả'}
                      </p>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Tab 3: Lỗi và xử lý */}
              <TabsContent value="errors" className="space-y-4">
                {status !== 'FAILED' && status !== 'REJECTED' && !job.error_message && validationDetails.length === 0 ? (
                  <EmptyState
                    title="Không ghi nhận lỗi"
                    description="Lần nạp này không có lỗi nào cần xử lý."
                  />
                ) : (
                  <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                      <span>Thông tin lỗi</span>
                    </div>
                    <p>
                      {getErrorMessageForCode(job.error_message) ??
                        'Lần nạp dữ liệu không thành công. Vui lòng kiểm tra lại tệp nguồn và tải lên bản mới.'}
                    </p>
                    {validationDetails.length > 0 && (
                      <ul className="list-disc space-y-1 pl-5 text-xs">
                        {validationDetails.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                    {retryEligible && (
                      <div className="pt-2">
                        <Button
                          variant="primary"
                          onClick={() => setConfirmRetryOpen(true)}
                          disabled={retryMutation.isPending}
                        >
                          <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
                          Thử lại lần nạp này
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Tab 4: Lịch sử */}
              <TabsContent value="history">
                {attemptsQuery.isPending ? (
                  <Skeleton className="h-32 w-full" />
                ) : attemptsQuery.isError ? (
                  <ErrorState
                    message={getApiErrorMessage(attemptsQuery.error, 'Không tải được lịch sử các lần thử.')}
                    retrying={attemptsQuery.isFetching}
                    onRetry={() => void attemptsQuery.refetch()}
                  />
                ) : (attemptsQuery.data ?? []).length === 0 ? (
                  <EmptyState title="Chưa có lịch sử thử lại" />
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Lần thử</th>
                          <th className="px-3 py-2 font-semibold">Trạng thái</th>
                          <th className="px-3 py-2 font-semibold">Giai đoạn</th>
                          <th className="px-3 py-2 font-semibold">Tạo lúc</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {(attemptsQuery.data ?? []).map((attempt, idx) => (
                          <tr key={attempt.ingestion_job_id ?? idx}>
                            <td className="px-3 py-2.5 tabular-nums font-medium">#{idx + 1}</td>
                            <td className="px-3 py-2.5">
                              <Tag tone={statusTone(attempt.status)}>{statusLabel(attempt.status)}</Tag>
                            </td>
                            <td className="px-3 py-2.5 text-muted-foreground">
                              {attempt.stage ? statusLabel(attempt.stage) : '—'}
                            </td>
                            <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                              {formatDateTime(attempt.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          ) : null}
        </div>
      </aside>

      <Dialog open={confirmRetryOpen} onOpenChange={setConfirmRetryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận chạy lại lần nạp</DialogTitle>
            <DialogDescription>
              Hệ thống sẽ tạo một lượt nạp mới từ cấu hình của lần nạp #{jobId}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRetryOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={retryMutation.isPending}
              onClick={() => retryMutation.mutate()}
            >
              {retryMutation.isPending ? 'Đang chạy lại…' : 'Chạy lại'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
