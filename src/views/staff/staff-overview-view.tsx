'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { AlertCircle, ArrowDownRight, CheckCircle2, LayoutDashboard, Upload } from 'lucide-react'

import { getApiErrorMessage, http } from '@/api/http'
import { API_ListQualityIssues } from '@/api/shared/quality-issues'
import { API_GetStaffDashboard, staffBusinessHref } from '@/api/staff/dashboard'
import type { StaffDashboard } from '@/api/staff/dashboard'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'
import { Skeleton } from '@/components/ui/skeleton'
import type { StaffContext } from '@/types/staff-context'

import { AcademicPerformanceAnalytics } from './academic-performance-analytics'
import { AdmissionsDashboard } from './admissions-dashboard-view'
import { StaffAnalyticsCharts } from './staff-analytics-charts'
import { formatIssueMessage } from './staff-business-import'
import { StaffContextGate } from './staff-context-gate'
import { displayUploadedAt, fileStatus } from './staff-file-details'

import type { StaffFileDetail } from './staff-file-details'

const ELIGIBILITY_LABELS = {
  NO_SOURCE: 'Chưa có nguồn dữ liệu',
  NO_DATA: 'Chưa có dữ liệu',
  NOT_APPLICABLE: 'Chưa có đăng ký đến hạn',
} as const

const BUSINESS_LABELS: Record<string, string> = {
  ACTIVE: 'Đang công tác',
  INACTIVE: 'Ngừng công tác',
  RESIGNED: 'Đã thôi việc',
  RETIRED: 'Đã nghỉ hưu',
  APPLIED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  ACCEPTED: 'Trúng tuyển',
  REJECTED: 'Không trúng tuyển',
  WITHDRAWN: 'Đã rút hồ sơ',
}

const fileActions = {
  FAILED: 'Mở chi tiết lần nạp để kiểm tra nguyên nhân.',
  NEEDS_FIX: 'Kiểm tra các dòng cần sửa và yêu cầu liên quan.',
  PROCESSING: 'Theo dõi tiến độ trước khi nạp lại.',
  AWAITING_REVIEW: 'Theo dõi kết quả kiểm tra dữ liệu.',
} as const

