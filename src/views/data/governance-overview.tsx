'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'

import { API_GetDatasetStats } from '@/api/admindata/datasets'
import { API_GetApprovalOverview } from '@/api/admindata/profiles'
import { API_GetQuarantineSummary } from '@/api/admindata/quarantine'
import { getGovernanceReport } from '@/api/admindata/reports'
import { API_ListDataSources } from '@/api/shared/data-sources'
import { API_GetIngestionStats } from '@/api/shared/ingestion'
import { API_GetQualityIssueStats } from '@/api/shared/quality-issues'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
} from '@/components/page/page-parts'

import { ReportBars, reportValue } from './governance-reports-view'

function Chart({ code, title }: { code: string; title: string }) {
  const query = useQuery({
    queryKey: ['governance', 'dashboard-report', code],
    queryFn: () => getGovernanceReport(code),
  })
  return (
    <Card title={title}>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message="Không thể tải số liệu biểu đồ." onRetry={() => void query.refetch()} />
      ) : !query.data?.chart_rows.length ? (
        <EmptyState title="Chưa có dữ liệu để hiển thị" />
      ) : (
        <ReportBars document={query.data} />
      )}
    </Card>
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
        <Chart code="department-quality" title="Kết quả kiểm tra theo phòng ban" />
        <Chart code="errors" title="Nhóm lỗi thường gặp" />
      </div>
    </div>
  )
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
  const cards = [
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
    { title: 'Đang chờ tiếp nhận', count: jobs.data?.queued, query: jobs, href: '/data/ingestion' },
    { title: 'Đang tiếp nhận', count: jobs.data?.running, query: jobs, href: '/data/ingestion' },
    { title: 'Tiếp nhận thất bại', count: jobs.data?.failed, query: jobs, href: '/data/ingestion' },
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
    },
    {
      title: 'Yêu cầu chờ xác minh',
      count: issues.data?.pending_verification,
      query: issues,
      href: '/data/quality/verification',
    },
    {
      title: 'Quy tắc chờ phê duyệt',
      count: rules.data?.pending,
      query: rules,
      href: '/data/approvals',
    },
  ]
  const priorities = cards
    .slice(4)
    .filter(({ count }, index) => index !== 1 && typeof count === 'number' && count > 0)
  return (
    <>
      <section aria-label="Chỉ số quản trị" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ title, count, href, query }) => (
          <div key={title} className="rounded-lg border bg-card p-4">
            <Link
              href={href}
              className="text-sm text-muted-foreground hover:text-primary hover:underline"
            >
              {title}
            </Link>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {count != null && !query.isError ? formatNumber(count) : query.isPending ? '…' : '—'}
            </p>
            {query.isError && (
              <button
                type="button"
                onClick={() => void query.refetch()}
                className="mt-1 text-xs text-primary underline"
              >
                Thử tải lại
              </button>
            )}
          </div>
        ))}
      </section>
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
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart code="overview" title="Xu hướng tiếp nhận" />
        <Chart code="department-quality" title="Chất lượng theo phòng ban" />
        <Chart code="errors" title="Phân bố nhóm lỗi" />
        <Chart code="synchronization-status" title="Kết quả cập nhật dữ liệu nghiệp vụ" />
      </div>
    </>
  )
}
