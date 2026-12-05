'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowRight,
  ChartPie,
  CheckCircle2,
  Clock,
  Database,
  FileSpreadsheet,
  History,
  Layers3,
  LayoutDashboard,
  ShieldCheck,
  Upload,
} from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ListDatasets } from '@/api/shared/datasets'
import {
  API_GetIngestionMetrics,
  API_GetIngestionStats,
  API_ListIngestionJobs,
} from '@/api/shared/ingestion'
import { API_GetQualityIssueStats } from '@/api/shared/quality-issues'
import { CountChart } from '@/components/charts/count-chart'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatDateTime,
  formatNumber,
  statusLabel,
  statusTone,
} from '@/components/page/page-parts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { IngestionJobStats } from '@/types/ingestion'
import type { StaffContext } from '@/types/staff-context'

import { DepartmentAssignmentBanner, StaffContextGate } from './staff-context-gate'

const percentFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

function KpiTile({
  label,
  value,
  hint,
  href,
  icon,
  tone = 'default',
  loading = false,
}: {
  label: string
  value: string | number
  hint?: string
  href: string
  icon: React.ReactNode
  tone?: 'default' | 'success' | 'warning' | 'danger'
  loading?: boolean
}) {
  const toneClasses = {
    default: 'text-foreground',
    success: 'text-emerald-600 dark:text-emerald-400',
    warning: 'text-amber-600 dark:text-amber-400',
    danger: 'text-destructive',
  }[tone]

  return (
    <Link
      href={href}
      className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/20"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="text-muted-foreground group-hover:text-primary">{icon}</span>
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p className={`mt-2 text-2xl font-semibold tabular-nums tracking-tight ${toneClasses}`}>
          {value}
        </p>
      )}
      {hint && <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>}
    </Link>
  )
}

