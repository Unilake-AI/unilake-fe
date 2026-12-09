'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowDownRight,
  CheckCircle2,
  ClipboardList,
  Copy,
  Info,
  LayoutDashboard,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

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

import { formatIssueMessage } from './staff-business-import'
import { displayUploadedAt, fileStatus } from './staff-file-details'

import type { StaffFileDetail } from './staff-file-details'

type DashboardMetric = StaffDashboard['metrics'][number]
type DashboardChart = StaffDashboard['charts'][number]

const CHART_PALETTE = ['#2563EB', '#16A34A', '#EA580C', '#EAB308', '#BE123C', '#64748B']

const MAJOR_CHART_KEYS = new Set([
  'by_major',
  'applications_by_major',
  'admissions_by_major',
  'major_distribution',
  'major',
])

const METHOD_CHART_KEYS = new Set([
  'by_method',
  'applications_by_method',
  'admissions_by_method',
  'method_distribution',
  'method',
])

const REDUNDANT_CHART_KEYS = new Set([
  'admission_progress',
  'application_progress',
  'decided_results',
  'final_results',
  'enrollment_confirmation',
  'confirmed_applications',
  'registration_trend',
])

function chartIdentifier(chart: DashboardChart) {
  return normalizeText(chart.key || chart.id || '')
}

function findAllowedChart(
  charts: DashboardChart[],
  allowedKeys: Set<string>,
  drilldownParamKeys: string[],
  fallbackLabelPattern: RegExp
) {
  const byKey = charts.find((chart) => {
    const id = chartIdentifier(chart)
    return id !== '' && allowedKeys.has(id)
  })
  if (byKey) return byKey

  const byDrilldown = charts.find((chart) => {
    const id = chartIdentifier(chart)
    if (id !== '' && REDUNDANT_CHART_KEYS.has(id)) return false
    return chart.points.some((point) =>
      drilldownParamKeys.some((paramKey) => Object.hasOwn(point.drilldown.params, paramKey))
    )
  })
  if (byDrilldown) return byDrilldown

  return charts.find((chart) => {
    const id = chartIdentifier(chart)
    if (id !== '') return false
    if (/tiến độ|kết quả.*chốt|xác nhận|thời gian|xu hướng/i.test(chart.label)) return false
    return fallbackLabelPattern.test(chart.label)
  })
}

const ELIGIBILITY_LABELS = {
  NO_SOURCE: 'Chưa có nguồn dữ liệu',
  NO_DATA: 'Chưa có dữ liệu',
  NOT_APPLICABLE: 'Không áp dụng bộ lọc hiện tại',
} as const

const BUSINESS_LABELS: Record<string, string> = {
  APPLIED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  ACCEPTED: 'Trúng tuyển',
  REJECTED: 'Không trúng tuyển',
  WITHDRAWN: 'Đã rút hồ sơ',
}

const FILE_ACTION_LABELS = {
  FAILED: 'Lỗi xử lý lần nạp',
  NEEDS_FIX: 'Có dữ liệu cần hiệu chỉnh',
  PROCESSING: 'Đang xử lý dữ liệu',
  AWAITING_REVIEW: 'Đang chờ kiểm tra chất lượng',
} as const

function normalizeText(value: string) {
  return value.trim().toLowerCase()
}

function strVal(val: unknown) {
  return typeof val === 'string' || typeof val === 'number' ? String(val) : ''
}

function findMetric(
  metrics: DashboardMetric[],
  matcher: (metric: DashboardMetric, key: string, label: string) => boolean
) {
  return metrics.find((metric) =>
    matcher(metric, normalizeText(metric.key), normalizeText(metric.label))
  )
}

function isAvailableValue(metric?: DashboardMetric): metric is DashboardMetric & { value: number } {
  return Boolean(metric && metric.state === 'AVAILABLE' && metric.value != null)
}

