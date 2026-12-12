'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, ClipboardCheck, Clock, LayoutDashboard, ListChecks } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerCatalog } from '@/api/manager/catalog'
import {
  API_ManagerOverview,
  API_ManagerAnalytics,
  API_ManagerIssues,
  API_ManagerIssueStats,
  API_ManagerIssue,
} from '@/api/manager/reports'
import type {
  ManagerContext,
  AnalyticsFilters,
  IssueFilters,
  HRHeadcounts,
  ManagerMetric,
} from '@/api/manager/reports'
import { ChartCard } from '@/components/charts/chart-card'
import { ComparisonChart } from '@/components/charts/dashboard-charts'
import { DetailDrawer } from '@/components/page/detail-drawer'
import { filterBarClassName, filterControlClassName } from '@/components/page/filter-bar'
import { KpiCard, KpiCardGrid } from '@/components/page/kpi-card'
import { KpiItem, KpiStrip } from '@/components/page/kpi-strip'
import {
  PageHeader,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
  statusTone,
  formatDateTime,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'
import { formatIssueMessage } from '@/views/staff/staff-business-import'

import { ManagerGate, MetricList, Paging, label, number, sourceLocation } from './report-parts'

type Mode = 'overview' | 'issues'
type Domain = 'hr' | 'academic' | 'admissions'

const departmentCodes: Record<string, string> = { hr: 'PNS', academic: 'PDT', admissions: 'PTS' }
const size = 20
const importedHrEmployee = 'import_hr_employee_v1'
const polling = { refetchInterval: 15_000 } as const

const roleToDomain: Record<string, Domain> = {
  HR_MANAGER: 'hr',
  ACADEMIC_MANAGER: 'academic',
  ADMISSIONS_MANAGER: 'admissions',
}

interface DomainKpiConfig {
  label: string
  entity: string
  unit: string
  secondaryEntity?: string
  fallbackEntity?: string
  headcount?: keyof HRHeadcounts
}

const DOMAIN_KPIS: Record<Domain, DomainKpiConfig[]> = {
  hr: [
    {
      label: 'Nhân sự',
      entity: 'employee',
      unit: 'nhân sự',
      fallbackEntity: importedHrEmployee,
      headcount: 'employees',
    },
    { label: 'Phòng ban', entity: 'department', unit: 'đơn vị', headcount: 'departments' },
    { label: 'Phân công', entity: 'assignment', unit: 'lượt', headcount: 'assignments' },
    { label: 'Giảng viên', entity: 'lecturer', unit: 'giảng viên', headcount: 'lecturers' },
  ],
  academic: [
    { label: 'Sinh viên', entity: 'student', unit: 'sinh viên' },
    { label: 'Lớp học', entity: 'class', unit: 'lớp' },
    {
      label: 'Đăng ký học',
      entity: 'enrollment',
      unit: 'lượt',
      secondaryEntity: 'enrollment_grade',
    },
    { label: 'Học phần', entity: 'course', unit: 'học phần' },
  ],
  admissions: [
    { label: 'Hồ sơ tuyển sinh', entity: 'admission', unit: 'hồ sơ', secondaryEntity: 'applicant' },
    { label: 'Phương thức', entity: 'admission_method', unit: 'phương thức' },
    { label: 'Ngành xét tuyển', entity: 'major', unit: 'ngành' },
    { label: 'Đợt tuyển sinh', entity: 'admission_year', unit: 'đợt' },
  ],
}

function getKpiValue(items: ManagerMetric[], config: DomainKpiConfig, isPending: boolean): string {
  if (isPending) return '—'
  const matching = items.filter(
    (m) =>
      m.entity === config.entity || (config.secondaryEntity && m.entity === config.secondaryEntity)
  )
  const displayMetrics = matching.length
    ? matching
    : items.filter((m) => m.entity === config.fallbackEntity)
  if (displayMetrics.length > 0) {
    const total = displayMetrics.reduce((sum, m) => sum + (Number(m.value) || 0), 0)
    return number(total)
  }
  return '—'
}

export function ManagerReportsView({ mode = 'overview' }: { mode?: Mode }) {
  return (
    <ManagerGate>
      {(context) => (
        <ManagerWorkspace
          key={JSON.stringify([context.roles, context.departments])}
          context={context}
          mode={mode}
        />
      )}
    </ManagerGate>
  )
}

function ManagerWorkspace({ context, mode }: { context: ManagerContext; mode: Mode }) {
  const roleDomains = context.roles.map((r) => roleToDomain[r]).filter(Boolean) as Domain[]
  const available = context.domains.filter(
    (domain) =>
      roleDomains.includes(domain.domain as Domain) ||
      context.departments.some(
        (department) => department.department_code === departmentCodes[domain.domain]
      )
  )
  const initial =
    available.find((d) => roleDomains.includes(d.domain as Domain)) ??
    available.find((d) => d.domain === context.default_domain) ??
    available[0] ??
    context.domains[0]
  const [domain, setDomain] = useState<Domain>(
    (initial?.domain ?? roleDomains[0] ?? 'hr') as Domain
  )

  const pageTitle =
    mode === 'overview'
      ? domain === 'academic'
        ? 'Tổng quan Đào tạo'
        : `Tổng quan ${label(domain)}`
      : 'Vấn đề cần xử lý'

  const pageSubtitle =
    mode === 'overview'
      ? `${label(domain)} · Báo cáo tổng hợp số liệu trong phạm vi phòng phụ trách.`
      : 'Yêu cầu sửa dữ liệu lỗi: ai đang xử lý, yêu cầu nào đã sửa xong và chờ bạn xác minh.'

  return (
    <div className={mode === 'overview' ? 'space-y-4' : 'space-y-6'}>
      <PageHeader
        icon={<LayoutDashboard />}
        breadcrumb={['Quản lý đơn vị', label(domain)]}
        title={pageTitle}
        description={pageSubtitle}
        actions={
          available.length > 1 ? (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <span className="sr-only">Lĩnh vực</span>
              <select
                className={filterControlClassName}
                value={domain}
                onChange={(event) => setDomain(event.target.value as Domain)}
              >
                {available.map((item) => (
                  <option key={item.domain} value={item.domain}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : undefined
        }
      />

      <div key={domain}>
        {mode === 'overview' && <Overview domain={domain} userId={context.user_id} />}
        {mode === 'issues' && <Issues domain={domain} userId={context.user_id} />}
      </div>
    </div>
  )
}

function ageText(createdAt: string, now = Date.now()): string {
  const days = Math.floor((now - new Date(createdAt).getTime()) / 86_400_000)
  return days <= 0 ? 'hôm nay' : `${days} ngày`
}

export function issuesConclusion(stats: {
  total?: number | null
  assigned?: number | null
  pending_verification?: number | null
}): string {
  const pending = stats.pending_verification ?? 0
  const assigned = stats.assigned ?? 0
  if (!stats.total) return 'Chưa có yêu cầu sửa dữ liệu nào trong phạm vi phòng phụ trách.'
  if (pending)
    return `${number(pending)} yêu cầu đã sửa xong đang chờ bạn xác minh; nên xử lý những yêu cầu này trước.`
  if (assigned) return `Không có yêu cầu chờ xác minh; ${number(assigned)} yêu cầu đang được sửa.`
  return 'Tất cả yêu cầu đã được xác minh xong.'
}

function Overview({ domain, userId }: { domain: Domain; userId: number }) {
  const [page, setPage] = useState(0)
  const query = useQuery({
    queryKey: ['manager', 'overview', userId, domain, page],
    queryFn: () => API_ManagerOverview({ domain, limit: size, offset: page * size }),
    ...polling,
  })

  if (query.isPending) return <LoadingState />
  if (query.isError)
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, 'Không thể tải tổng quan.')}
        onRetry={() => void query.refetch()}
      />
    )

  const data = query.data
  const isPending = data.status === 'PENDING'

  return (
    <div className="space-y-4">
      <KpiStrip label="Chỉ số tổng quan">
        {DOMAIN_KPIS[domain].map((kpi) => {
          const headcount = kpi.headcount ? data.hr_headcounts?.[kpi.headcount] : undefined
          const value =
            headcount == null ? getKpiValue(data.kpis.items, kpi, isPending) : number(headcount)
          return (
            <KpiItem
              key={kpi.label}
              label={kpi.label}
              value={value}
              subtitle={value === '—' ? undefined : kpi.unit}
            />
          )
        })}
      </KpiStrip>

      {domain === 'hr' && data.hr_headcounts && (
        <p className="text-sm text-muted-foreground">
          Số liệu theo phạm vi Nhân sự. Mỗi nhân viên và giảng viên được đếm một lần.
        </p>
      )}

      <KpiStrip label="Vận hành dữ liệu phòng ban">
        <KpiItem label="Bộ dữ liệu quản lý" value={number(data.datasets)} />
        <KpiItem label="Yêu cầu cần xử lý" value={number(data.issues.assigned)} tone="warning" />
        <KpiItem label="Chờ xác minh" value={number(data.issues.pending_verification)} />
        <KpiItem label="Đã hoàn thành" value={number(data.issues.verified)} tone="success" />
      </KpiStrip>

      <Analytics domain={domain} userId={userId} />

      {/* Navigation Links and Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <Link
          href="/manager/quality-issues"
          className="text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline"
        >
          Theo dõi chất lượng dữ liệu
        </Link>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Tag tone={statusTone(data.status)}>{label(data.status)}</Tag>
          {data.last_updated_at && (
            <span>Cập nhật gần nhất {formatDateTime(data.last_updated_at)}</span>
          )}
        </div>
      </div>

      {/* Records Source List */}
      <Card
        title="Số bản ghi theo từng nguồn"
        subtitle="Mỗi nguồn được giữ riêng; không cộng thành số người duy nhất."
      >
        <MetricList items={data.kpis.items} />
        <Paging page={page} setPage={setPage} total={data.kpis.total} />
      </Card>
    </div>
  )
}

// Các biểu đồ cố định dùng phép nhóm Gold đã có; không cần API quản trị recipe.
const charts: Record<
  Domain,
  { entity: string; metric: string; title: string; fallbackEntity?: string }
> = {
  hr: {
    entity: 'employee',
    metric: 'record_count_by_employee_status',
    title: 'Nhân sự theo trạng thái',
    fallbackEntity: importedHrEmployee,
  },
  academic: {
    entity: 'student',
    metric: 'record_count_by_program_id',
    title: 'Sinh viên theo chương trình',
  },
  admissions: {
    entity: 'admission',
    metric: 'record_count_by_admission_status',
    title: 'Hồ sơ tuyển sinh theo trạng thái',
  },
}

function Analytics({ domain, userId }: { domain: Domain; userId: number }) {
  const [page, setPage] = useState(0)
  const chart = charts[domain]
  const params: AnalyticsFilters = {
    domain,
    entity: chart.entity,
    metric: chart.metric,
    limit: size,
    offset: page * size,
  }
  const query = useQuery({
    queryKey: ['manager', 'analytics', userId, params],
    queryFn: async () => {
      const result = await API_ManagerAnalytics(params)
      if (result.total === 0 && chart.fallbackEntity) {
        return API_ManagerAnalytics({ ...params, entity: chart.fallbackEntity })
      }
      return result
    },
    ...polling,
  })

  const items = query.data?.items ?? []
  const sameSource = items.every(
    (item) =>
      item.dataset_id === items[0]?.dataset_id &&
      item.scope === items[0]?.scope &&
      item.unit === items[0]?.unit
  )
  const points = items.map((item) => {
    const dim = Object.entries(item.dimensions)[0]
    return {
      label: dim ? `${label(dim[0])}: ${label(String(dim[1]))}` : 'Tổng số bản ghi',
      value: item.value,
    }
  })
  const canCompare =
    sameSource &&
    points.length > 1 &&
    points.length === new Set(points.map((point) => point.label)).size

  return (
    <ChartCard
      title={chart.title}
      subtitle="Số bản ghi theo từng nguồn"
      loading={query.isPending}
      onRetry={query.isError ? () => void query.refetch() : undefined}
      retrying={query.isFetching}
      empty={!items.length ? 'Chưa có dữ liệu biểu đồ' : undefined}
    >
      <div className="space-y-4">
        {canCompare && <ComparisonChart points={points} unit="bản ghi" />}
        <dl aria-label="Chi tiết nguồn" className="divide-y">
          {items.map((item, index) => (
            <div key={index} className="py-2.5">
              <dt className="break-words font-medium">{points[index]?.label}</dt>
              <dd className="shrink-0 font-semibold tabular-nums">{number(item.value)}</dd>
              <dd className="mt-1 break-words text-xs text-muted-foreground">
                {item.dataset_name} · Cập nhật {formatDateTime(item.finished_at)}
              </dd>
            </div>
          ))}
        </dl>
        <Paging page={page} setPage={setPage} total={query.data?.total ?? 0} />
      </div>
    </ChartCard>
  )
}

function Issues({ domain, userId }: { domain: Domain; userId: number }) {
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const [assigneeInput, setAssigneeInput] = useState('')
  const [selected, setSelected] = useState('')

  const [dataset, setDataset] = useState('')
  const datasets = useQuery({
    queryKey: ['manager', 'issue-datasets', userId, domain],
    queryFn: () => API_ManagerCatalog({ domain, limit: 100 }),
  })
  const assignee = assigneeInput.trim() || undefined

  const params: IssueFilters = {
    domain,
    status: status ? (status as 'ASSIGNED' | 'PENDING_VERIFICATION' | 'VERIFIED') : undefined,
    assignee,
    dataset_id: dataset ? Number(dataset) : undefined,
    limit: size,
    offset: page * size,
  }
  const query = useQuery({
    queryKey: ['manager', 'issues', userId, params],
    queryFn: () => API_ManagerIssues(params),
    ...polling,
  })
  const stats = useQuery({
    queryKey: ['manager', 'issue-stats', userId, domain, status, assignee, dataset],
    queryFn: () =>
      API_ManagerIssueStats({
        domain,
        status: params.status,
        assignee,
        dataset_id: params.dataset_id,
      }),
    ...polling,
  })
  const detail = useQuery({
    queryKey: ['manager', 'issue', userId, selected],
    queryFn: () => API_ManagerIssue(selected),
    enabled: Boolean(selected),
    ...polling,
  })

  const totalCount = stats.data?.total
  const assignedCount = stats.data?.assigned
  const pendingVerificationCount = stats.data?.pending_verification
  const verifiedCount = stats.data?.verified

  return (
    <div className="space-y-6">
      <KpiCardGrid label="Tình trạng yêu cầu" columns={4}>
        {(
          [
            {
              value: 'PENDING_VERIFICATION',
              label: 'Chờ bạn xác minh',
              count: pendingVerificationCount,
              icon: <ClipboardCheck className="size-4" />,
              accent: 'rose',
              tone: pendingVerificationCount ? 'bad' : 'neutral',
              context: pendingVerificationCount
                ? 'đã sửa xong, cần bạn kiểm tra lại'
                : 'không có yêu cầu nào chờ',
            },
            {
              value: 'ASSIGNED',
              label: 'Đang xử lý',
              count: assignedCount,
              icon: <Clock className="size-4" />,
              accent: 'amber',
              tone: assignedCount ? 'warn' : 'neutral',
              context: 'người phụ trách đang sửa dữ liệu',
            },
            {
              value: 'VERIFIED',
              label: 'Đã xác minh',
              count: verifiedCount,
              icon: <CheckCircle2 className="size-4" />,
              accent: 'green',
              tone: 'neutral',
              context: 'đã sửa và đã kiểm tra xong',
            },
            {
              value: '',
              label: 'Tất cả yêu cầu',
              count: totalCount,
              icon: <ListChecks className="size-4" />,
              accent: 'brand',
              tone: 'neutral',
              context: 'trong phạm vi phòng phụ trách',
            },
          ] as const
        ).map((card) => (
          <button
            key={card.label}
            type="button"
            aria-pressed={status === card.value}
            onClick={() => {
              setStatus(card.value)
              setPage(0)
              setSelected('')
            }}
            className={cn(
              'rounded-2xl text-left outline-none ring-[#BE123C] transition focus-visible:ring-2',
              status === card.value && 'ring-2'
            )}
          >
            <KpiCard
              label={card.label}
              icon={card.icon}
              accent={card.accent}
              tone={card.tone}
              loading={stats.isPending}
              value={card.count == null ? '—' : number(card.count)}
              context={card.context}
            />
          </button>
        ))}
      </KpiCardGrid>

      {stats.data && (
        <p className="text-sm text-slate-700" data-testid="issues-conclusion">
          {issuesConclusion(stats.data)}
        </p>
      )}

      <div className={filterBarClassName}>
        <select
          aria-label="Đợt nhập dữ liệu"
          value={dataset}
          className={filterControlClassName}
          onChange={(e) => {
            setDataset(e.target.value)
            setPage(0)
            setSelected('')
          }}
        >
          <option value="">Tất cả đợt nhập dữ liệu</option>
          {datasets.data?.items.map((item) => (
            <option key={item.dataset_id} value={item.dataset_id}>
              {item.dataset_name}
            </option>
          ))}
        </select>
        <input
          type="text"
          aria-label="Người phụ trách"
          placeholder="Tên tài khoản người phụ trách"
          maxLength={100}
          value={assigneeInput}
          onChange={(event) => {
            setAssigneeInput(event.target.value)
            setPage(0)
            setSelected('')
          }}
          className={`${filterControlClassName} w-40`}
        />
        <select
          aria-label="Lọc trạng thái yêu cầu"
          className={filterControlClassName}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(0)
            setSelected('')
          }}
        >
          <option value="">Tất cả trạng thái</option>
          {['ASSIGNED', 'PENDING_VERIFICATION', 'VERIFIED'].map((value) => (
            <option key={value} value={value}>
              {label(value)}
            </option>
          ))}
        </select>
      </div>

      {/* Issues Card */}
      <div className="shadow-xs rounded-xl border border-slate-200/90 bg-white p-5">
        <h2 className="mb-4 border-b border-slate-100 pb-4 text-base font-semibold text-slate-900">
          Danh sách yêu cầu
        </h2>

        {stats.isError && (
          <ErrorState
            message="Không thể tải số lượng yêu cầu."
            onRetry={() => void stats.refetch()}
          />
        )}

        {query.isPending ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState
            message={getApiErrorMessage(query.error, 'Không thể tải yêu cầu sửa.')}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <>
            {query.data.length === 0 ? (
              <EmptyState
                title="Không có yêu cầu xử lý dữ liệu lỗi"
                description="Hiện chưa có yêu cầu nào khớp bộ lọc trong phạm vi phòng ban của bạn."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {query.data.map((item) => (
                  <div
                    key={item.issue_id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 transition-colors hover:bg-slate-50/60"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.department_name ?? label(domain)}
                        {' · '}
                        {item.assignee_name ? (
                          `Phụ trách: ${item.assignee_name}`
                        ) : (
                          <span className="font-medium text-amber-700">Chưa phân công</span>
                        )}
                        {item.status !== 'VERIFIED' && item.created_at && (
                          <> · Mở {ageText(item.created_at)}</>
                        )}
                        {item.updated_at && <> · Cập nhật {formatDateTime(item.updated_at)}</>}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'rounded-full px-3 py-0.5 text-xs font-medium',
                          item.status === 'VERIFIED'
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : item.status === 'PENDING_VERIFICATION'
                              ? 'border border-amber-200 bg-amber-50 text-amber-700'
                              : 'border border-slate-200 bg-slate-100 text-slate-700'
                        )}
                      >
                        {label(item.status)}
                      </span>
                      <Button
                        onClick={() => setSelected(item.issue_id)}
                        className="shadow-xs rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Xem yêu cầu
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Paging
              page={page}
              setPage={setPage}
              total={stats.data?.total}
              count={query.data.length}
            />
          </>
        )}
      </div>

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected('')}
        title={detail.data?.title ?? 'Chi tiết yêu cầu'}
      >
        {detail.isPending ? (
          <LoadingState />
        ) : detail.isError ? (
          <ErrorState
            message={getApiErrorMessage(detail.error, 'Không thể tải chi tiết yêu cầu.')}
            onRetry={() => void detail.refetch()}
          />
        ) : detail.data ? (
          <div className="space-y-4 text-sm text-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{detail.data.title}</span>
              <span
                className={cn(
                  'shrink-0 rounded-full px-3 py-0.5 text-xs font-medium',
                  detail.data.status === 'VERIFIED'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : detail.data.status === 'PENDING_VERIFICATION'
                      ? 'border border-amber-200 bg-amber-50 text-amber-700'
                      : 'border border-slate-200 bg-slate-100 text-slate-700'
                )}
              >
                {label(detail.data.status)}
              </span>
            </div>
            <p className="text-slate-600">
              {detail.data.description || 'Không có mô tả chi tiết.'}
            </p>
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <p>
                <span className="font-medium text-slate-500">Phòng ban:</span>{' '}
                {detail.data.department_name}
              </p>
              <p>
                <span className="font-medium text-slate-500">Người phụ trách:</span>{' '}
                {detail.data.assignee_name ?? 'Chưa phân công'}
              </p>
              <p>
                <span className="font-medium text-slate-500">Ngày tạo:</span>{' '}
                {formatDateTime(detail.data.created_at)}
              </p>
              <p>
                <span className="font-medium text-slate-500">Cập nhật gần nhất:</span>{' '}
                {formatDateTime(detail.data.updated_at)}
              </p>
            </div>

            {/* Dữ liệu cần sửa (quarantine_records) theo PDF #11 */}
            <div className="border-t border-slate-200 pt-3">
              <h4 className="mb-2 font-semibold text-slate-900">
                Dữ liệu cần sửa ({number(detail.data.quarantine_records?.length ?? 0)})
              </h4>
              {detail.data.quarantine_records?.length ? (
                <div className="space-y-2">
                  {detail.data.quarantine_records.map((rec) => (
                    <div
                      key={rec.record_id}
                      className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {rec.entity ? label(rec.entity) : 'Dòng dữ liệu nguồn'}
                        </span>
                        <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[11px] text-amber-800">
                          {sourceLocation(rec.locator, rec.record_position)}
                        </span>
                      </div>
                      {rec.entity && (
                        <p className="text-[11px] text-slate-600">
                          Loại dữ liệu:{' '}
                          <strong className="text-slate-800">{label(rec.entity)}</strong>
                        </p>
                      )}
                      {rec.error_codes?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {rec.error_codes.map((code) => (
                            <span
                              key={code}
                              className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] text-rose-700"
                            >
                              {formatIssueMessage(code)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Chưa có dữ liệu cần sửa đi kèm.</p>
              )}
            </div>

            <div className="border-t border-slate-200 pt-3">
              <h4 className="mb-2 font-semibold text-slate-900">Lịch sử xử lý</h4>
              {detail.data.history?.length ? (
                <div className="space-y-2">
                  {detail.data.history.map((ev) => (
                    <div
                      key={ev.event_id}
                      className="shadow-xs rounded border border-slate-200 bg-white p-2.5 text-xs"
                    >
                      <p className="font-semibold text-primary">
                        {label(ev.to_status || ev.event_type)}
                      </p>
                      <p className="text-slate-500">{formatDateTime(ev.created_at)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Chưa có bản ghi lịch sử.</p>
              )}
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  )
}
