'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { BarChart3, Clock, Filter, Info, Sparkles, Table as TableIcon } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ViewerDatasetDetail,
  API_ViewerDatasets,
  API_ViewerDomainAnalytics,
  API_ViewerDomainOverview,
} from '@/api/viewer'
import type { ViewerContext } from '@/api/viewer'
import { DetailDrawer } from '@/components/page/detail-drawer'
import { FilterForm, filterControlClassName } from '@/components/page/filter-bar'
import {
  PageHeader,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
  formatDateTime,
} from '@/components/page/page-parts'
import { useDomain } from '@/hooks/use-domain'
import { cn } from '@/lib/utils'
import { label } from '@/views/manager/report-parts'

import { viewerDatasetLabel, viewerEntityLabel } from './viewer-business-labels'
import {
  DomainStatusBadge,
  ViewerGate,
  ViewerPaging,
  labelDomain,
  numberFormat,
} from './viewer-parts'

type DomainCode = 'academic' | 'hr' | 'admissions'

function dashboardDomain(value: string | null): DomainCode | null {
  return value === 'academic' || value === 'admissions' || value === 'hr' ? value : null
}

const DOMAIN_CONFIG: Record<
  DomainCode,
  {
    title: string
    entities: { entity: string; label: string }[]
    metrics: { id: string; label: string }[]
  }
> = {
  academic: {
    title: 'Phân hệ Đào tạo',
    entities: [
      { entity: 'student', label: 'Sinh viên' },
      { entity: 'course', label: 'Học phần' },
      { entity: 'class', label: 'Lớp học phần' },
    ],
    metrics: [
      { id: 'record_count', label: 'Tổng số bản ghi' },
      { id: 'record_count_by_program_id', label: 'Theo chương trình đào tạo' },
      { id: 'record_count_by_student_status', label: 'Theo tình trạng học tập' },
      { id: 'record_count_by_academic_year', label: 'Theo năm học' },
    ],
  },
  hr: {
    title: 'Phân hệ Nhân sự',
    entities: [
      { entity: 'employee', label: 'Nhân sự' },
      { entity: 'assignment', label: 'Phân công công tác' },
      { entity: 'department', label: 'Phòng ban / Đơn vị' },
    ],
    metrics: [
      { id: 'record_count', label: 'Tổng số bản ghi' },
      { id: 'record_count_by_employee_status', label: 'Theo trạng thái công tác' },
      { id: 'record_count_by_department_id', label: 'Theo đơn vị công tác' },
      { id: 'record_count_by_position_id', label: 'Theo chức vụ' },
    ],
  },
  admissions: {
    title: 'Phân hệ Tuyển sinh',
    entities: [
      { entity: 'admission', label: 'Hồ sơ tuyển sinh' },
      { entity: 'applicant', label: 'Thí sinh' },
    ],
    metrics: [
      { id: 'record_count', label: 'Tổng số bản ghi' },
      { id: 'record_count_by_admission_status', label: 'Theo trạng thái hồ sơ' },
      { id: 'record_count_by_admission_method_id', label: 'Theo phương thức xét tuyển' },
      { id: 'record_count_by_major_id', label: 'Theo ngành đăng ký' },
    ],
  },
}

export function ViewerDomainsView() {
  return <ViewerGate>{(context) => <ViewerDomainsWorkspace context={context} />}</ViewerGate>
}

