'use client'

import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { API_BusinessDistribution } from '@/api/admindata/data-sources'
import type { DistributionChart } from '@/api/admindata/data-sources'
import { Card, EmptyState, ErrorState, Tag, formatNumber } from '@/components/page/page-parts'

const NEUTRAL = '#334f72'
/** Trạng thái có màu cố định, luôn đi kèm chú giải chữ. */
const STATUS_COLORS: Record<string, string> = {
  ACCEPTED: '#1e7858',
  APPLIED: '#a55b09',
  REJECTED: '#ac2b47',
}
const SERIES_COLORS = [NEUTRAL, '#0e7490', '#7c3aed', '#a16207', '#64748b']
/** Nhóm "Chưa ghi" là dữ liệu thiếu: tô màu cảnh báo để nổi lên giữa các nhóm thường. */
export const UNKNOWN_LABEL = 'Chưa ghi'
const MISSING_COLOR = '#d97706'

export function seriesColor(key: string, index: number) {
  return STATUS_COLORS[key] ?? SERIES_COLORS[index % SERIES_COLORS.length]
}

/** Dòng phẳng cho recharts: { label, <series>: n, total }. */
export function flatten(chart: DistributionChart) {
  return chart.rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(chart.series.map((series) => [series.key, row.values[series.key] ?? 0])),
    total: Object.values(row.values).reduce((sum, value) => sum + value, 0),
  }))
}

export function describe(chart: DistributionChart) {
  return chart.rows
    .map((row) => {
      const parts =
        chart.series.length > 1
          ? ` (${chart.series
              .filter((series) => row.values[series.key])
              .map((series) => `${series.label} ${formatNumber(row.values[series.key])}`)
              .join(', ')})`
          : ''
      const total = Object.values(row.values).reduce((sum, value) => sum + value, 0)
      return `${row.label}: ${formatNumber(total)} ${chart.unit}${parts}`
    })
    .join('. ')
}

const tick = { fontSize: 11, fill: 'hsl(var(--muted-foreground))' }