function CompactActionWork({
  domain,
  checks,
}: {
  domain: string
  checks: StaffDashboard['checks']
}) {
  const tasks = useQuery({
    queryKey: ['staff-dashboard-file-tasks', domain],
    queryFn: async () => {
      const results = await Promise.all(
        Object.keys(fileActions).map(
          async (processing_status) =>
            (
              await http.get<{ items: StaffFileDetail[] }>(`/staff/files/${domain}`, {
                params: { limit: 2, descending: true, processing_status },
              })
            ).data.items
        )
      )
      return results.flat()
    },
  })
  const issues = useQuery({
    queryKey: ['staff-dashboard-issues', domain],
    queryFn: async () => {
      const result = await Promise.all(
        (['ASSIGNED', 'PENDING_VERIFICATION'] as const).map((status) =>
          API_ListQualityIssues({ mine_only: true, status, limit: 5 })
        )
      )
      return result.flat().filter((issue) => issue.domain === domain)
    },
  })

  const priorityItems: {
    id: string
    title: string
    description: string
    actionLabel: string
    href: string
    tone: 'rose' | 'amber'
  }[] = []

  for (const file of tasks.data ?? []) {
    const isError = file.processing_status === 'FAILED' || file.processing_status === 'NEEDS_FIX'
    priorityItems.push({
      id: `file-${file.job_id}`,
      title: file.filename,
      description: file.processing_error
        ? formatIssueMessage(file.processing_error)
        : fileActions[file.processing_status as keyof typeof fileActions] ?? file.dataset,
      actionLabel: isError ? 'Xem lỗi' : 'Theo dõi',
      href: isError ? `/staff/files/${file.job_id}?tab=errors` : `/staff/files/${file.job_id}`,
      tone: isError ? 'rose' : 'amber',
    })
  }

  for (const issue of issues.data ?? []) {
    priorityItems.push({
      id: `issue-${issue.issue_id}`,
      title: issue.title,
      description: issue.description,
      actionLabel: 'Xử lý',
      href: `/staff/quality-issues/${issue.issue_id}`,
      tone: issue.status === 'PENDING_VERIFICATION' ? 'amber' : 'rose',
    })
  }

  for (const check of checks) {
    priorityItems.push({
      id: `check-${check.label}`,
      title: `${check.label} (${formatNumber(check.value)} ${check.unit})`,
      description: check.action,
      actionLabel: 'Kiểm tra',
      href: staffBusinessHref(domain, check.drilldown),
      tone: 'amber',
    })
  }

  const topItems = priorityItems.slice(0, 3)

  return (
    <Card
      title="Công việc cần xử lý"
      right={
        <Link
          aria-label="Xem yêu cầu sửa dữ liệu"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
          href="/staff/quality-issues"
        >
          Xem tất cả
        </Link>
      }
    >
      <div className="p-3.5">
        {tasks.isPending && issues.isPending ? (
          <LoadingState />
        ) : tasks.isError && issues.isError ? (
          <ErrorState
            message="Không tải được công việc cần xử lý."
            onRetry={() => {
              void tasks.refetch()
              void issues.refetch()
            }}
          />
        ) : topItems.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Không có công việc cần xử lý.</span>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {topItems.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle
                      className={`size-3.5 shrink-0 ${
                        item.tone === 'rose' ? 'text-[#BE123C]' : 'text-amber-600'
                      }`}
                      aria-hidden="true"
                    />
                    <p className="truncate text-xs font-semibold text-[#172033]">{item.title}</p>
                  </div>
                  <p className="line-clamp-1 text-xs text-slate-500">{item.description}</p>
                </div>
                <Link
                  href={item.href}
                  className="shrink-0 text-xs font-semibold text-[#BE123C] hover:underline"
                >
                  {item.actionLabel}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function RecentImportsRow({ domain }: { domain: string }) {
  const recent = useQuery({
    queryKey: ['staff-dashboard-recent', domain],
    queryFn: async () =>
      (
        await http.get<{ items: StaffFileDetail[] }>(`/staff/files/${domain}`, {
          params: { limit: 3, descending: true },
        })
      ).data.items,
  })

  return (
    <Card
      title="Dữ liệu cập nhật gần đây"
      right={
        <Link className="text-xs font-semibold text-[#BE123C] hover:underline" href="/staff/files">
          Xem tất cả
        </Link>
      }
    >
      {recent.isPending ? (
        <LoadingState />
      ) : recent.isError ? (
        <ErrorState
          message="Không tải được lần nạp gần đây."
          onRetry={() => void recent.refetch()}
        />
      ) : recent.data.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2" scope="col">
                  Tên tệp
                </th>
                <th className="px-3 py-2" scope="col">
                  Bộ dữ liệu
                </th>
                <th className="px-3 py-2" scope="col">
                  Thời gian
                </th>
                <th className="px-4 py-2 text-right" scope="col">
                  Kết quả
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent.data.slice(0, 3).map((file) => {
                const state = fileStatus(file.processing_status)
                return (
                  <tr key={file.job_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2">
                      <Link
                        className="break-all font-medium text-[#BE123C] hover:underline"
                        href={`/staff/files/${file.job_id}`}
                      >
                        {file.filename}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{file.dataset}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-600">
                      {displayUploadedAt(file.uploaded_at)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {state ? <Tag tone={state.tone}>{state.label}</Tag> : 'Chưa có kết quả'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="Chưa có lần nạp dữ liệu" />
      )}
    </Card>
  )
}

function DepartmentDashboard({ domain, name }: { domain: string; name: string }) {
  const [filters, setFilters] = useState<Record<string, string>>({})
  const result = useQuery({
    queryKey: ['staff-dashboard', domain, filters],
    queryFn: () => API_GetStaffDashboard(domain, filters),
    enabled: domain !== 'admissions',
    placeholderData: (previous) => previous,
  })
  if (domain === 'admissions') {
    return <AdmissionsDashboard />
  }
  const dashboard = result.data
  function change(key: string, value: string) {
    setFilters((current) => {
      const updated = { ...current }
      if (value) updated[key] = value
      else delete updated[key]
      return updated
    })
  }
  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <PageHeader
          icon={<LayoutDashboard />}
          title={`Tổng quan ${name.toLocaleLowerCase('vi-VN')}`}
          actions={
            <Link
              className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
              href="/staff/upload"
            >
              <Upload className="size-4" aria-hidden="true" />
              Nạp dữ liệu
            </Link>
          }
        />

        {dashboard && (dashboard.sources.length > 1 || dashboard.filters.length > 0) && (
          <section
            aria-label="Bộ lọc nghiệp vụ"
            className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
          >
            {dashboard.sources.length > 1 && (
              <label className="grid gap-1 text-xs font-medium text-slate-600">
                Nguồn dữ liệu
                <select
                  className={filterControlClassName}
                  value={dashboard.dataset_id ?? ''}
                  onChange={(event) => setFilters({ dataset_id: event.target.value })}
                >
                  {dashboard.sources.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {dashboard.filters.map(({ key, label, options }) => (
              <label className="grid gap-1 text-xs font-medium text-slate-600" key={key}>
                {label}
                <select
                  className={filterControlClassName}
                  value={filters[key] ?? ''}
                  onChange={(event) => change(key, event.target.value)}
                >
                  <option value="">Tất cả</option>
                  {options.map(({ value, label: title }) => (
                    <option key={value} value={value}>
                      {BUSINESS_LABELS[value] ?? title ?? value}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {Object.keys(filters).some((key) => key !== 'dataset_id') && (
              <Button
                variant="outline"
                onClick={() =>
                  setFilters(filters.dataset_id ? { dataset_id: filters.dataset_id } : {})
                }
              >
                Xóa bộ lọc
              </Button>
            )}
          </section>
        )}
      </div>

      {result.isPending ? (
        <div
          aria-label="Đang tải chỉ số nghiệp vụ"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton className="h-24" key={index} />
          ))}
        </div>
      ) : result.isError ? (
        <ErrorState
          message={getApiErrorMessage(result.error, 'Không tải được chỉ số nghiệp vụ.')}
          onRetry={() => void result.refetch()}
        />
      ) : (
        dashboard && (
          <div aria-busy={result.isFetching} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {dashboard.metrics.slice(0, 4).map((metric) => {
                const info = (
                  <div className="flex flex-col justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">{metric.label}</span>
                    {metric.value == null ? (
                      <span className="text-sm font-medium text-slate-500">
                        {metric.state === 'AVAILABLE'
                          ? 'Chưa xác định'
                          : ELIGIBILITY_LABELS[metric.state]}
                      </span>
                    ) : (
                      <span className="flex items-baseline gap-1.5">
                        <strong className="text-2xl font-bold tabular-nums text-[#172033]">
                          {formatNumber(metric.value)}
                        </strong>
                        <span className="text-xs font-medium text-slate-500">{metric.unit}</span>
                      </span>
                    )}
                  </div>
                )
                return metric.value == null ? (
                  <div
                    className="rounded-xl border border-slate-200 bg-white p-3.5"
                    key={metric.key}
                    title={metric.definition}
                  >
                    {info}
                  </div>
                ) : (
                  <Link
                    className="group relative block rounded-xl border border-slate-200 bg-white p-3.5 pr-9 transition-colors hover:border-[#BE123C]/50 hover:bg-[#FFF1F2]/30"
                    key={metric.key}
                    title={metric.definition}
                    href={staffBusinessHref(domain, metric.drilldown)}
                  >
                    {info}
                    <ArrowDownRight
                      aria-hidden="true"
                      className="absolute bottom-3.5 right-3.5 size-3.5 text-[#BE123C] opacity-75"
                    />
                  </Link>
                )
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <section aria-label="Tổng quan nghiệp vụ" className="min-w-0 xl:col-span-7">
                {domain === 'academic' ? (
                  <AcademicPerformanceAnalytics dashboard={dashboard} />
                ) : dashboard.charts.length === 0 ? (
                  <EmptyState title="Chưa có dữ liệu để lập biểu đồ" />
                ) : (
                  <StaffAnalyticsCharts domain={domain} charts={dashboard.charts.slice(0, 1)} />
                )}
              </section>
              <aside aria-label="Công việc cần xử lý" className="min-w-0 xl:col-span-5">
                <CompactActionWork domain={domain} checks={dashboard.checks} />
              </aside>
            </div>

            <RecentImportsRow domain={domain} />
          </div>
        )
      )}
    </div>
  )
}

function OverviewContent({ context }: { context: StaffContext }) {
  const [chosen, setChosen] = useState('')
  const domain =
    context.domains.find((item) => item.domain === chosen) ??
    context.domains.find((item) => item.domain === context.default_domain) ??
    context.domains[0]
  if (!domain) return <EmptyState title="Chưa có phạm vi nghiệp vụ" />
  return (
    <>
      {context.domains.length > 1 && (
        <select
          aria-label="Phòng ban nghiệp vụ"
          className={filterControlClassName}
          value={domain.domain}
          onChange={(event) => setChosen(event.target.value)}
        >
          {context.domains.map((item) => (
            <option key={item.domain} value={item.domain}>
              {item.name}
            </option>
          ))}
        </select>
      )}
      {!context.needs_department_assignment && (
        <DepartmentDashboard key={domain.domain} domain={domain.domain} name={domain.name} />
      )}
      {context.needs_department_assignment && (
        <Link className="text-primary underline" href="/staff/quality-issues">
          Xem yêu cầu sửa dữ liệu được giao
        </Link>
      )}
    </>
  )
}

export function StaffOverviewView() {
  return (
    <div className="w-full space-y-4">
      <StaffContextGate>{(context) => <OverviewContent context={context} />}</StaffContextGate>
    </div>
  )
}
