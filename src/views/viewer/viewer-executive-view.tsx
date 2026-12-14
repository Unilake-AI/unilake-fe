'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Award,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  GraduationCap,
  Hourglass,
  LayoutDashboard,
  Percent,
  PenLine,
  Scale,
  School,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react'


import {
  API_ViewerExecutiveAcademic,
  API_ViewerExecutiveAdmissions,
  API_ViewerExecutiveAlerts,
  API_ViewerExecutiveOverview,
  API_ViewerExecutiveWorkforce,
  findExecutiveChart,
  findExecutiveTable,
} from '@/api/viewer/executive'
import type {
  ExecutiveAlert,
  ExecutiveDashboard,
  ExecutiveDomain,
  ExecutiveKpi,
} from '@/api/viewer/executive'
import { HrChartCard } from '@/components/charts/hr-chart-card'
import { HrKpiItem } from '@/components/charts/hr-kpi-item'
import { HrTableCard } from '@/components/charts/hr-table-card'
import { KpiStripSkeleton } from '@/components/page/kpi-strip'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatDateTime,
} from '@/components/page/page-parts'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { StatusTone } from '@/types/page/page-parts'

import { ViewerOverviewWorkspace } from './viewer-overview-view'
import { ViewerGate } from './viewer-parts'

import type { LucideIcon } from 'lucide-react'

type TabValue = 'admissions' | 'academic' | 'workforce' | 'data'

const DOMAIN_LABELS: Record<ExecutiveDomain, string> = {
  academic: 'Đào tạo',
  admissions: 'Tuyển sinh',
  hr: 'Nhân sự',
  university: 'Toàn trường',
  data: 'Dữ liệu',
}
const DOMAIN_TAB: Record<ExecutiveDomain, TabValue> = {
  academic: 'academic',
  admissions: 'admissions',
  hr: 'workforce',
  university: 'workforce',
  data: 'data',
}
const SEVERITY: Record<ExecutiveAlert['severity'], { label: string; tone: StatusTone }> = {
  high: { label: 'Cao', tone: 'rose' },
  medium: { label: 'Trung bình', tone: 'amber' },
  low: { label: 'Thấp', tone: 'slate' },
}
const KPI_GROUPS: { title: string; domains: ExecutiveDomain[] }[] = [
  { title: 'Đào tạo', domains: ['academic'] },
  { title: 'Tuyển sinh', domains: ['admissions'] },
  { title: 'Nhân sự', domains: ['hr'] },
  { title: 'Toàn trường', domains: ['university', 'data'] },
]

function chartState(query: {
  isPending: boolean
  isError: boolean
  isFetching: boolean
  refetch: () => unknown
}) {
  return {
    loading: query.isPending,
    onRetry: query.isError ? () => void query.refetch() : undefined,
    retrying: query.isFetching,
  }
}

const KPI_ICONS: Record<string, LucideIcon> = {
  active_students: GraduationCap,
  unique_students: Users,
  total_programs: School,
  pass_rate: BookOpenCheck,
  grade_completion_rate: PenLine,
  lecturer_assignment_rate: ClipboardCheck,
  total_applications: FileText,
  unique_applicants: UsersRound,
  admitted_count: UserCheck,
  acceptance_rate: Percent,
  confirmation_rate: CheckCircle2,
  converted_students: UserPlus,
  active_employees: Users,
  active_lecturers: GraduationCap,
  doctor_rate: Award,
  professor_rate: Award,
  teaching_rate: BookOpen,
  average_age: Hourglass,
  over_55_rate: Hourglass,
  student_lecturer_ratio: Scale,
  published_sources: Database,
}

// Số cột theo số ô để hàng nào cũng đầy (không lộ khoảng trống ở hàng cuối).
const GRID_COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-1 sm:grid-cols-5',
  6: 'grid-cols-2 lg:grid-cols-3',
  8: 'grid-cols-2 lg:grid-cols-4',
}

function KpiGrid({ kpis, loading }: { kpis: ExecutiveKpi[]; loading: boolean }) {
  if (loading) return <KpiStripSkeleton label="Đang tải chỉ số" />
  const columns = GRID_COLUMNS[kpis.length] ?? 'grid-cols-2 lg:grid-cols-4'
  return (
    <div className={`grid gap-px overflow-hidden rounded-lg border bg-border ${columns}`}>
      {kpis.map((kpi) => {
        const Icon = KPI_ICONS[kpi.key]
        return (
          <HrKpiItem
            key={kpi.key}
            kpi={kpi}
            icon={Icon ? <Icon className="size-4" /> : undefined}
          />
        )
      })}
    </div>
  )
}

