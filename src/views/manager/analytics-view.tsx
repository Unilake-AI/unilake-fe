'use client'

import { useEffect, useMemo, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { BarChart3, Search } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerCatalog } from '@/api/manager/catalog'
import { API_ManagerAnalysisOptions, API_ManagerAnalytics } from '@/api/manager/reports'
import type { AnalyticsFilters, ManagerContext } from '@/api/manager/reports'
import { chartBrand } from '@/components/charts/chart-format'
import { FilterForm, filterControlClassName } from '@/components/page/filter-bar'
import {
  PageHeader,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  formatDateTime,
} from '@/components/page/page-parts'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

import { BusinessStatisticsView } from './business-statistics-view'
import { ManagerGate, Paging, label, number } from './report-parts'

type Domain = 'hr' | 'academic' | 'admissions'

interface DomainEntityOption {
  entity: string
  label: string
  metrics: { id: string; label: string }[]
}

const FALLBACK_DOMAIN_OPTIONS: Record<Domain, DomainEntityOption[]> = {
  hr: [
    {
      entity: 'employee',
      label: 'Nhân sự',
      metrics: [
        { id: 'record_count_by_employee_status', label: 'Phân bổ theo trạng thái làm việc' },
        { id: 'record_count_by_title', label: 'Phân bổ theo chức danh' },
        { id: 'record_count_by_department_id', label: 'Theo phòng ban / đơn vị' },
        { id: 'record_count', label: 'Tổng số lượng nhân viên' },
      ],
    },
    {
      entity: 'assignment',
      label: 'Phân công',
      metrics: [
        { id: 'record_count_by_assignment_status', label: 'Theo trạng thái phân công' },
        { id: 'record_count', label: 'Tổng số bản ghi phân công' },
      ],
    },
  ],
  academic: [
    {
      entity: 'student',
      label: 'Sinh viên',
      metrics: [
        { id: 'record_count_by_program_id', label: 'Theo chương trình đào tạo' },
        { id: 'record_count_by_academic_status', label: 'Theo trạng thái đào tạo' },
        { id: 'record_count', label: 'Tổng số lượng sinh viên' },
      ],
    },
    {
      entity: 'course',
      label: 'Học phần',
      metrics: [
        { id: 'record_count_by_status', label: 'Theo trạng thái học phần' },
        { id: 'record_count', label: 'Tổng số học phần' },
      ],
    },
  ],
  admissions: [
    {
      entity: 'admission',
      label: 'Hồ sơ tuyển sinh',
      metrics: [
        { id: 'record_count_by_admission_status', label: 'Theo trạng thái trúng tuyển / nhập học' },
        { id: 'record_count_by_admission_method_id', label: 'Theo phương thức xét tuyển' },
        { id: 'record_count_by_major_id', label: 'Theo ngành đăng ký' },
        { id: 'record_count', label: 'Tổng số hồ sơ tuyển sinh' },
      ],
    },
  ],
}

export function ManagerAnalyticsView() {
  return <ManagerGate>{(context) => <AnalyticsWorkspace context={context} />}</ManagerGate>
}