function IngestionResultDonut({ stats, loading }: { stats?: IngestionJobStats; loading: boolean }) {
  const metrics = useQuery({
    queryKey: ['ingestion-jobs', 'metrics'],
    queryFn: API_GetIngestionMetrics,
  })

  const total = stats?.total ?? 0
  const success = stats?.success ?? 0
  const failed = stats?.failed ?? 0
  const active = (stats?.queued ?? 0) + (stats?.running ?? 0) + (stats?.retry_wait ?? 0)
  const successRate = total > 0 ? (success / total) * 100 : null

  return (
    <section
      aria-labelledby="staff-ingestion-result"
      className="flex min-w-0 flex-col rounded-xl border bg-card"
    >
      <header className="flex items-center justify-between gap-3 border-b p-4 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <ChartPie className="size-4" aria-hidden="true" />
          </span>
          <h2 id="staff-ingestion-result" className="text-base font-semibold text-foreground">
            Kết quả nạp dữ liệu
          </h2>
        </div>
        <Link href="/staff/ingestion" className="text-xs font-medium text-primary hover:underline">
          Chi tiết
        </Link>
      </header>
      <div className="flex flex-1 flex-col justify-center gap-4 p-4 sm:p-5">
        {loading || metrics.isPending ? (
          <LoadingState label="Đang tải kết quả nạp dữ liệu…" />
        ) : total === 0 ? (
          <p className="grid min-h-36 place-items-center text-center text-sm text-muted-foreground">
            Chưa có dữ liệu nạp
          </p>
        ) : (
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <figure className="relative grid size-32 shrink-0 place-items-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full"
                style={{
                  background: `conic-gradient(rgb(16 185 129) ${successRate ?? 0}%, hsl(var(--muted)) 0)`,
                }}
              />
              <figcaption className="relative grid size-24 place-items-center rounded-full bg-card text-center">
                <div>
                  <span className="block text-xl font-semibold tabular-nums text-foreground">
                    {successRate != null ? percentFormatter.format(successRate / 100) : '—'}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">Thành công</span>
                </div>
              </figcaption>
            </figure>

            <dl className="grid w-full flex-1 gap-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  Thành công (tiếp nhận)
                </dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatNumber(success)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
                  Thất bại
                </dt>
                <dd className="font-semibold tabular-nums text-destructive">
                  {formatNumber(failed)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
                  Đang chờ / xử lý
                </dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatNumber(active)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </section>
  )
}

function QualityIssueSummary() {
  const issueStats = useQuery({
    queryKey: ['quality-issues', 'stats', 'mine'],
    queryFn: () => API_GetQualityIssueStats({ mine_only: true }),
  })

  return (
    <section
      className="flex flex-col rounded-xl border bg-card"
      aria-labelledby="staff-issue-stats"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b p-4 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Layers3 className="size-4" aria-hidden="true" />
          </span>
          <h2 id="staff-issue-stats" className="text-base font-semibold text-foreground">
            Tình hình yêu cầu xử lý dữ liệu lỗi
          </h2>
        </div>
        <Button asChild variant="outline" className="text-primary hover:text-primary">
          <Link href="/staff/quality-issues">
            Quản lý yêu cầu <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </header>
      <div className="flex-1 p-4 sm:p-5">
        {issueStats.isPending ? (
          <LoadingState />
        ) : issueStats.isError ? (
          <ErrorState
            message={getApiErrorMessage(issueStats.error, 'Không tải được thống kê yêu cầu.')}
            retrying={issueStats.isFetching}
            onRetry={() => void issueStats.refetch()}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-[minmax(9rem,1fr)_minmax(0,3fr)]">
            <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4 sm:block sm:p-5">
              <p className="text-sm font-medium text-muted-foreground">Tổng yêu cầu</p>
              <p className="text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:mt-2">
                {formatNumber(issueStats.data.total)}
              </p>
            </div>
            <div className="grid min-h-36 min-w-0 content-center rounded-lg border bg-muted/20 px-2 py-3">
              <CountChart
                unit="yêu cầu"
                data={[
                  { label: 'Cần xử lý', count: issueStats.data.assigned, tone: 'warning' },
                  { label: 'Chờ xác minh', count: issueStats.data.pending_verification },
                  { label: 'Đã xác minh', count: issueStats.data.verified, tone: 'success' },
                ]}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function OverviewContent({ context }: { context: StaffContext }) {
  const jobStats = useQuery({
    queryKey: ['ingestion-jobs', 'stats'],
    queryFn: API_GetIngestionStats,
    refetchInterval: ({ state }) => {
      const d = state.data
      return d && d.queued + d.running + d.retry_wait > 0 ? 3000 : false
    },
  })
  const datasetsQuery = useQuery({
    queryKey: ['datasets', 'staff-overview'],
    queryFn: () => API_ListDatasets({ limit: 50, offset: 0 }),
  })
  const stats = jobStats.data
  const activeCount = (stats?.queued ?? 0) + (stats?.running ?? 0) + (stats?.retry_wait ?? 0)
  const recentJobsQuery = useQuery({
    queryKey: ['ingestion-jobs', 'staff-overview-recent'],
    queryFn: () => API_ListIngestionJobs({ limit: 5, offset: 0 }),
    refetchInterval: activeCount > 0 ? 3000 : false,
  })
  const issueStats = useQuery({
    queryKey: ['quality-issues', 'stats', 'mine'],
    queryFn: () => API_GetQualityIssueStats({ mine_only: true }),
  })
  const pendingIssues =
    (issueStats.data?.assigned ?? 0) + (issueStats.data?.pending_verification ?? 0)
  const datasets = datasetsQuery.data ?? []
  const recentJobs = recentJobsQuery.data ?? []

  return (
    <div className="space-y-5">
      {context.needs_department_assignment && <DepartmentAssignmentBanner note={context.note} />}

      {/* 6 KPI Cards */}
      <section aria-label="Chỉ số tổng quan">
        {jobStats.isError ? (
          <ErrorState
            message={getApiErrorMessage(jobStats.error, 'Không tải được thống kê nạp dữ liệu.')}
            retrying={jobStats.isFetching}
            onRetry={() => void jobStats.refetch()}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <KpiTile
              label="Tổng lần nạp"
              value={stats ? formatNumber(stats.total) : '—'}
              href="/staff/ingestion"
              icon={<FileSpreadsheet className="size-4" aria-hidden="true" />}
              loading={jobStats.isPending}
            />
            <KpiTile
              label="Lần nạp thành công"
              value={stats ? formatNumber(stats.success) : '—'}
              hint="Đã tiếp nhận tệp"
              href="/staff/ingestion"
              icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
              tone="success"
              loading={jobStats.isPending}
            />
            <KpiTile
              label="Lần nạp thất bại"
              value={stats ? formatNumber(stats.failed) : '—'}
              href="/staff/ingestion"
              icon={<AlertCircle className="size-4" aria-hidden="true" />}
              tone={(stats?.failed ?? 0) > 0 ? 'danger' : 'default'}
              loading={jobStats.isPending}
            />
            <KpiTile
              label="Đang chờ / xử lý"
              value={stats ? formatNumber(activeCount) : '—'}
              href="/staff/ingestion"
              icon={<Clock className="size-4" aria-hidden="true" />}
              tone={activeCount > 0 ? 'warning' : 'default'}
              loading={jobStats.isPending}
            />
            <KpiTile
              label="Yêu cầu đang chờ"
              value={issueStats.isError ? '—' : formatNumber(pendingIssues)}
              href="/staff/quality-issues"
              icon={<ShieldCheck className="size-4" aria-hidden="true" />}
              tone={pendingIssues > 0 ? 'warning' : 'default'}
              loading={issueStats.isPending}
            />
          </div>
        )}
      </section>

      {/* Charts 60:40 */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <QualityIssueSummary />
        <IngestionResultDonut stats={stats} loading={jobStats.isPending} />
      </div>

      {/* Tình trạng bộ dữ liệu & Lịch sử nạp gần đây */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="Tình trạng bộ dữ liệu"
          right={
            <Link
              href="/staff/ingestion"
              className="text-xs font-medium text-primary hover:underline"
            >
              Nạp dữ liệu
            </Link>
          }
          bodyClassName="p-0"
        >
          {datasetsQuery.isPending ? (
            <div className="p-4">
              <LoadingState label="Đang tải danh sách bộ dữ liệu…" />
            </div>
          ) : datasetsQuery.isError ? (
            <div className="p-4">
              <ErrorState
                message={getApiErrorMessage(datasetsQuery.error, 'Không tải được bộ dữ liệu.')}
                retrying={datasetsQuery.isFetching}
                onRetry={() => void datasetsQuery.refetch()}
              />
            </div>
          ) : datasets.length === 0 ? (
            <EmptyState title="Chưa có bộ dữ liệu nào trong phạm vi quản lý" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Bộ dữ liệu</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {datasets.slice(0, 5).map((ds) => (
                    <tr key={ds.dataset_id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium text-foreground">{ds.dataset_name}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href="/staff/ingestion"
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Nạp dữ liệu
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="Lịch sử nạp gần đây"
          right={
            <Link
              href="/staff/ingestion"
              className="text-xs font-medium text-primary hover:underline"
            >
              Xem toàn bộ lịch sử
            </Link>
          }
          bodyClassName="p-0"
        >
          {recentJobsQuery.isPending ? (
            <div className="p-4">
              <LoadingState label="Đang tải lịch sử nạp gần đây…" />
            </div>
          ) : recentJobsQuery.isError ? (
            <div className="p-4">
              <ErrorState
                message={getApiErrorMessage(recentJobsQuery.error, 'Không tải được lịch sử nạp.')}
                retrying={recentJobsQuery.isFetching}
                onRetry={() => void recentJobsQuery.refetch()}
              />
            </div>
          ) : recentJobs.length === 0 ? (
            <EmptyState title="Chưa có lần nạp dữ liệu nào" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Tệp</th>
                    <th className="px-4 py-2.5 font-semibold">Trạng thái</th>
                    <th className="px-4 py-2.5 font-semibold">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentJobs.map((job) => (
                    <tr key={job.ingestion_job_id} className="hover:bg-muted/30">
                      <td className="max-w-[200px] truncate px-4 py-3 font-medium text-foreground">
                        {job.source_table ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Tag tone={statusTone(job.status)}>{statusLabel(job.status)}</Tag>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-muted-foreground">
                        {formatDateTime(job.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

export function StaffOverviewView() {
  return (
    <div className="mx-auto max-w-[1520px] space-y-6">
      <PageHeader
        icon={<LayoutDashboard />}
        breadcrumb={['Không gian cán bộ', 'Tổng quan']}
        title="Tổng quan dữ liệu"
      />
      <StaffContextGate showAssignmentBanner={false}>
        {(context) => <OverviewContent context={context} />}
      </StaffContextGate>
    </div>
  )
}