function DistributionBar({ chart }: { chart: DistributionChart }) {
  const data = flatten(chart)
  const horizontal = chart.layout === 'horizontal'
  const stacked = chart.series.length > 1
  const height = horizontal ? Math.max(160, 34 * data.length + (stacked ? 64 : 32)) : 240
  const labelWidth = horizontal
    ? Math.min(180, Math.max(64, ...data.map((row) => row.label.length * 6.4)))
    : 0

  return (
    <figure className="min-w-0">
      <figcaption className="sr-only">{describe(chart)}</figcaption>
      <div className="w-full min-w-0" style={{ height }} aria-hidden>
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          initialDimension={{ width: 320, height }}
        >
          <BarChart
            layout={horizontal ? 'vertical' : 'horizontal'}
            data={data}
            margin={{ top: 16, right: horizontal ? 40 : 8, left: 0, bottom: 0 }}
            barCategoryGap={horizontal ? 8 : '24%'}
          >
            <CartesianGrid
              horizontal={!horizontal}
              vertical={horizontal}
              stroke="hsl(var(--border))"
              strokeDasharray="3 4"
            />
            {horizontal ? (
              <>
                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={tick}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={labelWidth}
                  axisLine={false}
                  tickLine={false}
                  tick={{ ...tick, fill: 'hsl(var(--foreground))' }}
                />
              </>
            ) : (
              <>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} interval={0} />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={tick}
                  width={36}
                />
              </>
            )}
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted))' }}
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                borderColor: 'hsl(var(--border))',
                borderRadius: 6,
                fontSize: 12,
              }}
              formatter={(value, name) => [`${formatNumber(Number(value))} ${chart.unit}`, name]}
            />
            {stacked && (
              <Legend
                iconType="circle"
                iconSize={7}
                verticalAlign="top"
                align="left"
                wrapperStyle={{ fontSize: 12, paddingBottom: 8 }}
                formatter={(value) => <span className="text-foreground">{value}</span>}
              />
            )}
            {chart.series.map((series, index) => {
              const last = index === chart.series.length - 1
              return (
                <Bar
                  key={series.key}
                  dataKey={series.key}
                  name={stacked ? series.label : `Số ${chart.unit}`}
                  stackId="total"
                  fill={seriesColor(series.key, index)}
                  stroke="hsl(var(--card))"
                  strokeWidth={stacked ? 1 : 0}
                  maxBarSize={horizontal ? 20 : 44}
                  radius={last ? (horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0}
                  isAnimationActive={false}
                >
                  {!stacked &&
                    data.map((row) => (
                      <Cell
                        key={row.label}
                        fill={
                          row.label === UNKNOWN_LABEL
                            ? MISSING_COLOR
                            : seriesColor(series.key, index)
                        }
                      />
                    ))}
                  {last && (
                    <LabelList
                      dataKey="total"
                      position={horizontal ? 'right' : 'top'}
                      fill="hsl(var(--foreground))"
                      fontSize={11}
                      fontWeight={600}
                      formatter={(value) => (Number(value) ? formatNumber(Number(value)) : '')}
                    />
                  )}
                </Bar>
              )
            })}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

function chartId(key: string) {
  return `distribution-${key}`
}

function Warnings({ chart }: { chart: DistributionChart }) {
  if (!chart.warnings.length) return null
  return (
    <ul className="mt-3 space-y-1 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
      {chart.warnings.map((warning) => (
        <li key={warning} className="flex items-start gap-1.5">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {warning}
        </li>
      ))}
    </ul>
  )
}

function Findings({ charts }: { charts: DistributionChart[] }) {
  const flagged = charts.filter((chart) => chart.warnings.length)
  if (!flagged.length) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden />
        Không thấy giá trị thiếu hay phân bố bất thường trong các bảng của lĩnh vực này.
      </p>
    )
  }
  const count = flagged.reduce((sum, chart) => sum + chart.warnings.length, 0)
  return (
    <Card
      title={`Điểm cần kiểm tra (${count})`}
      subtitle="Dấu hiệu dữ liệu thiếu hoặc lệch, tìm thấy khi đối chiếu phân bố các bảng nghiệp vụ."
      className="border-amber-200"
      bodyClassName="p-0"
    >
      <ul className="divide-y divide-slate-100 text-sm">
        {flagged.flatMap((chart) =>
          chart.warnings.map((warning) => (
            <li key={`${chart.key}-${warning}`}>
              <a
                href={`#${chartId(chart.key)}`}
                className="flex items-start gap-2 px-4 py-2.5 hover:bg-amber-50/60"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
                <span>
                  <span className="text-slate-900">{warning}</span>
                  <span className="block text-xs text-slate-500">{chart.title}</span>
                </span>
              </a>
            </li>
          ))
        )}
      </ul>
    </Card>
  )
}

/** Biểu đồ có cảnh báo đứng trước, giữ nguyên thứ tự trong từng nhóm. */
export function ordered(charts: DistributionChart[]) {
  return [
    ...charts.filter((chart) => chart.warnings.length),
    ...charts.filter((chart) => !chart.warnings.length),
  ]
}

export function BusinessCharts({ domain }: { domain: string }) {
  const query = useQuery({
    queryKey: ['business-distribution', domain],
    queryFn: () => API_BusinessDistribution(domain),
  })

  if (query.isPending) {
    return (
      <div className="grid gap-3 lg:grid-cols-2">
        {[0, 1].map((index) => (
          <div key={index} className="h-72 animate-pulse rounded-lg border bg-muted/40" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <ErrorState message="Không tải được biểu đồ phân bố." onRetry={() => void query.refetch()} />
    )
  }

  return (
    <div className="space-y-3">
      <Findings charts={query.data.charts} />
      <div className="grid gap-3 lg:grid-cols-2">
        {ordered(query.data.charts).map((chart) => (
          <div key={chart.key} id={chartId(chart.key)} className="scroll-mt-20">
            <Card
              title={chart.title}
              subtitle={`${formatNumber(chart.total)} ${chart.unit}`}
              right={chart.warnings.length ? <Tag tone="amber">Cần kiểm tra</Tag> : undefined}
              className={chart.warnings.length ? 'h-full border-amber-200' : 'h-full'}
              bodyClassName="p-4"
            >
              {chart.total === 0 ? (
                <EmptyState title="Chưa có dữ liệu" />
              ) : (
                <DistributionBar chart={chart} />
              )}
              <Warnings chart={chart} />
            </Card>
          </div>
        ))}
      </div>
    </div>
  )
}