function CompactKpiCard({
  title,
  unitFallback,
  metric,
  icon,
}: {
  title: string
  unitFallback: string
  metric?: DashboardMetric
  icon: React.ReactNode
}) {
  const clickable = Boolean(metric && metric.value != null)
  const unitLabel = metric?.unit || unitFallback
  const accessibleName = metric?.label && metric.label !== title ? `${title} (${metric.label})` : title

  const body = (
    <div className="flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-600">{title}</span>
        <span className="text-slate-400" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        {!metric ? (
          <span className="text-sm font-medium text-slate-500">Chưa có dữ liệu</span>
        ) : metric.value == null ? (
          <span className="text-sm font-medium text-slate-500">
            {metric.state === 'AVAILABLE' ? 'Chưa xác định' : ELIGIBILITY_LABELS[metric.state]}
          </span>
        ) : (
          <span className="flex items-baseline gap-1.5">
            <strong className="text-2xl font-bold tabular-nums text-[#172033]">
              {formatNumber(metric.value)}
            </strong>
            <span className="text-xs font-medium text-slate-500">{unitLabel}</span>
          </span>
        )}
        {clickable && (
          <ArrowDownRight
            aria-hidden="true"
            className="size-3.5 shrink-0 text-[#BE123C] opacity-75 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5"
          />
        )}
      </div>
    </div>
  )

  if (clickable && metric) {
    return (
      <Link
        href={staffBusinessHref('admissions', metric.drilldown)}
        aria-label={accessibleName}
        title={metric.definition}
        className="group block rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-[#BE123C]/50 hover:bg-[#FFF1F2]/30"
      >
        {body}
      </Link>
    )
  }

  return (
    <div title={metric?.definition} className="rounded-xl border border-slate-200 bg-white p-3.5">
      {body}
    </div>
  )
}

