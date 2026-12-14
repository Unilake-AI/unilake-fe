'use client'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, LayoutDashboard } from 'lucide-react'

import { API_ListIngestionWorkers, API_RetryIngestionJob } from '@/api/admindata/ingestion'
import { getApiErrorMessage } from '@/api/http'
import {
  API_GetIngestionMetrics,
  API_GetIngestionStats,
  API_ListIngestionJobs,
} from '@/api/shared/ingestion'
import { API_GetQualityIssueStats } from '@/api/shared/quality-issues'
import { chartValue } from '@/components/charts/chart-format'
import { KpiItem, KpiStrip } from '@/components/page/kpi-strip'
import { Card, ErrorState, PageHeader, formatNumber } from '@/components/page/page-parts'
import { Skeleton } from '@/components/ui/skeleton'

import { AlertBanner } from './components/alert-banner'
import { ImportTable } from './components/import-table'
import { StatusBar } from './components/status-bar'
import { formatSeconds } from './data-helpers'
import { GovernanceOverview } from './governance-overview'
import { IngestionStatusCard } from './ingestion-status-card'

function formatPercent(part: number, total: number) {
  if (total <= 0) return '0%'
  return chartValue((part / total) * 100, '%')
}

export function DataDashboardView() {
  const queryClient = useQueryClient()

  const statsQuery = useQuery({
    queryKey: ['ingestion-jobs', 'stats'],
    queryFn: API_GetIngestionStats,
  })
  const metricsQuery = useQuery({
    queryKey: ['ingestion-jobs', 'metrics'],
    queryFn: API_GetIngestionMetrics,
  })
  const jobsQuery = useQuery({
    queryKey: ['ingestion-jobs', 'dashboard-recent'],
    queryFn: () => API_ListIngestionJobs({ limit: 5, offset: 0 }),
  })
  const workersQuery = useQuery({
    queryKey: ['ingestion-workers'],
    queryFn: API_ListIngestionWorkers,
  })
  const issueStatsQuery = useQuery({
    queryKey: ['quality-issues', 'stats', 'admin-dashboard'],
    queryFn: () => API_GetQualityIssueStats(),
  })

  const retryMutation = useMutation({
    mutationFn: (jobId: number) => API_RetryIngestionJob(jobId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ingestion-jobs'] })
    },
  })

  const stats = statsQuery.data
  const total = stats?.total ?? 0
  const successCount = stats?.success ?? 0
  const failedCount = stats?.failed ?? 0
  const queuedCount = stats?.queued ?? 0
  const runningCount = stats?.running ?? 0
  const retryWaitCount = stats?.retry_wait ?? 0
  const activeCount = queuedCount + runningCount

  const jobs = jobsQuery.data ?? []
  const latestFailedJob = jobs.find((job) => {
    const s = job.status.toUpperCase()
    return s === 'FAILED' || s === 'REJECTED'
  })

  const workers = workersQuery.data ?? []
  const healthyWorkers = workers.filter((w) => w.status.toUpperCase() === 'HEALTHY')
  const offlineWorkers = workers.filter((w) => w.status.toUpperCase() !== 'HEALTHY')
  const busyWorkers = healthyWorkers.filter((w) => w.current_job_id != null)
  const openIssuesCount = issueStatsQuery.data?.assigned ?? 0

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<LayoutDashboard />}
        breadcrumb={['Quản trị dữ liệu', 'Tổng quan']}
        title="Trung tâm quản trị dữ liệu"
        description="Theo dõi lượt nạp dữ liệu, tiến độ làm sạch và tình trạng vận hành."
        actions={
          <Link
            href="/data/ingestion"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Lịch sử tiếp nhận
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      {!statsQuery.isPending && !statsQuery.isError && (
        <AlertBanner
          failedCount={failedCount}
          failureRatePercent={metricsQuery.data?.failure_rate_percent}
          latestFailedJobId={latestFailedJob?.ingestion_job_id}
          latestFailedLabel={latestFailedJob?.source_table}
        />
      )}

      <section aria-label="Tổng quan nạp dữ liệu">
        {statsQuery.isPending && (
          <span role="status" className="sr-only">
            Đang tải thống kê lượt nạp…
          </span>
        )}
        {statsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(statsQuery.error, 'Không tải được thống kê nạp dữ liệu.')}
            retrying={statsQuery.isFetching}
            onRetry={() => void statsQuery.refetch()}
          />
        ) : (
          <KpiStrip>
            <KpiItem
              label="Tổng lượt nạp"
              value={formatNumber(total)}
              loading={statsQuery.isPending}
            />
            <KpiItem
              label="Thành công"
              value={formatNumber(successCount)}
              subtitle={`Tỷ lệ ${formatPercent(successCount, total)}`}
              tone="success"
              loading={statsQuery.isPending}
            />
            <KpiItem
              label="Thất bại"
              value={formatNumber(failedCount)}
              subtitle={`Tỷ lệ ${formatPercent(failedCount, total)}`}
              tone={failedCount > 0 ? 'danger' : 'default'}
              loading={statsQuery.isPending}
            />
            <KpiItem
              label="Đang chờ / chạy"
              value={formatNumber(activeCount)}
              subtitle={`Thử lại: ${formatNumber(retryWaitCount)}`}
              tone={activeCount > 0 ? 'warning' : 'default'}
              loading={statsQuery.isPending}
            />
          </KpiStrip>
        )}
      </section>

      <GovernanceOverview />

      {/* Thanh phân bố trạng thái */}
      <IngestionStatusCard />

      <Card
        title="Phân bố trạng thái nạp dữ liệu"
        right={
          <Link
            href="/data/auto-pipeline"
            className="text-xs font-medium text-primary hover:underline"
          >
            Xem luồng xử lý
          </Link>
        }
      >
        {statsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(statsQuery.error, 'Không tải được phân bố trạng thái.')}
            retrying={statsQuery.isFetching}
            onRetry={() => void statsQuery.refetch()}
          />
        ) : (
          <StatusBar
            loading={statsQuery.isPending}
            total={total}
            segments={[
              {
                key: 'success',
                label: 'Thành công',
                count: successCount,
                barClass: 'bg-emerald-500 dark:bg-emerald-400',
                dotClass: 'bg-emerald-500 dark:bg-emerald-400',
              },
              {
                key: 'failed',
                label: 'Thất bại',
                count: failedCount,
                barClass: 'bg-destructive',
                dotClass: 'bg-destructive',
              },
              {
                key: 'running',
                label: 'Đang chạy',
                count: runningCount,
                barClass: 'bg-amber-500 dark:bg-amber-400',
                dotClass: 'bg-amber-500 dark:bg-amber-400',
              },
              {
                key: 'queued',
                label: 'Đang chờ',
                count: queuedCount,
                barClass: 'bg-slate-500 dark:bg-slate-400',
                dotClass: 'bg-slate-500 dark:bg-slate-400',
              },
              {
                key: 'retry_wait',
                label: 'Chờ thử lại',
                count: retryWaitCount,
                barClass: 'bg-muted-foreground/40',
                dotClass: 'bg-muted-foreground/60',
              },
            ]}
          />
        )}
      </Card>

      {/* 2 card cùng hàng: Hiệu năng nạp & Máy xử lý */}
      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        <Card
          className="flex flex-col"
          title="Hiệu năng nạp"
          right={
            <Link
              href="/data/ingestion"
              className="text-xs font-medium text-primary hover:underline"
            >
              Chi tiết
            </Link>
          }
        >
          {metricsQuery.isPending ? (
            <div className="space-y-3" role="status">
              <span className="sr-only">Đang tải hiệu năng nạp…</span>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ) : metricsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(metricsQuery.error, 'Không tải được hiệu năng nạp.')}
              retrying={metricsQuery.isFetching}
              onRetry={() => void metricsQuery.refetch()}
            />
          ) : (
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Thời gian chờ trung bình</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatSeconds(metricsQuery.data.average_wait_seconds)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Thời gian xử lý trung bình</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatSeconds(metricsQuery.data.average_processing_seconds)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Lần nạp chờ lâu nhất</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatSeconds(metricsQuery.data.oldest_queued_seconds)}
                </dd>
              </div>
            </dl>
          )}
        </Card>

        <Card
          className="flex flex-col"
          title="Máy xử lý"
          right={
            <Link href="/data/workers" className="text-xs font-medium text-primary hover:underline">
              Xem máy xử lý
            </Link>
          }
        >
          {workersQuery.isPending || issueStatsQuery.isPending ? (
            <div className="space-y-3" role="status">
              <span className="sr-only">Đang tải trạng thái máy xử lý…</span>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ) : workersQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(
                workersQuery.error,
                'Không tải được trạng thái máy xử lý.'
              )}
              retrying={workersQuery.isFetching}
              onRetry={() => void workersQuery.refetch()}
            />
          ) : (
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Đang hoạt động</dt>
                <dd className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatNumber(healthyWorkers.length)} ({formatNumber(busyWorkers.length)} đang
                  chạy job)
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Ngừng kết nối</dt>
                <dd
                  className={`font-semibold tabular-nums ${
                    offlineWorkers.length > 0 ? 'text-destructive' : 'text-foreground'
                  }`}
                >
                  {formatNumber(offlineWorkers.length)}
                </dd>
              </div>
              {issueStatsQuery.data && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Tổng yêu cầu xử lý lỗi</dt>
                  <dd className="font-semibold tabular-nums">
                    {formatNumber(issueStatsQuery.data.total)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Yêu cầu lỗi đang mở</dt>
                <dd className="font-semibold tabular-nums">
                  <Link
                    href="/data/quality"
                    className={
                      openIssuesCount > 0
                        ? 'text-destructive hover:underline'
                        : 'text-foreground hover:underline'
                    }
                  >
                    {formatNumber(openIssuesCount)}
                  </Link>
                </dd>
              </div>
            </dl>
          )}
        </Card>
      </div>

      {/* Bảng Lượt nạp gần đây */}
      <Card
        title="Lượt nạp gần đây"
        subtitle="5 lượt nạp dữ liệu mới nhất"
        right={
          <Link href="/data/ingestion" className="text-xs font-medium text-primary hover:underline">
            Tất cả
          </Link>
        }
        bodyClassName="p-0"
      >
        {jobsQuery.isError ? (
          <div className="p-4">
            <ErrorState
              message={getApiErrorMessage(jobsQuery.error, 'Không tải được lượt nạp gần đây.')}
              retrying={jobsQuery.isFetching}
              onRetry={() => void jobsQuery.refetch()}
            />
          </div>
        ) : (
          <ImportTable
            jobs={jobs}
            loading={jobsQuery.isPending}
            retryingJobId={retryMutation.isPending ? (retryMutation.variables ?? null) : null}
            onRetry={(jobId) => retryMutation.mutate(jobId)}
          />
        )}
      </Card>
    </div>
  )
}