function AnalyticsWorkspace({ context }: { context: ManagerContext }) {
  const defaultDomain = (context.default_domain ?? context.domains[0]?.domain ?? 'hr') as Domain
  const [domain, setDomain] = useState<Domain>(defaultDomain)
  const [reportSource, setReportSource] = useState<'published' | 'business'>('published')
  const [dataset, setDataset] = useState('')
  const [from, setFrom] = useState('')
  const [through, setThrough] = useState('')
  const invalidRange = Boolean(from && through && from > through)
  const datasets = useQuery({
    queryKey: ['manager', 'report-datasets', context.user_id, domain],
    queryFn: () => API_ManagerCatalog({ domain, limit: 100 }),
  })
  const [dimensionValueInput, setDimensionValueInput] = useState('')
  const [appliedDimensionValue, setAppliedDimensionValue] = useState('')

  const optionsQuery = useQuery({
    queryKey: ['manager', 'analysis-options', context.user_id, domain],
    queryFn: () => API_ManagerAnalysisOptions(domain),
    retry: false,
    staleTime: 60_000,
  })

  const entityOptions = useMemo<DomainEntityOption[]>(() => {
    const remote = optionsQuery.data?.filter((item) => !item.domain || item.domain === domain)
    if (remote && remote.length > 0) {
      return remote.map((item) => ({
        entity: item.entity,
        label: label(item.entity),
        metrics: item.metrics.map((m) => ({
          id: m.metric,
          label:
            m.name && m.name !== m.metric
              ? m.name
              : m.metric.startsWith('record_count_by_')
                ? `Số bản ghi theo ${label(m.metric.slice('record_count_by_'.length)).toLowerCase()}`
                : label(m.metric),
        })),
      }))
    }
    return FALLBACK_DOMAIN_OPTIONS[domain] ?? FALLBACK_DOMAIN_OPTIONS.hr
  }, [optionsQuery.data, domain])

  const [selectedEntity, setSelectedEntity] = useState(
    (FALLBACK_DOMAIN_OPTIONS[defaultDomain] ?? FALLBACK_DOMAIN_OPTIONS.hr)[0]?.entity ?? 'employee'
  )

  const currentEntityConfig =
    entityOptions.find((e) => e.entity === selectedEntity) ?? entityOptions[0]!

  const [selectedMetric, setSelectedMetric] = useState(
    currentEntityConfig.metrics[0]?.id ?? 'record_count_by_employee_status'
  )

  const effectiveEntity = currentEntityConfig.entity
  const effectiveMetric = currentEntityConfig.metrics.some((m) => m.id === selectedMetric)
    ? selectedMetric
    : (currentEntityConfig.metrics[0]?.id ?? 'record_count')
  const canFilterDimension = effectiveMetric.startsWith('record_count_by_')

  const [page, setPage] = useState(0)
  const pageSize = 20
  const dimensionValue = dimensionValueInput.trim()

  useEffect(() => {
    if (dimensionValue === appliedDimensionValue) return

    const timeout = window.setTimeout(() => {
      setAppliedDimensionValue(dimensionValue)
      setPage(0)
    }, 300)

    return () => window.clearTimeout(timeout)
  }, [dimensionValue, appliedDimensionValue])

  const params: AnalyticsFilters = {
    domain,
    dataset_id: dataset ? Number(dataset) : undefined,
    published_from: from || undefined,
    published_through: through || undefined,
    entity: effectiveEntity,
    metric: effectiveMetric,
    dimension_value: canFilterDimension ? appliedDimensionValue || undefined : undefined,
    limit: pageSize,
    offset: page * pageSize,
  }

  const query = useQuery({
    queryKey: ['manager', 'analytics', context.user_id, params],
    queryFn: () => API_ManagerAnalytics(params),
    enabled: !invalidRange && reportSource === 'published',
    refetchInterval: 15_000,
  })

  // Khi đổi entity thì đổi luôn metric đầu tiên tương ứng
  function handleEntityChange(newEntity: string) {
    setSelectedEntity(newEntity)
    const nextCfg = entityOptions.find((e) => e.entity === newEntity)
    if (nextCfg?.metrics[0]) {
      setSelectedMetric(nextCfg.metrics[0].id)
    }
    resetDimensionFilter()
  }

  function handleDomainChange(newDomain: Domain) {
    setDomain(newDomain)
    setDataset('')
    const nextEntityOpts = FALLBACK_DOMAIN_OPTIONS[newDomain] ?? []
    if (nextEntityOpts[0]) {
      setSelectedEntity(nextEntityOpts[0].entity)
      setSelectedMetric(nextEntityOpts[0].metrics[0]?.id ?? 'record_count')
    }
    resetDimensionFilter()
  }

  function resetDimensionFilter() {
    setDimensionValueInput('')
    setAppliedDimensionValue('')
    setPage(0)
  }

  const distinctDatasets = new Set(
    (query.data?.items ?? []).map((i) => i.dataset_name).filter(Boolean)
  )
  const hasMultipleDatasets = distinctDatasets.size > 1

  const chartData = (query.data?.items ?? []).map((item) => {
    const dim = Object.entries(item.dimensions)[0]
    const valLabel =
      dim && (dim[1] == null || dim[1] === '') ? 'Chưa xác định' : dim ? label(String(dim[1])) : ''
    const baseName = dim ? `${label(dim[0])}: ${valLabel}` : 'Tổng số dòng'
    const fullName =
      hasMultipleDatasets && item.dataset_name ? `${baseName} (${item.dataset_name})` : baseName
    const shortName = fullName.length > 26 ? `${fullName.slice(0, 24)}…` : fullName
    return {
      name: fullName,
      shortName,
      value: item.value,
      dataset: item.dataset_name,
      finishedAt: item.finished_at,
    }
  })

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<BarChart3 />}
        breadcrumb={['Quản lý đơn vị', 'Phân tích dữ liệu']}
        title={`Phân tích số liệu ${label(domain)}`}
        description="Khai thác chuyên sâu các biểu đồ thống kê theo cơ cấu, trạng thái và tỷ lệ phân bổ."
        actions={
          context.domains.length > 1 ? (
            <label className="min-w-0">
              <span className="sr-only">Lĩnh vực</span>
              <select
                className={filterControlClassName}
                value={domain}
                onChange={(e) => handleDomainChange(e.target.value as Domain)}
              >
                {context.domains.map((item) => (
                  <option key={item.domain} value={item.domain}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : undefined
        }
      />

      <div role="group" aria-label="Nguồn số liệu" className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          aria-pressed={reportSource === 'published'}
          onClick={() => setReportSource('published')}
        >
          Số liệu đã tổng hợp
        </Button>
        <Button
          variant="outline"
          aria-pressed={reportSource === 'business'}
          onClick={() => setReportSource('business')}
        >
          Dữ liệu nghiệp vụ
        </Button>
      </div>
      {reportSource === 'business' ? (
        <BusinessStatisticsView key={domain} domain={domain} userId={context.user_id} />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">
              Bộ dữ liệu
              <select
                className={filterControlClassName}
                value={dataset}
                onChange={(e) => {
                  setDataset(e.target.value)
                  setPage(0)
                }}
              >
                <option value="">Tất cả bộ dữ liệu</option>
                {datasets.data?.items.map((item) => (
                  <option key={item.dataset_id} value={item.dataset_id}>
                    {item.dataset_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Cập nhật từ ngày
              <input
                type="date"
                className={filterControlClassName}
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value)
                  setPage(0)
                }}
              />
            </label>
            <label className="grid gap-1 text-sm">
              Cập nhật đến ngày
              <input
                type="date"
                className={filterControlClassName}
                value={through}
                onChange={(e) => {
                  setThrough(e.target.value)
                  setPage(0)
                }}
              />
            </label>
          </div>
          {invalidRange && <p role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>}
          <div
            role="group"
            aria-label="Bộ lọc phân tích"
            className={cn(
              'grid max-w-4xl grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2',
              canFilterDimension && 'md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)_minmax(0,1fr)]'
            )}
          >
            {canFilterDimension && (
              <form
                className="relative col-span-2 min-w-0 md:col-span-1"
                onSubmit={(event) => {
                  event.preventDefault()
                  setAppliedDimensionValue(dimensionValue)
                  setPage(0)
                }}
              >
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Tìm theo giá trị"
                  placeholder="Tìm theo giá trị…"
                  value={dimensionValueInput}
                  onChange={(event) => setDimensionValueInput(event.target.value)}
                  className="bg-card pl-9"
                />
              </form>
            )}

            <select
              aria-label="Thực thể"
              value={effectiveEntity}
              onChange={(event) => handleEntityChange(event.target.value)}
              className={`${filterControlClassName} truncate`}
            >
              {entityOptions.map((opt) => (
                <option key={opt.entity} value={opt.entity}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Chỉ số"
              value={effectiveMetric}
              onChange={(event) => {
                setSelectedMetric(event.target.value)
                resetDimensionFilter()
              }}
              className={`${filterControlClassName} truncate`}
            >
              {currentEntityConfig.metrics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Main Content */}
          {invalidRange ? null : query.isPending ? (
            <LoadingState label="Đang tổng hợp số liệu phân tích…" />
          ) : query.isError ? (
            <ErrorState
              message={getApiErrorMessage(query.error, 'Không thể tải số liệu phân tích.')}
              onRetry={() => void query.refetch()}
            />
          ) : !query.data.items.length ? (
            <EmptyState
              title="Chưa có dữ liệu phân tích cho tiêu chí này"
              description="Chưa có số liệu tổng hợp khớp bộ lọc. Giá trị 0 chỉ hiển thị khi đã có kết quả thống kê."
            />
          ) : (
            <div className="space-y-6">
              {/* Primary Chart */}
              <Card
                title="Phân bổ số lượng"
                subtitle={`${label(effectiveEntity)} theo ${(currentEntityConfig.metrics.find((m) => m.id === effectiveMetric)?.label ?? label(effectiveMetric)).toLowerCase()}`}
              >
                <div className="h-80 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 10, right: 16, left: -10, bottom: 30 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis
                        dataKey="shortName"
                        stroke="#94a3b8"
                        tick={{ fill: '#64748b', fontSize: 11 }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                      />
                      <YAxis stroke="#94a3b8" tick={{ fill: '#64748b', fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          color: '#0f172a',
                          borderRadius: '0.5rem',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                        labelFormatter={(name) =>
                          chartData.find((item) => item.shortName === name)?.name ??
                          (typeof name === 'string' ? name : '')
                        }
                        formatter={(val) => [number(Number(val)), 'Số lượng']}
                      />
                      <Bar dataKey="value" fill={chartBrand.primary} radius={[4, 4, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Detailed Progress Table */}
              <Card
                title="Chi tiết từng nhóm chỉ số"
                subtitle="Mỗi nguồn được giữ riêng; không cộng dồn thành số lượng người duy nhất."
              >
                <div className="divide-y divide-slate-100">
                  {query.data.items.map((item) => {
                    const max = Math.max(...query.data.items.map((m) => m.value), 1)
                    const dim = Object.entries(item.dimensions)[0]
                    const dimLabel = dim ? `${label(dim[0])}: ${label(String(dim[1]))}` : 'Khác'
                    const pct = ((item.value / max) * 100).toFixed(1)
                    return (
                      <div
                        key={JSON.stringify([item.scope, item.dimensions, item.value])}
                        className="py-3.5 transition-colors hover:bg-slate-50/60"
                      >
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-slate-800">{dimLabel}</span>
                          <span className="font-bold tabular-nums text-primary">
                            {number(item.value)} bản ghi
                          </span>
                        </div>

                        <div aria-hidden="true" className="mt-2 h-2 rounded-full bg-slate-100">
                          <div
                            className="h-2 rounded-full bg-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between text-xs text-slate-500">
                          <span>Bộ dữ liệu: {item.dataset_name}</span>
                          <span>Cập nhật: {formatDateTime(item.finished_at)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <Paging page={page} setPage={setPage} total={query.data.total} />
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  )
}