function ViewerDomainsWorkspace({ context: _context }: { context: ViewerContext }) {
  const { domain, setDomain } = useDomain()
  const searchParams = useSearchParams()
  const requestedDomain = dashboardDomain(searchParams.get('domain'))
  const globalDomain = dashboardDomain(domain.code)
  const [selectedDomain, setSelectedDomain] = useState<DomainCode>(
    requestedDomain ?? globalDomain ?? 'academic'
  )
  const previousRequestedDomain = useRef<DomainCode | null>(null)
  const previousGlobalDomain = useRef(globalDomain)

  const cfg = DOMAIN_CONFIG[selectedDomain]

  // Filter states for analytics
  const [selectedEntity, setSelectedEntity] = useState<string>('')
  const [selectedMetric, setSelectedMetric] = useState<string>('record_count')
  const [dimensionValueInput, setDimensionValueInput] = useState('')
  const [dimensionValue, setDimensionValue] = useState<string>('')
  const [analyticsPage, setAnalyticsPage] = useState<number>(0)
  const analyticsPageSize = 20

  // Filter states for datasets
  const [datasetPage, setDatasetPage] = useState<number>(0)
  const [inspectDatasetId, setInspectDatasetId] = useState<number | null>(null)
  const datasetPageSize = 10

  // When domain changes, reset entity/metric
  const handleDomainChange = useCallback(
    (newDomain: DomainCode, updateGlobal = true) => {
      setSelectedDomain(newDomain)
      if (updateGlobal) {
        setDomain(newDomain)
      }
      setSelectedEntity('')
      setSelectedMetric('record_count')
      setDimensionValueInput('')
      setDimensionValue('')
      setAnalyticsPage(0)
      setDatasetPage(0)
    },
    [setDomain]
  )

  useEffect(() => {
    const locationChanged = previousRequestedDomain.current !== requestedDomain
    const domainChanged = previousGlobalDomain.current !== globalDomain
    previousRequestedDomain.current = requestedDomain
    previousGlobalDomain.current = globalDomain

    if (locationChanged && requestedDomain) {
      handleDomainChange(requestedDomain)
    } else if (domainChanged && globalDomain && globalDomain !== selectedDomain) {
      handleDomainChange(globalDomain, false)
    }
  }, [globalDomain, requestedDomain, selectedDomain, handleDomainChange])

  // 1. Overview per domain
  const domainOverviewQuery = useQuery({
    queryKey: ['viewer', 'domains', selectedDomain, 'overview'],
    queryFn: () => API_ViewerDomainOverview(selectedDomain),
    refetchInterval: 15_000,
  })

  // 2. Analytics per domain
  const analyticsQuery = useQuery({
    queryKey: [
      'viewer',
      'domains',
      selectedDomain,
      'analytics',
      selectedEntity,
      selectedMetric,
      dimensionValue,
      analyticsPage,
    ],
    queryFn: () =>
      API_ViewerDomainAnalytics(selectedDomain, {
        entity: selectedEntity || undefined,
        metric: selectedMetric || undefined,
        dimension_value: dimensionValue || undefined,
        limit: analyticsPageSize,
        offset: analyticsPage * analyticsPageSize,
      }),
    refetchInterval: 15_000,
  })

  // 3. Datasets per domain
  const datasetsQuery = useQuery({
    queryKey: ['viewer', 'datasets', selectedDomain, datasetPage],
    queryFn: () =>
      API_ViewerDatasets({
        domain: selectedDomain,
        limit: datasetPageSize,
        offset: datasetPage * datasetPageSize,
      }),
    refetchInterval: 15_000,
  })

  // 4. Dataset detail drawer
  const datasetDetailQuery = useQuery({
    queryKey: ['viewer', 'dataset', inspectDatasetId],
    queryFn: () => API_ViewerDatasetDetail(inspectDatasetId!),
    enabled: inspectDatasetId !== null,
  })

  const domainOverview = domainOverviewQuery.data
  const metrics = [...new Set(['record_count', ...(domainOverview?.published_metrics ?? [])])].map(
    (id) => ({
      id,
      label: cfg.metrics.find((entry) => entry.id === id)?.label ?? 'Chỉ số chưa có tên diễn giải',
    })
  )
  const entities = (domainOverview?.published_entities ?? []).map((entity) => ({
    entity,
    label:
      cfg.entities.find((entry) => entry.entity === entity)?.label ?? viewerEntityLabel(entity),
  }))

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<BarChart3 />}
        breadcrumb={['Điều hành', 'Dashboard theo phân hệ', labelDomain(selectedDomain)]}
        title={`Phân tích dữ liệu ${labelDomain(selectedDomain)}`}
        description="Khai thác và giám sát các chỉ số Gold, metadata bộ dữ liệu và tiến độ xử lý dữ liệu."
      />

      {/* Domain Navigation Tabs */}
      <div className="flex border-b border-slate-200">
        {(['academic', 'hr', 'admissions'] as const).map((dom) => {
          const isActive = selectedDomain === dom
          return (
            <button
              key={dom}
              type="button"
              onClick={() => handleDomainChange(dom)}
              className={cn(
                'relative px-5 py-3 text-sm font-semibold transition-colors',
                isActive
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-slate-500 hover:text-slate-900'
              )}
            >
              {labelDomain(dom)}
            </button>
          )
        })}
      </div>

      {/* Domain Overview Card */}
      {domainOverviewQuery.isPending ? (
        <LoadingState label="Đang tải thông tin phân hệ…" />
      ) : domainOverviewQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(
            domainOverviewQuery.error,
            'Không thể tải tổng quan phân hệ.'
          )}
          onRetry={() => void domainOverviewQuery.refetch()}
        />
      ) : domainOverview ? (
        <div className="space-y-4">
          <div className="shadow-xs flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="text-lg font-bold text-slate-900">{cfg.title}</span>
                <DomainStatusBadge status={domainOverview.status} />
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Clock className="size-3.5 text-slate-400" />
                <span>
                  {domainOverview.last_published_at
                    ? `Công bố Gold gần nhất: ${formatDateTime(domainOverview.last_published_at)}`
                    : 'Chưa có mốc công bố Gold'}
                </span>
              </div>
            </div>

            {/* Highlight Metric nếu có */}
            {domainOverview.highlight_metric && (
              <div className="flex items-center gap-3 rounded-lg border border-emerald-100 bg-emerald-50/70 px-4 py-2.5">
                <Sparkles className="size-5 text-emerald-600" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
                    Chỉ số nổi bật ({viewerEntityLabel(domainOverview.highlight_metric.entity)})
                  </p>
                  <p className="text-xl font-bold tabular-nums text-emerald-900">
                    {numberFormat(domainOverview.highlight_metric.value)}{' '}
                    <span className="text-xs font-normal text-emerald-700">bản ghi</span>
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Thông báo trạng thái nếu không READY */}
          {domainOverview.message && domainOverview.status !== 'READY' && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-800">
              <Info className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <div>
                <span className="font-semibold">Thông tin tiến độ: </span>
                <span>{domainOverview.message}</span>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Analytics Section */}
      <Card
        title={`Thống kê chỉ số Gold (${labelDomain(selectedDomain)})`}
        subtitle="Dữ liệu tổng hợp từ các pipeline Gold hiện hành."
      >
        {/* Filter Controls */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Entity selector */}
            <div className="flex items-center gap-1.5 text-xs text-slate-700">
              <Filter className="size-3.5 text-slate-400" />
              <span>Thực thể:</span>
              <select
                className="shadow-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Thực thể"
                value={selectedEntity}
                onChange={(e) => {
                  setSelectedEntity(e.target.value)
                  setAnalyticsPage(0)
                }}
              >
                <option value="">Tất cả thực thể</option>
                {entities.map((item) => (
                  <option key={item.entity} value={item.entity}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Metric selector */}
            <div className="flex items-center gap-1.5 text-xs text-slate-700">
              <span>Chỉ số:</span>
              <select
                className="shadow-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Chỉ số"
                value={selectedMetric}
                onChange={(e) => {
                  setSelectedMetric(e.target.value)
                  setDimensionValueInput('')
                  setDimensionValue('')
                  setAnalyticsPage(0)
                }}
              >
                {metrics.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Dimension value filter (nếu metric có _by_) */}
            {selectedMetric.includes('_by_') && (
              <FilterForm
                autoSubmit={false}
                onSubmit={() => {
                  setDimensionValue(dimensionValueInput.trim())
                  setAnalyticsPage(0)
                }}
              >
                <label className="flex min-w-0 items-center gap-1.5 text-xs text-slate-700">
                  <span>Nhóm</span>
                  <input
                    type="search"
                    placeholder="Lọc theo giá trị nhóm…"
                    value={dimensionValueInput}
                    onChange={(e) => setDimensionValueInput(e.target.value)}
                    className={filterControlClassName}
                  />
                </label>
              </FilterForm>
            )}
          </div>
        </div>

        {/* Analytics Query Results */}
        {analyticsQuery.isPending ? (
          <LoadingState label="Đang tải số liệu thống kê Gold…" />
        ) : analyticsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(analyticsQuery.error, 'Không thể tải thống kê Gold.')}
            onRetry={() => void analyticsQuery.refetch()}
          />
        ) : !analyticsQuery.data?.items.length ? (
          <EmptyState
            title={
              domainOverview && domainOverview.sources.current === 0
                ? 'Chưa công bố dữ liệu Gold'
                : 'Không có chỉ số phù hợp'
            }
            description={
              domainOverview && domainOverview.sources.current === 0
                ? 'Chỉ số sẽ xuất hiện sau khi phân hệ công bố dữ liệu.'
                : 'Hãy xem lại bộ lọc thực thể và chỉ số.'
            }
          />
        ) : (
          <div className="space-y-6">
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-96 text-left text-sm">
                <thead className="border-b bg-muted/60 text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Bộ dữ liệu
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Chỉ số
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      Giá trị
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {analyticsQuery.data.items.map((item, index) => {
                    const metric = metrics.find(({ id }) => id === item.metric)?.label
                    const dimensions = Object.entries(item.dimensions).filter(
                      ([key, value]) =>
                        !/(?:^|_)(?:id|uuid|code)$/.test(key) &&
                        ((typeof value === 'number' && Number.isFinite(value)) ||
                          (typeof value === 'string' &&
                            !/[_{}[\]]/.test(value) &&
                            !/^[0-9a-f-]{36}$/i.test(value)))
                    )
                    return (
                      <tr key={index} className="align-top hover:bg-muted/40">
                        <th scope="row" className="px-3 py-2 font-medium">
                          {viewerDatasetLabel(item.dataset_name, item.entity)}
                          <p className="text-xs font-normal text-muted-foreground">
                            {viewerEntityLabel(item.entity)}
                          </p>
                        </th>
                        <td className="px-3 py-2">
                          {metric ?? 'Chỉ số chưa có tên diễn giải'}
                          {dimensions.map(([name, value]) => (
                            <p
                              key={name}
                              className="mt-0.5 break-words text-xs text-muted-foreground"
                            >
                              {label(name)} ·{' '}
                              {typeof value === 'number'
                                ? numberFormat(value)
                                : label(String(value))}
                            </p>
                          ))}
                          <details className="mt-1 text-xs text-muted-foreground">
                            <summary className="cursor-pointer text-primary">
                              Thông tin nguồn
                            </summary>
                            <dl className="mt-1 max-w-64 space-y-1 break-words">
                              <div>
                                <dt className="inline font-medium">Nguồn · </dt>
                                <dd className="inline">{item.dataset_name}</dd>
                              </div>
                              <div>
                                <dt className="inline font-medium">Phạm vi · </dt>
                                <dd className="inline">{item.scope}</dd>
                              </div>
                              <div>
                                <dt className="inline font-medium">Thực thể · </dt>
                                <dd className="inline">{item.entity}</dd>
                              </div>
                              <div>
                                <dt className="inline font-medium">Chỉ số · </dt>
                                <dd className="inline">{item.metric}</dd>
                              </div>
                              {Object.entries(item.dimensions).map(([name, value]) => (
                                <div key={name}>
                                  <dt className="inline font-medium">{name} · </dt>
                                  <dd className="inline">
                                    {typeof value === 'number'
                                      ? numberFormat(value)
                                      : typeof value === 'string'
                                        ? value
                                        : '—'}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          <span>{numberFormat(item.value)}</span>
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            {!item.unit || item.unit === 'records' ? 'bản ghi' : item.unit}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <ViewerPaging
              page={analyticsPage}
              setPage={setAnalyticsPage}
              total={analyticsQuery.data.total}
              limit={analyticsPageSize}
            />
          </div>
        )}
      </Card>

      {/* Datasets Metadata Section */}
      <Card
        title={`Danh mục bộ dữ liệu (${labelDomain(selectedDomain)})`}
        subtitle="Danh sách các bộ dữ liệu đang hoạt động thuộc phân hệ này."
      >
        {datasetsQuery.isPending ? (
          <LoadingState label="Đang tải danh sách bộ dữ liệu…" />
        ) : datasetsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(datasetsQuery.error, 'Không thể tải bộ dữ liệu.')}
            onRetry={() => void datasetsQuery.refetch()}
          />
        ) : !datasetsQuery.data?.items.length ? (
          <EmptyState
            title="Chưa có bộ dữ liệu"
            description="Phân hệ này chưa có bộ dữ liệu nào đang hoạt động."
          />
        ) : (
          <div className="space-y-3">
            <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-100">
              {datasetsQuery.data.items.map((ds) => (
                <div
                  key={ds.dataset_id}
                  className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 transition-colors hover:bg-slate-50/70"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{ds.dataset_name}</span>
                      <Tag tone={ds.last_published_at ? 'emerald' : 'slate'}>
                        {ds.last_published_at ? 'Đã công bố Gold' : 'Chưa công bố Gold'}
                      </Tag>
                    </div>
                    <p className="text-xs text-slate-600">
                      {ds.description || 'Chưa có mô tả chi tiết cho bộ dữ liệu này.'}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>Tầng dữ liệu: {ds.layer}</span>
                      {ds.updated_at && (
                        <>
                          <span>·</span>
                          <span>Cập nhật: {formatDateTime(ds.updated_at)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <Button
                    onClick={() => setInspectDatasetId(ds.dataset_id)}
                    className="shadow-2xs flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <TableIcon className="size-3.5 text-slate-500" />
                    <span>Xem bảng & cột</span>
                  </Button>
                </div>
              ))}
            </div>

            <ViewerPaging
              page={datasetPage}
              setPage={setDatasetPage}
              total={datasetsQuery.data.total}
              limit={datasetPageSize}
            />
          </div>
        )}
      </Card>

      {/* Dataset Detail Drawer */}
      <DetailDrawer
        open={inspectDatasetId !== null}
        onClose={() => setInspectDatasetId(null)}
        title={datasetDetailQuery.data?.dataset_name ?? 'Chi tiết cấu trúc bộ dữ liệu'}
      >
        {datasetDetailQuery.isPending ? (
          <LoadingState label="Đang đọc cấu trúc bảng và cột…" />
        ) : datasetDetailQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(
              datasetDetailQuery.error,
              'Không thể tải chi tiết bộ dữ liệu.'
            )}
            onRetry={() => void datasetDetailQuery.refetch()}
          />
        ) : datasetDetailQuery.data ? (
          <div className="space-y-6 text-sm text-slate-800">
            <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <p>
                <span className="font-semibold text-slate-600">Mã bộ dữ liệu:</span>{' '}
                {datasetDetailQuery.data.dataset_code}
              </p>
              <p>
                <span className="font-semibold text-slate-600">Phân hệ:</span>{' '}
                {labelDomain(datasetDetailQuery.data.domain)}
              </p>
              <p>
                <span className="font-semibold text-slate-600">Tầng dữ liệu:</span>{' '}
                {datasetDetailQuery.data.layer}
              </p>
              {datasetDetailQuery.data.description && (
                <p>
                  <span className="font-semibold text-slate-600">Mô tả:</span>{' '}
                  {datasetDetailQuery.data.description}
                </p>
              )}
            </div>

            {/* Tables and columns list */}
            <div>
              <h3 className="mb-3 font-bold text-slate-900">Cấu trúc các bảng dữ liệu</h3>
              {!datasetDetailQuery.data.tables?.length ? (
                <p className="text-xs text-slate-400">Chưa có thông tin bảng cho bộ dữ liệu này.</p>
              ) : (
                <div className="space-y-4">
                  {datasetDetailQuery.data.tables.map((table) => (
                    <div
                      key={table.name}
                      className="shadow-2xs overflow-hidden rounded-lg border border-slate-200 bg-white"
                    >
                      <div className="border-b border-slate-100 bg-slate-50 px-3.5 py-2">
                        <span className="font-mono text-xs font-semibold text-slate-800">
                          {table.name}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {table.columns.map((col) => (
                          <div
                            key={col.name}
                            className="flex items-center justify-between px-3.5 py-2 text-xs"
                          >
                            <div>
                              <span className="font-mono font-medium text-slate-800">
                                {col.name}
                              </span>
                              {col.description && (
                                <p className="text-2xs text-slate-400">{col.description}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-2xs rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600">
                                {col.data_type}
                              </span>
                              {col.nullable && (
                                <span className="text-2xs text-slate-400">nullable</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  )
}