function OverviewKpis({ onOpen }: { onOpen: (tab: TabValue) => void }) {
  const overview = useQuery({
    queryKey: ['viewer', 'executive', 'overview'],
    queryFn: API_ViewerExecutiveOverview,
  })
  if (overview.isError) {
    return (
      <ErrorState
        message="Không tải được chỉ số toàn trường."
        onRetry={() => void overview.refetch()}
        retrying={overview.isFetching}
      />
    )
  }
  return (
    <div className="grid gap-3 xl:grid-cols-2">
      {KPI_GROUPS.map((group) => {
        const kpis = overview.data?.kpis.filter((kpi) => group.domains.includes(kpi.domain)) ?? []
        return (
          <section key={group.title} aria-label={`Chỉ số ${group.title}`} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {group.title}
              </h2>
              <button
                type="button"
                className="text-xs font-semibold text-[#BE123C] hover:underline"
                onClick={() => onOpen(DOMAIN_TAB[group.domains[0] ?? 'data'])}
              >
                Xem phân tích
              </button>
            </div>
            <KpiGrid kpis={kpis} loading={overview.isPending} />
          </section>
        )
      })}
    </div>
  )
}

function AlertsCard({ onOpen }: { onOpen: (tab: TabValue) => void }) {
  const alerts = useQuery({
    queryKey: ['viewer', 'executive', 'alerts'],
    queryFn: API_ViewerExecutiveAlerts,
  })
  const counts = alerts.data?.counts
  return (
    <Card
      title="Cảnh báo điều hành"
      subtitle={
        counts
          ? `${counts.high ?? 0} mức cao · ${counts.medium ?? 0} trung bình · ${counts.low ?? 0} thấp`
          : 'Các vấn đề cần chú ý trên cả 3 phòng'
      }
      bodyClassName="p-0"
    >
      {alerts.isPending ? (
        <LoadingState label="Đang tải cảnh báo…" />
      ) : alerts.isError ? (
        <ErrorState message="Không tải được cảnh báo." onRetry={() => void alerts.refetch()} />
      ) : alerts.data.items.length === 0 ? (
        <div className="flex items-center gap-2 p-4 text-sm text-slate-600">
          <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          Không có cảnh báo nào.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {alerts.data.items.map((alert) => (
            <li key={alert.key} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 gap-2.5">
                <AlertTriangle
                  className={`mt-0.5 size-4 shrink-0 ${
                    alert.severity === 'high'
                      ? 'text-[#BE123C]'
                      : alert.severity === 'medium'
                        ? 'text-amber-600'
                        : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold text-[#172033]">{alert.title}</p>
                  <p className="text-xs text-slate-600">{alert.detail}</p>
                  <p className="text-xs text-slate-400">Luật: {alert.rule}</p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <div className="flex gap-1">
                  <Tag tone={SEVERITY[alert.severity].tone}>{SEVERITY[alert.severity].label}</Tag>
                  <Tag tone="sky">{DOMAIN_LABELS[alert.domain]}</Tag>
                </div>
                <button
                  type="button"
                  className="text-xs font-semibold text-[#BE123C] hover:underline"
                  onClick={() => onOpen(DOMAIN_TAB[alert.domain])}
                >
                  Xem
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function DetailTab({
  queryKey,
  load,
  layout,
}: {
  queryKey: string
  load: () => Promise<ExecutiveDashboard>
  layout: (
    data: ExecutiveDashboard | undefined,
    state: ReturnType<typeof chartState>
  ) => React.ReactNode
}) {
  const query = useQuery({ queryKey: ['viewer', 'executive', queryKey], queryFn: load })
  const state = chartState(query)
  const year = query.data?.meta.applied_filters.year_label
  const semester = query.data?.meta.applied_filters.semester_code
  return (
    <>
      {query.isError ? (
        <ErrorState
          message="Không tải được số liệu."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <KpiGrid kpis={query.data?.kpis ?? []} loading={query.isPending} />
      )}
      {(year || semester) && (
        <p className="text-xs text-muted-foreground">
          {year ? `Năm tuyển sinh đang xem: ${year}. ` : ''}
          {semester ? `Học kỳ: ${semester}.` : ''}
        </p>
      )}
      {layout(query.data, state)}
      {query.data?.warnings.map((warning) => (
        <p key={warning} className="text-xs text-muted-foreground">
          {warning}
        </p>
      ))}
    </>
  )
}

function ViewerExecutiveWorkspace() {
  const [tab, setTab] = useState<TabValue>('admissions')
  const overview = useQuery({
    queryKey: ['viewer', 'executive', 'overview'],
    queryFn: API_ViewerExecutiveOverview,
  })
  const freshness = Object.entries(overview.data?.meta.data_freshness ?? {}).filter(
    ([, value]) => value
  )

  function open(next: TabValue) {
    setTab(next)
    document.getElementById('viewer-executive-tabs')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<LayoutDashboard />}
        breadcrumb={['Điều hành', 'Tổng quan toàn trường']}
        title="Tổng quan điều hành toàn trường"
        description={
          overview.data?.meta.scope_note ?? 'Số liệu gộp của phòng Đào tạo, Tuyển sinh và Nhân sự.'
        }
        actions={
          freshness.length ? (
            <div className="flex flex-col items-end gap-0.5 text-xs text-muted-foreground">
              {freshness.map(([domain, value]) => (
                <span key={domain}>
                  {DOMAIN_LABELS[domain as ExecutiveDomain] ?? domain}: cập nhật{' '}
                  {formatDateTime(value)}
                </span>
              ))}
            </div>
          ) : undefined
        }
      />

      <OverviewKpis onOpen={open} />
      <AlertsCard onOpen={open} />

      <Tabs
        id="viewer-executive-tabs"
        value={tab}
        onValueChange={(value) => setTab(value as TabValue)}
      >
        <TabsList className="h-10 w-full justify-start overflow-x-auto rounded-lg border bg-slate-100/70 p-1">
          <TabsTrigger value="admissions" className="text-xs font-semibold">
            Tuyển sinh
          </TabsTrigger>
          <TabsTrigger value="academic" className="text-xs font-semibold">
            Đào tạo
          </TabsTrigger>
          <TabsTrigger value="workforce" className="text-xs font-semibold">
            Nhân sự
          </TabsTrigger>
          <TabsTrigger value="data" className="text-xs font-semibold">
            Dữ liệu
          </TabsTrigger>
        </TabsList>

        <TabsContent value="admissions" className="space-y-4 pt-2">
          <DetailTab
            queryKey="admissions"
            load={API_ViewerExecutiveAdmissions}
            layout={(data, state) => (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <HrChartCard
                    chart={findExecutiveChart(data, 'admissions_funnel')}
                    variant="horizontal"
                    {...state}
                  />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'breakdown_by_method')}
                    centerLabel="Hồ sơ"
                    {...state}
                  />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'breakdown_by_major')}
                    variant="horizontal"
                    {...state}
                  />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'applicants_by_province')}
                    variant="horizontal"
                    {...state}
                  />
                </div>
                <HrTableCard
                  table={findExecutiveTable(data, 'admissions_by_year')}
                  chart="none"
                  {...state}
                />
              </>
            )}
          />
        </TabsContent>

        <TabsContent value="academic" className="space-y-4 pt-2">
          <DetailTab
            queryKey="academic"
            load={API_ViewerExecutiveAcademic}
            layout={(data, state) => (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <HrChartCard
                    chart={findExecutiveChart(data, 'students_by_status')}
                    centerLabel="Sinh viên"
                    {...state}
                  />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'studying_by_faculty')}
                    variant="horizontal"
                    {...state}
                  />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'studying_by_degree')}
                    centerLabel="Sinh viên"
                    {...state}
                  />
                  <HrChartCard chart={findExecutiveChart(data, 'grades_by_letter')} {...state} />
                </div>
                <HrTableCard
                  table={findExecutiveTable(data, 'faculty_performance')}
                  chart="none"
                  {...state}
                />
              </>
            )}
          />
        </TabsContent>

        <TabsContent value="workforce" className="space-y-4 pt-2">
          <DetailTab
            queryKey="workforce"
            load={API_ViewerExecutiveWorkforce}
            layout={(data, state) => (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <HrChartCard
                    chart={findExecutiveChart(data, 'lecturers_by_degree')}
                    centerLabel="Giảng viên"
                    {...state}
                  />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'active_by_highest_level')}
                    variant="horizontal"
                    {...state}
                  />
                  <HrChartCard chart={findExecutiveChart(data, 'active_by_age')} {...state} />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'active_by_gender')}
                    centerLabel="Người"
                    {...state}
                  />
                  <HrChartCard chart={findExecutiveChart(data, 'hires_by_year')} {...state} />
                  <HrChartCard
                    chart={findExecutiveChart(data, 'lecturers_by_class_load')}
                    {...state}
                  />
                </div>
                <HrTableCard
                  table={findExecutiveTable(data, 'age_by_staff_type')}
                  chart="stacked"
                  {...state}
                />
              </>
            )}
          />
        </TabsContent>

        <TabsContent value="data" className="pt-2">
          <ViewerOverviewWorkspace embedded />
        </TabsContent>
      </Tabs>

      {overview.isSuccess && overview.data.kpis.length === 0 && (
        <EmptyState title="Chưa có số liệu nghiệp vụ toàn trường" />
      )}
    </div>
  )
}

/** Tổng quan điều hành của VIEWER (Ban Giám hiệu), đọc `/viewer/executive/*`. */
export function ViewerExecutiveView() {
  return <ViewerGate>{() => <ViewerExecutiveWorkspace />}</ViewerGate>
}
