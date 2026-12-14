'use client'

import { useId, useSyncExternalStore } from 'react'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceDot,
  ResponsiveContainer,
  Text,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { EmptyState } from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { chartAxisNumber, chartBrand, chartGradient, chartNumber, chartPalette, chartValue } from './chart-format'

const foreground = 'hsl(var(--foreground))'
const muted = 'hsl(var(--muted-foreground))'
const border = 'hsl(var(--border))'
const primary = 'hsl(var(--primary))'
const card = 'hsl(var(--card))'
const cursor = { fill: 'hsl(var(--muted))', stroke: border }
const tick = { fill: muted, fontSize: 11 }
const plotMargin = { top: 20, right: 12, bottom: 6, left: 0 }
const motionQuery = '(prefers-reduced-motion: reduce)'
const animationDuration = 500

function supportsMotion() {
  return typeof window.matchMedia === 'function' && !window.matchMedia(motionQuery).matches
}

function subscribeMotion(callback: () => void) {
  const media = window.matchMedia?.(motionQuery)
  media?.addEventListener('change', callback)
  return () => media?.removeEventListener('change', callback)
}

export type DashboardPoint = {
  label: string
  value: number | null
  key?: string | null
  color?: string
  detail?: string
}

function ChartTooltip({ point, unit }: { point?: DashboardPoint; unit: string }) {
  if (!point) return null
  return (
    <div className="max-w-56 whitespace-normal break-words rounded-lg border bg-card px-3 py-2 text-xs shadow-sm">
      <p className="font-medium text-foreground">{point.label}</p>
      <p className="mt-1 font-semibold tabular-nums text-primary">
        {chartValue(point.value, unit)}
      </p>
      {point.detail && <p className="mt-1 text-muted-foreground">{point.detail}</p>}
    </div>
  )
}

function axisLabel(label: string) {
  return label.length > 15 ? `${label.slice(0, 14)}…` : label
}

function PointSummary({ points, unit }: { points: DashboardPoint[]; unit: string }) {
  return (
    <figcaption className="sr-only">
      {points.map((point) => `${point.label}: ${chartValue(point.value, unit)}`).join('. ')}
    </figcaption>
  )
}

