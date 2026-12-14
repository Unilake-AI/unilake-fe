'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'

import { API_GetDatasetStats } from '@/api/admindata/datasets'
import { API_GetApprovalOverview } from '@/api/admindata/profiles'
import { API_GetQuarantineSummary } from '@/api/admindata/quarantine'
import type { GovernanceDocument } from '@/api/admindata/reports'
import { getGovernanceReport } from '@/api/admindata/reports'
import { API_ListDataSources } from '@/api/shared/data-sources'
import { API_GetIngestionStats } from '@/api/shared/ingestion'
import { API_GetQualityIssueStats } from '@/api/shared/quality-issues'
import { ChartCard } from '@/components/charts/chart-card'
import { chartNumericValue, chartStatus, orderedPeriods } from '@/components/charts/chart-format'
import {
  ChartValuesTable,
  ComparisonChart,
  DistributionChart,
  TrendChart,
} from '@/components/charts/dashboard-charts'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
  statusLabel,
  statusTone,
} from '@/components/page/page-parts'

import { reportValue } from './governance-reports-view'

type DashboardReport = 'overview' | 'department-quality' | 'errors' | 'synchronization-status'

function synchronizationColor(label: string) {
  const text = label.trim().toLocaleLowerCase('vi-VN')
  const tone = statusTone(label)
  if (tone === 'rose' || /thất bại|không thành công/.test(text)) return chartStatus.error
  if (tone === 'emerald' || text === 'synced' || /^(đã đồng bộ|thành công)/.test(text)) {
    return chartStatus.success
  }
  if (tone === 'amber' || /^(chờ phê duyệt|cần kiểm tra)/.test(text)) return chartStatus.warning
  return chartStatus.neutral
}

function synchronizationPartition(document: GovernanceDocument) {
  const [dimension, measure] = document.columns
  const total = chartNumericValue(
    document.summary.find(([label]) => label.trim().toLowerCase() === 'tổng bộ dữ liệu')?.[1]
  )
  const rows = document.chart_rows
  if (
    document.status !== 'READY' ||
    dimension?.trim().toLowerCase() !== 'trạng thái đồng bộ' ||
    measure?.trim().toLowerCase() !== 'số bộ dữ liệu' ||
    total == null ||
    document.offset !== 0 ||
    document.total !== rows.length ||
    new Set(rows.map(([label]) => (typeof label === 'string' ? label.trim().toLowerCase() : null)))
      .size !== rows.length
  )
    return false

  let sum = 0
  for (const [label, rawValue] of rows) {
    const value = chartNumericValue(rawValue)
    if (
      typeof label !== 'string' ||
      !label.trim() ||
      value == null ||
      !Number.isInteger(value) ||
      value < 0
    )
      return false
    sum += value
  }
  return sum === total
}

function Chart({ code, title }: { code: DashboardReport; title: string }) {
  const query = useQuery({
    queryKey: ['governance', 'dashboard-report', code],
    queryFn: () => getGovernanceReport(code),
  })
  const report = query.data
  const trend = code === 'overview'
  const sync = code === 'synchronization-status'
  const points = (report?.chart_rows ?? []).map(([label, value]) => {
    const text = reportValue(label)
    const translated = sync ? statusLabel(text) : text
    return {
      label: translated === 'Chưa rõ' ? text : translated,
      period: typeof label === 'string' ? label : String(label ?? ''),
      value: chartNumericValue(value),
      color: sync ? synchronizationColor(text) : undefined,
    }
  })
  const unit = trend
    ? 'lượt nạp'
    : sync && report?.columns[1]?.trim().toLowerCase() === 'số bộ dữ liệu'
      ? 'bộ dữ liệu'
      : code === 'department-quality' &&
          report?.columns[1]?.trim().toLowerCase() === 'bản ghi đã kiểm tra'
        ? 'bản ghi'
        : ''
  const composition = sync && report && synchronizationPartition(report)
  const periods = trend ? orderedPeriods(points, (point) => point.period) : null
  const ranked =
    code === 'errors'
      ? [...points].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
      : points

  return (
    <ChartCard
      title={title}
      subtitle={
        trend
          ? 'Số lượt nạp dữ liệu theo kỳ, bao gồm cả lượt thành công và thất bại.'
          : report?.columns[1]
      }
      loading={query.isPending}
      onRetry={query.isError ? () => void query.refetch() : undefined}
      retrying={query.isFetching}
      empty={!points.length ? 'Chưa có dữ liệu để hiển thị' : undefined}
    >
      {trend ? (
        periods ? (
          <TrendChart points={periods} unit={unit} area />
        ) : (
          <ChartValuesTable points={points} unit={unit} label="Kỳ báo cáo" />
        )
      ) : composition ? (
        <DistributionChart points={points} unit={unit} />
      ) : (
        <ComparisonChart
          points={ranked}
          unit={unit}
          orientation={code === 'errors' ? 'horizontal' : 'column'}
        />
      )}
    </ChartCard>
  )
}