function ProgressRow({
  label,
  unitTag,
  value,
  denominator,
  barColor = 'bg-[#BE123C]',
}: {
  label: string
  unitTag: string
  value: number | null
  denominator: number | null
  barColor?: string
}) {
  const pct =
    value != null && denominator != null && denominator > 0
      ? Math.min(100, Math.max(value > 0 ? 3 : 0, Math.round((value / denominator) * 100)))
      : 0

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-medium text-[#172033]">{label}</span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
            {unitTag}
          </span>
        </div>
        <span className="font-semibold tabular-nums text-[#172033]">
          {value != null ? formatNumber(value) : 'Chưa có dữ liệu'}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

type PriorityItem = {
  id: string
  title: string
  description: string
  actionLabel: string
  href: string
  tone?: 'rose' | 'amber'
}

function CompactActionRequired({ checks }: { checks: StaffDashboard['checks'] }) {
  const tasks = useQuery({
    queryKey: ['staff-dashboard-file-tasks', 'admissions'],
    queryFn: async () => {
      const results = await Promise.all(
        Object.keys(FILE_ACTION_LABELS).map(
          async (processing_status) =>
            (
              await http.get<{ items: StaffFileDetail[] }>('/staff/files/admissions', {
                params: { limit: 2, descending: true, processing_status },
              })
            ).data.items
        )
      )
      return results.flat()
    },
  })

  const issues = useQuery({
    queryKey: ['staff-dashboard-issues', 'admissions'],
    queryFn: async () => {
      const result = await Promise.all(
        (['ASSIGNED', 'PENDING_VERIFICATION'] as const).map((status) =>
          API_ListQualityIssues({ mine_only: true, status, limit: 5 })
        )
      )
      return result.flat().filter((issue) => issue.domain === 'admissions')
    },
  })

  const items: PriorityItem[] = []

  for (const file of tasks.data ?? []) {
    const isError = file.processing_status === 'FAILED' || file.processing_status === 'NEEDS_FIX'
    items.push({
      id: `file-${file.job_id}`,
      title: file.filename,
      description: file.processing_error
        ? formatIssueMessage(file.processing_error)
        : FILE_ACTION_LABELS[file.processing_status as keyof typeof FILE_ACTION_LABELS] ??
          file.dataset,
      actionLabel: isError ? 'Xem lỗi' : 'Theo dõi',
      href: isError ? `/staff/files/${file.job_id}?tab=errors` : `/staff/files/${file.job_id}`,
      tone: isError ? 'rose' : 'amber',
    })
  }

  for (const issue of issues.data ?? []) {
    items.push({
      id: `issue-${issue.issue_id}`,
      title: issue.title,
      description: issue.description,
      actionLabel: 'Xử lý',
      href: `/staff/quality-issues/${issue.issue_id}`,
      tone: issue.status === 'PENDING_VERIFICATION' ? 'amber' : 'rose',
    })
  }

  for (const check of checks) {
    items.push({
      id: `check-${check.label}`,
      title: `${check.label} (${formatNumber(check.value)} ${check.unit})`,
      description: check.action,
      actionLabel: 'Kiểm tra',
      href: staffBusinessHref('admissions', check.drilldown),
      tone: 'amber',
    })
  }

  const topItems = items.slice(0, 3)

  return (
    <Card
      title="Công việc cần xử lý"
      right={
        <Link
          href="/staff/quality-issues"
          aria-label="Xem yêu cầu sửa dữ liệu"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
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
              <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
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

type ChartPoint = {
  label: string
  value: number
}

function CompactMajorBarChart({
  points,
  overLimit = false,
}: {
  points: ChartPoint[]
  overLimit?: boolean
}) {
  const top5 = points.slice(0, 5)

  return (
    <Card
      title="Hồ sơ theo ngành"
      right={
        <Link
          href="/staff/business?domain=admissions&entity=applications"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
          Xem toàn bộ
        </Link>
      }
    >
      <div className="p-3.5">
        {top5.length === 0 ? (
          <p className="py-2 text-xs text-slate-500">
            {overLimit
              ? 'Dữ liệu vượt quá 100 hồ sơ; API chưa trả thống kê tổng hợp theo ngành.'
              : 'Chưa có số liệu phân bổ hồ sơ theo ngành.'}
          </p>
        ) : (
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top5}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={150}
                  tick={{ fontSize: 11, fill: '#172033' }}
                />
                <Tooltip
                  formatter={(value) => [`${formatNumber(Number(value ?? 0))} hồ sơ`, 'Số lượng']}
                />
                <Bar dataKey="value" fill="#2563EB" radius={[0, 4, 4, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  )
}

function CompactMethodCard({
  points,
  overLimit = false,
}: {
  points: ChartPoint[]
  overLimit?: boolean
}) {
  const total = points.reduce((sum, p) => sum + p.value, 0)

  return (
    <Card title="Hồ sơ theo phương thức">
      <div className="p-3.5">
        {points.length === 0 ? (
          <p className="py-2 text-xs text-slate-500">
            {overLimit
              ? 'Dữ liệu vượt quá 100 hồ sơ; API chưa trả thống kê theo phương thức xét tuyển.'
              : 'Chưa có số liệu theo phương thức xét tuyển.'}
          </p>
        ) : points.length === 1 && points[0] ? (
          <div className="space-y-2 py-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#172033]">{points[0].label}</span>
              <span className="font-semibold tabular-nums text-[#172033]">
                {formatNumber(points[0].value)} hồ sơ (100%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="size-full rounded-full bg-[#2563EB]" />
            </div>
            <p className="text-[11px] text-slate-500">
              Hiện tại toàn bộ hồ sơ thuộc 1 phương thức xét tuyển.
            </p>
          </div>
        ) : (
          <div className="grid items-center gap-3 sm:grid-cols-12">
            <div className="h-[190px] w-full sm:col-span-6">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={points}
                    dataKey="value"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={46}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {points.map((p, idx) => (
                      <Cell key={p.label} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => {
                      const num = Number(value ?? 0)
                      const pct = total > 0 ? Math.round((num / total) * 100) : 0
                      return [`${formatNumber(num)} hồ sơ (${pct}%)`, 'Số lượng']
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2 text-xs sm:col-span-6">
              {points.map((p, idx) => {
                const pct = total > 0 ? Math.round((p.value / total) * 100) : 0
                return (
                  <li key={p.label} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                      />
                      <span className="truncate text-slate-700">{p.label}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#172033]">
                      {formatNumber(p.value)} ({pct}%)
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </Card>
  )
}

function AdmissionsAnalyticsRow({
  charts,
  datasetId,
  filters,
}: {
  charts: DashboardChart[]
  datasetId: number | null
  filters: Record<string, string>
}) {
  const majorChart = findAllowedChart(
    charts,
    MAJOR_CHART_KEYS,
    ['major_code', 'major_id'],
    /ngành|major/i
  )
  const methodChart = findAllowedChart(
    charts,
    METHOD_CHART_KEYS,
    ['admission_method_code', 'admission_method_id', 'method_code'],
    /phương thức|method/i
  )

  const needsFallback = !majorChart?.points.length || !methodChart?.points.length

  const fallbackApplications = useQuery({
    queryKey: ['admissions-dashboard-apps-breakdown', datasetId, filters],
    enabled: needsFallback,
    retry: false,
    queryFn: async () =>
      (
        await http.get<{ items: Record<string, unknown>[]; total: number }>(
          '/staff/business/admissions/applications',
          {
            params: {
              limit: 100,
              ...(datasetId ? { dataset_id: datasetId } : {}),
              ...filters,
            },
          }
        )
      )?.data ?? { items: [], total: 0 },
  })

  const fallbackMethods = useQuery({
    queryKey: ['admissions-dashboard-methods-lookup', datasetId],
    enabled: needsFallback && !methodChart?.points.length,
    retry: false,
    queryFn: async () =>
      (
        await http.get<{ items: Record<string, unknown>[] }>(
          '/staff/business/admissions/methods',
          {
            params: {
              limit: 100,
              ...(datasetId ? { dataset_id: datasetId } : {}),
            },
          }
        )
      )?.data?.items ?? [],
  })

  const canAggregateComplete =
    fallbackApplications.data != null &&
    fallbackApplications.data.total > 0 &&
    fallbackApplications.data.total <= 100 &&
    fallbackApplications.data.items.length === fallbackApplications.data.total

  const methodNameMap = new Map<string, string>()
  for (const m of fallbackMethods.data ?? []) {
    const id = strVal(m.admission_method_id)
    const code = strVal(m.method_code)
    const name = strVal(m.method_name) || strVal(m.admission_method_name) || code
    if (id && name) methodNameMap.set(id, name)
    if (code && name) methodNameMap.set(code, name)
  }

  let majorPoints: ChartPoint[] = (majorChart?.points ?? []).map((p) => ({
    label: p.label ?? 'Chưa phân loại',
    value: p.value,
  }))

  let methodPoints: ChartPoint[] = (methodChart?.points ?? []).map((p) => ({
    label: p.label ?? 'Khác',
    value: p.value,
  }))

  if (canAggregateComplete && fallbackApplications.data) {
    if (majorPoints.length === 0) {
      const counts = new Map<string, number>()
      for (const row of fallbackApplications.data.items) {
        const label = strVal(row.major_name) || strVal(row.major_code)
        if (label) counts.set(label, (counts.get(label) ?? 0) + 1)
      }
      majorPoints = Array.from(counts.entries())
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
    }

    if (methodPoints.length === 0) {
      const counts = new Map<string, number>()
      for (const row of fallbackApplications.data.items) {
        const methodId = strVal(row.admission_method_id)
        const methodCode = strVal(row.admission_method_code) || strVal(row.method_code)
        const label =
          strVal(row.admission_method_name) ||
          strVal(row.method_name) ||
          (methodId && methodNameMap.get(methodId)) ||
          (methodCode && methodNameMap.get(methodCode)) ||
          methodCode ||
          'Khác'
        counts.set(label, (counts.get(label) ?? 0) + 1)
      }
      methodPoints = Array.from(counts.entries())
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
    }
  }

  const isOverFallbackLimit =
    fallbackApplications.data != null && fallbackApplications.data.total > 100

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <CompactMajorBarChart
        points={majorPoints}
        overLimit={isOverFallbackLimit && !majorChart?.points.length}
      />
      <CompactMethodCard
        points={methodPoints}
        overLimit={isOverFallbackLimit && !methodChart?.points.length}
      />
    </div>
  )
}

function RecentAdmissionsImports() {
  const recent = useQuery({
    queryKey: ['staff-dashboard-recent', 'admissions'],
    queryFn: async () =>
      (
        await http.get<{ items: StaffFileDetail[] }>('/staff/files/admissions', {
          params: { limit: 3, descending: true },
        })
      ).data.items,
  })

  return (
    <Card
      title="Dữ liệu cập nhật gần đây"
      right={
        <Link
          href="/staff/files"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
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
      ) : recent.data.length > 0 ? (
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
                        href={`/staff/files/${file.job_id}`}
                        className="break-all font-medium text-[#BE123C] hover:underline"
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

export function AdmissionsDashboard() {
  const [filters, setFilters] = useState<Record<string, string>>({})

  const result = useQuery({
    queryKey: ['staff-dashboard', 'admissions', filters],
    queryFn: () => API_GetStaffDashboard('admissions', filters),
    placeholderData: (previous) => previous,
  })

  const dashboard = result.data

  function changeFilter(key: string, value: string) {
    setFilters((current) => {
      const updated = { ...current }
      if (value) updated[key] = value
      else delete updated[key]
      return updated
    })
  }

  const metrics = dashboard?.metrics ?? []

  const applicantsMetric = findMetric(
    metrics,
    (m, key, label) =>
      m.drilldown.entity === 'applicants' ||
      key.includes('applicant') ||
      (label.includes('thí sinh') && !label.includes('nhập học') && !label.includes('trúng tuyển'))
  )
  const applicationsMetric = findMetric(
    metrics,
    (m, key, label) =>
      (m.drilldown.entity === 'applications' &&
        !Object.keys(m.drilldown.params).some((p) => p === 'admission_status')) ||
      key === 'applications' ||
      key === 'total_applications' ||
      (label.includes('hồ sơ') &&
        !label.includes('chưa') &&
        !label.includes('đã có') &&
        !label.includes('trúng tuyển'))
  )
  const pendingMetric = findMetric(
    metrics,
    (m, key, label) =>
      m.drilldown.params.admission_status === 'APPLIED' ||
      key.includes('pending') ||
      label.includes('chưa có kết quả') ||
      label.includes('chờ xét tuyển')
  )
  const confirmedMetric = findMetric(
    metrics,
    (m, key, label) =>
      m.drilldown.entity === 'enrollment' ||
      key.includes('confirm') ||
      key.includes('enrollment') ||
      label.includes('xác nhận nhập học')
  )

  const acceptedMetric = findMetric(
    metrics,
    (m, key, label) =>
      m.drilldown.params.admission_status === 'ACCEPTED' ||
      key.includes('accepted') ||
      (label.includes('trúng tuyển') && !label.includes('không trúng tuyển'))
  )
  const rejectedMetric = findMetric(
    metrics,
    (m, key, label) =>
      m.drilldown.params.admission_status === 'REJECTED' ||
      key.includes('rejected') ||
      label.includes('không trúng tuyển')
  )
  const completedEnrollmentMetric = findMetric(
    metrics,
    (_, key, label) =>
      key.includes('completed_enrollment') ||
      key === 'enrolled_count' ||
      label.includes('hoàn tất nhập học')
  )
  const explicitDecidedMetric = findMetric(
    metrics,
    (_, key, label) =>
      key.includes('decided') || key.includes('graded') || label.includes('đã có kết quả')
  )

  const applicationsCount = isAvailableValue(applicationsMetric) ? applicationsMetric.value : null
  const pendingCount = isAvailableValue(pendingMetric) ? pendingMetric.value : null
  const acceptedCount = isAvailableValue(acceptedMetric) ? acceptedMetric.value : null
  const rejectedCount = isAvailableValue(rejectedMetric) ? rejectedMetric.value : null
  const confirmedCount = isAvailableValue(confirmedMetric) ? confirmedMetric.value : null

  const decidedCount = isAvailableValue(explicitDecidedMetric)
    ? explicitDecidedMetric.value
    : acceptedCount != null && rejectedCount != null
      ? acceptedCount + rejectedCount
      : applicationsCount != null && pendingCount != null
        ? Math.max(0, applicationsCount - pendingCount)
        : null

  const hasActiveFilters = Object.keys(filters).some((key) => key !== 'dataset_id')

  return (
    <div className="space-y-4">
      {/* Row 1: Compact Page Header & Filters */}
      <div className="space-y-3">
        <PageHeader
          icon={<LayoutDashboard />}
          title="Tổng quan tuyển sinh"
          subtitle="Theo dõi tình hình tuyển sinh và công việc cần xử lý"
          actions={
            <Link
              className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
              href="/staff/upload"
            >
              <Upload className="size-4" aria-hidden="true" />
              Nhập dữ liệu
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
                Nguồn tuyển sinh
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
                  onChange={(event) => changeFilter(key, event.target.value)}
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
            {hasActiveFilters && (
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
            {/* Row 2: 4 Primary KPI Cards */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <CompactKpiCard
                title="Tổng thí sinh"
                unitFallback="người"
                metric={applicantsMetric}
                icon={<Users className="size-4" />}
              />
              <CompactKpiCard
                title="Hồ sơ xét tuyển"
                unitFallback="hồ sơ"
                metric={applicationsMetric}
                icon={<Copy className="size-4" />}
              />
              <CompactKpiCard
                title="Hồ sơ chưa có kết quả"
                unitFallback="hồ sơ"
                metric={pendingMetric}
                icon={<ClipboardList className="size-4" />}
              />
              <CompactKpiCard
                title="Hồ sơ đã xác nhận nhập học"
                unitFallback="hồ sơ"
                metric={confirmedMetric}
                icon={<UserCheck className="size-4" />}
              />
            </div>

            {/* Row 3: Admission Progress + Action Required (Side-by-Side) */}
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <Card title="Tiến độ xét tuyển">
                  <div className="space-y-3 p-3.5">
                    <ProgressRow
                      label="Đã đăng ký"
                      unitTag="Hồ sơ"
                      value={applicationsCount}
                      denominator={applicationsCount}
                    />
                    <ProgressRow
                      label="Đã có kết quả cuối"
                      unitTag="Hồ sơ"
                      value={decidedCount}
                      denominator={applicationsCount}
                      barColor="bg-sky-600"
                    />
                    <ProgressRow
                      label="Trúng tuyển"
                      unitTag="Hồ sơ"
                      value={acceptedCount}
                      denominator={applicationsCount}
                      barColor="bg-emerald-600"
                    />
                    <ProgressRow
                      label="Hồ sơ đã xác nhận nhập học"
                      unitTag="Hồ sơ"
                      value={confirmedCount}
                      denominator={applicationsCount}
                      barColor="bg-teal-600"
                    />
                    {isAvailableValue(completedEnrollmentMetric) && (
                      <ProgressRow
                        label="Hoàn tất nhập học"
                        unitTag="Hồ sơ"
                        value={completedEnrollmentMetric.value}
                        denominator={confirmedCount ?? applicationsCount}
                        barColor="bg-indigo-600"
                      />
                    )}
                    {(pendingCount != null || rejectedCount != null) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        <span className="flex items-center gap-1.5">
                          <Info className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          {pendingCount != null && pendingCount > 0
                            ? `${formatNumber(pendingCount)} hồ sơ chưa có kết quả cuối.`
                            : 'Toàn bộ hồ sơ đã có kết quả cuối.'}
                          {rejectedCount != null &&
                            ` Không trúng tuyển: ${formatNumber(rejectedCount)}.`}
                        </span>
                        {pendingMetric && (
                          <Link
                            href={staffBusinessHref('admissions', pendingMetric.drilldown)}
                            className="font-semibold text-[#BE123C] hover:underline"
                          >
                            Xem chi tiết
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
              </div>
              <div className="lg:col-span-5">
                <CompactActionRequired checks={dashboard.checks} />
              </div>
            </div>

            {/* Row 4: Major & Method Charts (Side-by-Side) */}
            <AdmissionsAnalyticsRow
              charts={dashboard.charts}
              datasetId={dashboard.dataset_id}
              filters={filters}
            />

            {/* Row 5: Recent Imports (Full Width, 3 rows) */}
            <RecentAdmissionsImports />
          </div>
        )
      )}
    </div>
  )
}