export function ChartValuesTable({
  points,
  unit,
  label = 'Nhóm',
}: {
  points: DashboardPoint[]
  unit: string
  label?: string
}) {
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="sticky top-0 border-b bg-card text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="py-2 pr-3 font-medium">
              {label}
            </th>
            <th scope="col" className="w-2/5 py-2 text-right font-medium">
              Giá trị
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {points.map((point, index) => (
            <tr key={point.key ?? index}>
              <th scope="row" className="break-words py-2 pr-3 font-medium">
                {point.label}
              </th>
              <td className="break-words py-2 text-right tabular-nums">
                {chartValue(point.value, unit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ComparisonChart({
  points,
  unit,
  orientation = 'column',
  onSelect,
}: {
  points: DashboardPoint[]
  unit: string
  orientation?: 'horizontal' | 'column'
  onSelect?: (point: DashboardPoint) => void
}) {
  const id = useId()
  const animate = useSyncExternalStore(subscribeMotion, supportsMotion, () => false)
  const values = points.flatMap(({ value }) =>
    value != null && Number.isFinite(value) ? [value] : []
  )
  if (!values.length) return <EmptyState title="Chưa có số liệu để so sánh" />
  if (values.some((value) => value < 0)) return <ChartValuesTable points={points} unit={unit} />

  if (values.length === 1 || orientation === 'horizontal') {
    const maximum = values.reduce((max, value) => Math.max(max, value), 1)
    return (
      <ul
        aria-label={`So sánh theo nhóm (${unit || 'giá trị'})`}
        className="max-h-80 space-y-2 overflow-auto"
      >
        {points.map((point, index) => {
          const content = (
            <>
              <span className="flex items-start justify-between gap-3 text-xs">
                <span className="min-w-0 break-words font-medium">{point.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {chartValue(point.value, unit)}
                </span>
              </span>
              {values.length > 1 &&
                point.value != null &&
                Number.isFinite(point.value) &&
                point.value > 0 && (
                  <span
                    aria-hidden="true"
                    className="mt-1.5 block h-2.5 origin-left rounded-r bg-gradient-to-r from-rose-800 to-rose-400 motion-safe:transition-[width] motion-safe:duration-500"
                    style={{ width: `${(point.value / maximum) * 100}%`, background: point.color }}
                  />
                )}
            </>
          )
          return (
            <li key={point.key ?? index} title={point.detail}>
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(point)}
                  className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  {content}
                </button>
              ) : (
                <div className="rounded-md px-2 py-1.5 hover:bg-muted">{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  const data = points.map((point, index) => ({ ...point, category: String(index) }))
  const minWidth = 80 * points.length + 42

  return (
    <figure className="min-w-0">
      <PointSummary points={points} unit={unit} />
      <div className="overflow-x-auto">
        <div className="h-60" style={{ minWidth }}>
          <ResponsiveContainer minWidth={0} initialDimension={{ width: minWidth, height: 240 }}>
            <BarChart data={data} margin={plotMargin}>
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  {chartGradient.map((color, index) => (
                    <stop
                      key={color}
                      offset={index / (chartGradient.length - 1)}
                      stopColor={color}
                    />
                  ))}
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={border} strokeDasharray="3 5" />
              <XAxis
                dataKey="category"
                height={43}
                interval={0}
                tickFormatter={(category: string) => data[Number(category)]?.label ?? ''}
                tick={({ x, y, payload }) => (
                  <Text
                    x={x}
                    y={y}
                    width={72}
                    maxLines={2}
                    style={{ fontSize: tick.fontSize }}
                    fill={tick.fill}
                    textAnchor="middle"
                    verticalAnchor="start"
                  >
                    {typeof payload.value === 'string' ? data[Number(payload.value)]?.label : ''}
                  </Text>
                )}
                tickLine={false}
                axisLine={{ stroke: border }}
                tickMargin={8}
              />
              <YAxis
                domain={[0, (max: number) => Math.max(1, max)]}
                width="auto"
                axisLine={false}
                tickLine={false}
                tick={tick}
                allowDecimals={unit === '%' || values.some((value) => !Number.isInteger(value))}
                tickFormatter={chartAxisNumber}
              />
              <Tooltip
                cursor={cursor}
                content={({ payload }) => (
                  <ChartTooltip
                    point={payload?.[0]?.payload as DashboardPoint | undefined}
                    unit={unit}
                  />
                )}
              />
              <Bar
                dataKey="value"
                fill={`url(#${id})`}
                maxBarSize={46}
                radius={[5, 5, 0, 0]}
                isAnimationActive={animate}
                animationDuration={animationDuration}
                animationEasing="ease-out"
                className={onSelect ? 'cursor-pointer' : undefined}
                onClick={
                  onSelect
                    ? (_, index) => {
                        const point = points[index]
                        if (point) onSelect(point)
                      }
                    : undefined
                }
              >
                {points.map((point, index) => (
                  <Cell key={point.key ?? index} fill={point.color ?? `url(#${id})`} />
                ))}
                {points.length <= 5 && (
                  <LabelList
                    dataKey="value"
                    position="top"
                    fill={foreground}
                    fontSize={11}
                    formatter={(value) => (typeof value === 'number' ? chartAxisNumber(value) : '')}
                  />
                )}
              </Bar>
              {points.length <= 5 &&
                data.map((point) =>
                  point.value === 0 ? (
                    <ReferenceDot
                      key={point.category}
                      x={point.category}
                      y={0}
                      r={0}
                      label={{ value: '0', position: 'top', fill: foreground, fontSize: 11 }}
                    />
                  ) : null
                )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      {onSelect && (
        <ul
          aria-label="Lọc theo nhóm"
          className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-auto py-1"
        >
          {points.map((point, index) => (
            <li key={point.key ?? index} className="max-w-full">
              <button
                type="button"
                onClick={() => onSelect(point)}
                className="max-w-full break-words rounded-md border px-2 py-1 text-left text-xs hover:border-primary hover:text-primary"
              >
                {point.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}

export function TrendChart({
  points,
  unit,
  area = false,
}: {
  points: DashboardPoint[]
  unit: string
  area?: boolean
}) {
  const id = useId()
  const animate = useSyncExternalStore(subscribeMotion, supportsMotion, () => false)
  if (!points.some(({ value }) => value != null && Number.isFinite(value))) {
    return <EmptyState title="Chưa có số liệu theo thời gian" />
  }
  if (points.length === 1) return <ChartValuesTable points={points} unit={unit} label="Kỳ" />
  const Plot = area ? AreaChart : LineChart
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke={border} strokeDasharray="3 5" />
      <XAxis
        dataKey="label"
        tickFormatter={axisLabel}
        minTickGap={14}
        interval="preserveStartEnd"
        padding={{ left: 24, right: 24 }}
        tick={tick}
        tickLine={false}
        axisLine={{ stroke: border }}
        tickMargin={9}
      />
      <YAxis
        domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(1, max)]}
        width="auto"
        tick={tick}
        axisLine={false}
        tickLine={false}
        tickFormatter={chartAxisNumber}
      />
      <Tooltip
        cursor={{ stroke: muted, strokeDasharray: '4 4' }}
        content={({ payload }) => (
          <ChartTooltip point={payload?.[0]?.payload as DashboardPoint | undefined} unit={unit} />
        )}
      />
    </>
  )

  const series = {
    dataKey: 'value',
    stroke: primary,
    strokeWidth: 2.5,
    dot: { r: points.length > 35 ? 0 : 3, fill: card, stroke: primary, strokeWidth: 2 },
    activeDot: { r: 5, fill: card, stroke: primary, strokeWidth: 2 },
    isAnimationActive: animate,
    animationDuration,
  }

  return (
    <figure className="min-w-0">
      <PointSummary points={points} unit={unit} />
      <div className="h-52 min-w-0">
        <ResponsiveContainer minWidth={0} initialDimension={{ width: 320, height: 208 }}>
          <Plot data={points} margin={plotMargin}>
            {axes}
            {area ? (
              <>
                <defs>
                  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartBrand.light} stopOpacity={0.47} />
                    <stop offset="100%" stopColor={chartBrand.light} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area {...series} fill={`url(#${id})`} />
              </>
            ) : (
              <Line {...series} />
            )}
          </Plot>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

export function DistributionChart({
  points,
  unit,
  centerValue,
  centerLabel = 'Tổng cộng',
}: {
  points: DashboardPoint[]
  unit: string
  centerValue?: string
  centerLabel?: string
}) {
  const animate = useSyncExternalStore(subscribeMotion, supportsMotion, () => false)
  if (!points.length) return <EmptyState title="Chưa có dữ liệu phân bố" />
  if (points.some(({ value }) => value == null || !Number.isFinite(value) || value < 0)) {
    return <ChartValuesTable points={points} unit={unit} />
  }
  const data = points.map((point, index) => ({
    ...point,
    color: point.color ?? chartPalette[index % chartPalette.length],
  }))
  const total = data.reduce((sum, point) => sum + (point.value ?? 0), 0)
  const slices = data.filter(({ value }) => value != null && value > 0)

  return (
    <figure
      className={cn(
        'min-w-0',
        slices.length > 1 && 'flex flex-wrap items-center justify-center gap-x-4 gap-y-2'
      )}
    >
      {slices.length > 1 && (
        <div className="relative size-44 max-w-full shrink-0">
          <ResponsiveContainer minWidth={0} initialDimension={{ width: 176, height: 176 }}>
            <PieChart>
              <Pie
                data={slices}
                nameKey="label"
                dataKey="value"
                innerRadius="66%"
                outerRadius="92%"
                stroke={card}
                isAnimationActive={animate}
                animationDuration={animationDuration}
              >
                {slices.map((point, index) => (
                  <Cell key={point.key ?? index} fill={point.color} />
                ))}
              </Pie>
              <Tooltip
                content={({ payload }) => (
                  <ChartTooltip
                    point={payload?.[0]?.payload as DashboardPoint | undefined}
                    unit={unit}
                  />
                )}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold tabular-nums">
              {centerValue ?? chartNumber(total)}
            </span>
            <span className="text-xs text-muted-foreground">{centerLabel}</span>
          </div>
        </div>
      )}
      <ul className="min-w-0 flex-1 basis-40 space-y-2 text-xs">
        {slices.length <= 1 && (
          <li className="border-b pb-2 text-sm font-semibold">
            {centerValue ? `${centerLabel} · ${centerValue}` : chartValue(total, unit)}
          </li>
        )}
        {data.map((point, index) => (
          <li
            key={point.key ?? index}
            className="flex items-start gap-2 rounded-md py-1 hover:bg-muted"
          >
            <span
              aria-hidden="true"
              className="mt-0.5 size-2.5 shrink-0 rounded-full"
              style={{ background: point.color }}
            />
            <span className="min-w-0 flex-1 break-words">{point.label}</span>
            <span className="shrink-0 text-right font-semibold tabular-nums">
              {chartValue(point.value, unit)}
              <span className="block font-normal text-muted-foreground">
                {total > 0 ? chartValue(((point.value ?? 0) / total) * 100, '%') : '—'}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