export function QualityOverview() {
  const quality = useQuery({
    queryKey: ['governance', 'dashboard-report', 'department-quality'],
    queryFn: () => getGovernanceReport('department-quality'),
  })
  return (
    <div className="space-y-4">
      <PageHeader
        icon={<ShieldCheck />}
        title="Chất lượng dữ liệu"
        breadcrumb={['Quản trị dữ liệu', 'Chất lượng dữ liệu']}
        description="Theo dõi kết quả kiểm tra hoàn tất gần nhất của từng lần nạp và tiến độ sửa lỗi."
      />
      {quality.isPending ? (
        <LoadingState />
      ) : quality.isError ? (
        <ErrorState
          message="Không thể tải tổng quan chất lượng."
          onRetry={() => void quality.refetch()}
        />
      ) : quality.data?.status === 'READY' ? (
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quality.data.summary.slice(1).map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-card p-4">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{reportValue(value)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <EmptyState title="Chưa có kết quả kiểm tra dữ liệu" />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart code="department-quality" title="Khối lượng kiểm tra theo phòng ban" />
        <Chart code="errors" title="Nhóm lỗi thường gặp" />
      </div>
    </div>
  )
}

type GovernanceIndicator = {
  title: string
  count: number | undefined
  query: { isError: boolean; isPending: boolean; refetch: () => Promise<unknown> }
  href: string
  priority?: boolean
}

export function GovernanceOverview() {
  const jobs = useQuery({ queryKey: ['ingestion-jobs', 'stats'], queryFn: API_GetIngestionStats })
  const issues = useQuery({
    queryKey: ['quality-issues', 'stats', 'admin-dashboard'],
    queryFn: () => API_GetQualityIssueStats(),
  })
  const datasets = useQuery({ queryKey: ['datasets', 'stats'], queryFn: API_GetDatasetStats })
  const sources = useQuery({
    queryKey: ['data-sources', 'active-total'],
    queryFn: () => API_ListDataSources({ is_active: true, page_size: 1, page: 1 }),
  })
  const quarantine = useQuery({
    queryKey: ['quarantine-records', 'summary', 'dashboard'],
    queryFn: () => API_GetQuarantineSummary(),
  })
  const rules = useQuery({
    queryKey: ['approval-overview', 0, 1],
    queryFn: () => API_GetApprovalOverview(0, 1),
  })
  const groups: { title: string; metrics: GovernanceIndicator[] }[] = [
    {
      title: 'Tài nguyên',
      metrics: [
        {
          title: 'Bộ dữ liệu đang hoạt động',
          count: datasets.data?.active,
          query: datasets,
          href: '/data/datasets',
        },
        {
          title: 'Nguồn đang hoạt động',
          count: sources.data?.total,
          query: sources,
          href: '/data/sources',
        },
      ],
    },
    {
      title: 'Tiếp nhận dữ liệu',
      metrics: [
        {
          title: 'Đang chờ tiếp nhận',
          count: jobs.data?.queued,
          query: jobs,
          href: '/data/ingestion',
        },
        {
          title: 'Đang tiếp nhận',
          count: jobs.data?.running,
          query: jobs,
          href: '/data/ingestion',
        },
        {
          title: 'Tiếp nhận thất bại',
          count: jobs.data?.failed,
          query: jobs,
          href: '/data/ingestion',
          priority: true,
        },
      ],
    },
    {
      title: 'Chất lượng và phê duyệt',
      metrics: [
        {
          title: 'Hồ sơ cách ly đã ghi nhận',
          count: quarantine.data?.total_records,
          query: quarantine,
          href: '/data/quarantine',
        },
        {
          title: 'Yêu cầu cần xử lý',
          count: issues.data?.assigned,
          query: issues,
          href: '/data/quality/requests',
          priority: true,
        },
        {
          title: 'Yêu cầu chờ xác minh',
          count: issues.data?.pending_verification,
          query: issues,
          href: '/data/quality/verification',
          priority: true,
        },
        {
          title: 'Quy tắc chờ phê duyệt',
          count: rules.data?.pending,
          query: rules,
          href: '/data/approvals',
          priority: true,
        },
      ],
    },
  ]
  const priorities = groups
    .flatMap(({ metrics }) => metrics)
    .filter(
      ({ count, priority, query }) =>
        priority && !query.isError && typeof count === 'number' && count > 0
    )

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart code="overview" title="Xu hướng tiếp nhận dữ liệu" />
        <Chart code="department-quality" title="Khối lượng kiểm tra theo phòng ban" />
      </div>
      <Card
        title="Chỉ số quản trị"
        bodyClassName="divide-y p-0 lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0"
      >
        {groups.map(({ title, metrics }) => (
          <section key={title} className="min-w-0 px-3 py-2.5 sm:px-4">
            <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
            <dl className="mt-1">
              {metrics.map(({ title, count, href, query }) => (
                <div
                  key={title}
                  className="flex items-baseline justify-between gap-3 py-0.5 text-sm"
                >
                  <dt className="min-w-0 break-words">
                    <Link href={href} className="hover:text-primary hover:underline">
                      {title}
                    </Link>
                  </dt>
                  <dd className="shrink-0 font-semibold tabular-nums">
                    {query.isError ? (
                      <button
                        type="button"
                        onClick={() => void query.refetch()}
                        aria-label={`Thử tải lại: ${title}`}
                        className="text-xs font-medium text-primary underline"
                      >
                        Thử lại
                      </button>
                    ) : count != null ? (
                      formatNumber(count)
                    ) : query.isPending ? (
                      '…'
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart code="errors" title="Số lỗi theo nhóm" />
        <Chart code="synchronization-status" title="Kết quả cập nhật dữ liệu nghiệp vụ" />
      </div>
      <Card title="Việc cần ưu tiên">
        {priorities.length ? (
          <ul className="divide-y">
            {priorities.map(({ title, count, href }) => (
              <li key={title} className="py-2">
                <Link
                  href={href}
                  className="flex justify-between gap-4 text-sm text-primary hover:underline"
                >
                  {title}
                  <span className="tabular-nums">{formatNumber(count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : jobs.isPending || issues.isPending || rules.isPending ? (
          <LoadingState />
        ) : jobs.isError || issues.isError || rules.isError ? (
          <p className="text-sm text-muted-foreground">Một số nguồn thống kê chưa tải được.</p>
        ) : (
          <EmptyState title="Chưa có việc cần ưu tiên" />
        )}
      </Card>
    </>
  )
}
