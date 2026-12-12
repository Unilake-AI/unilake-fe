'use client'

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { AdmissionSeasonSeries, AdmissionYearSummary } from '@/api/manager/analytics'
import { chartBrand } from '@/components/charts/chart-format'
import { Card, formatNumber } from '@/components/page/page-parts'

const SELECTED_COLOR = chartBrand.primary
const COMPARISON_LINES = [
  { color: '#0F766E', dash: '6 3' },
  { color: '#A16207', dash: '2 3' },
  { color: '#6D28D9', dash: '8 3 2 3' },
]

function YearSwatch({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg aria-hidden="true" className="h-2 w-6 shrink-0" viewBox="0 0 24 8">
      <path
        d="M1 4H23"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeDasharray={dash}
      />
    </svg>
  )
}

const DAY_MS = 86_400_000
const BASE = Date.UTC(2001, 0, 1)

/** Số ngày kể từ 01/01 theo lịch ngày/tháng, bỏ năm, để các mùa tuyển sinh chồng lên nhau. */
export function calendarDay(iso: string) {
  const [, month, day] = iso.split('-').map(Number)
  return Math.round((Date.UTC(2001, (month ?? 1) - 1, day ?? 1) - BASE) / DAY_MS)
}

export function dayLabel(dayOfYear: number) {
  const date = new Date(BASE + dayOfYear * DAY_MS)
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Số hồ sơ cộng dồn của một năm tới ngày/tháng cho trước (0 nếu chưa có hồ sơ nào). */
export function cumulativeAt(series: AdmissionSeasonSeries, dayOfYear: number) {
  let value = 0
  for (const point of series.points) {
    if (calendarDay(point.applied_on) <= dayOfYear) value = point.cumulative
  }
  return value
}

export function yearStyles(years: string[], selected: string | null) {
  const others = years.filter((year) => year !== selected).reverse()
  return Object.fromEntries<{ color: string; dash?: string }>([
    ...(selected ? ([[selected, { color: SELECTED_COLOR }]] as const) : []),
    ...others.map((year, index) => [year, COMPARISON_LINES[index % COMPARISON_LINES.length]!]),
  ])
}

/** Mỗi ngày/tháng là một dòng; mỗi năm có giá trị từ hồ sơ đầu tới hồ sơ cuối của năm đó. */
export function seasonRows(series: AdmissionSeasonSeries[]) {
  const days = [
    ...new Set(series.flatMap((s) => s.points.map((p) => calendarDay(p.applied_on)))),
  ].sort((a, b) => a - b)
  return days.map((day) => {
    const row: Record<string, number | string | null> = { day, label: dayLabel(day) }
    for (const s of series) {
      const first = s.points[0]
      const last = s.points[s.points.length - 1]
      const inside =
        first && last && day >= calendarDay(first.applied_on) && day <= calendarDay(last.applied_on)
      row[s.year_label] = inside ? cumulativeAt(s, day) : null
    }
    return row
  })
}

/** "Đến 15/06, năm 2026-2027 có 20 hồ sơ; cùng ngày năm 2025-2026 đã có 98 hồ sơ (cả mùa: 175)." */
export function sameDateComparison(
  series: AdmissionSeasonSeries[],
  years: AdmissionYearSummary[],
  selected: string | null
) {
  const index = years.findIndex((year) => year.year_label === selected)
  const current = series.find((s) => s.year_label === selected)
  const lastPoint = current?.points[current.points.length - 1]
  if (index <= 0 || !lastPoint) return null
  const previous = years[index - 1]!
  const previousSeries = series.find((s) => s.year_label === previous.year_label)
  if (!previousSeries?.points.length) return null
  const day = calendarDay(lastPoint.applied_on)
  const then = cumulativeAt(previousSeries, day)
  const change = then ? Math.round(((lastPoint.cumulative - then) / then) * 100) : null
  const trend =
    change == null
      ? ''
      : change === 0
        ? ', bằng năm trước'
        : `, ${change > 0 ? 'hơn' : 'kém'} ${Math.abs(change)}%`
  return (
    `Đến ${dayLabel(day)}, năm ${selected} có ${formatNumber(lastPoint.cumulative)} hồ sơ; ` +
    `cùng ngày năm ${previous.year_label} đã có ${formatNumber(then)} hồ sơ${trend} ` +
    `(cả mùa năm đó: ${formatNumber(previous.applications)}).`
  )
}

/** "Th 5" cho ngày đầu tháng. */
export function monthLabel(dayOfYear: number) {
  return `Th ${new Date(BASE + dayOfYear * DAY_MS).getUTCMonth() + 1}`
}

/** Trục ngang theo tháng, trục đứng làm tròn (0, 50, 100…) để dễ đọc. */
export function chartAxis(rows: Record<string, number | string | null>[], maxValue: number) {
  const days = rows.map((row) => Number(row.day))
  const from = Math.min(...days)
  const to = Math.max(...days)
  const monthTicks: number[] = []
  for (let month = 0; month < 12; month++) {
    const day = calendarDay(`2001-${String(month + 1).padStart(2, '0')}-01`)
    if (day >= from && day <= to) monthTicks.push(day)
  }
  const max = Math.max(1, maxValue)
  const magnitude = 10 ** Math.floor(Math.log10(max))
  // Bước nhỏ nhất cho tối đa 5 khoảng: 175 → 0, 50, …, 200.
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10]
    .map((m) => m * magnitude)
    .find((m) => m >= 1 && Math.ceil(max / m) <= 5)!
  const yMax = Math.ceil(max / step) * step
  const yTicks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step)
  return { from, to, monthTicks, yMax, yTicks }
}

function rate(part: number, whole: number) {
  if (!whole) return '—'
  return `${((part / whole) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

/** Đường cộng dồn theo ngày, mỗi năm một đường, các năm chung lịch ngày/tháng. */
export function SeasonLineChart({
  series,
  selected,
  unit,
  yearLabels,
}: {
  series: AdmissionSeasonSeries[]
  selected: string | null
  unit: string
  yearLabels?: string[]
}) {
  const labels = series.map((s) => s.year_label)
  const styles = yearStyles([...new Set([...(yearLabels ?? []), ...labels])], selected)
  const rows = seasonRows(series)
  const axis = chartAxis(
    rows,
    Math.max(0, ...series.map((s) => s.points[s.points.length - 1]?.cumulative ?? 0))
  )
  const lastIndex = Object.fromEntries(
    series.map((s) => {
      let index = -1
      rows.forEach((row, i) => {
        if (row[s.year_label] != null) index = i
      })
      return [s.year_label, index]
    })
  )
  // Năm đang xem vẽ sau cùng để nằm trên các đường khác.
  const drawOrder = [...series].sort(
    (a, b) => Number(a.year_label === selected) - Number(b.year_label === selected)
  )

  if (!rows.length) return null
  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600" aria-label="Chú giải">
        {labels.map((label) => (
          <li key={label} className="flex items-center gap-2">
            <YearSwatch color={styles[label]!.color} dash={styles[label]!.dash} />
            <span className={label === selected ? 'font-semibold text-slate-900' : ''}>
              {label}
            </span>
            {label === selected && <span className="text-slate-400">đang xem</span>}
          </li>
        ))}
      </ul>
      <div className="h-72 w-full min-w-0 [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          initialDimension={{ width: 480, height: 288 }}
        >
          <ComposedChart data={rows} margin={{ top: 12, right: 40, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="admission-selected-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={SELECTED_COLOR} stopOpacity={0.14} />
                <stop offset="100%" stopColor={SELECTED_COLOR} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
            <XAxis
              dataKey="day"
              type="number"
              domain={[axis.from, axis.to]}
              ticks={axis.monthTicks}
              tickFormatter={monthLabel}
              axisLine={{ stroke: 'hsl(var(--border))' }}
              tickLine={false}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
            />
            <YAxis
              domain={[0, axis.yMax]}
              ticks={axis.yTicks}
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              width={44}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
            />
            <Tooltip
              cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }}
              content={({ active, label }) => {
                const row = rows.find((item) => item.day === label)
                if (!active || !row) return null
                const values = labels.filter((label) => row[label] != null)
                if (!values.length) return null
                return (
                  <div className="rounded-lg border bg-card px-3 py-2 text-xs text-foreground shadow-md">
                    <p className="mb-1.5 font-semibold">Đến ngày {row.label}</p>
                    {[...values].reverse().map((label) => (
                      <p key={label} className="flex items-center gap-2 py-0.5">
                        <YearSwatch color={styles[label]!.color} dash={styles[label]!.dash} />
                        <span className="text-slate-600">{label}</span>
                        <span className="ml-auto pl-3 font-semibold tabular-nums">
                          {formatNumber(Number(row[label]))} {unit}
                        </span>
                      </p>
                    ))}
                  </div>
                )
              }}
            />
            {selected && series.some((s) => s.year_label === selected) && (
              <Area
                type="monotone"
                dataKey={selected}
                stroke="none"
                fill="url(#admission-selected-fill)"
                connectNulls={false}
                isAnimationActive={false}
                activeDot={false}
                tooltipType="none"
              />
            )}
            {drawOrder.map((s) => (
              <Line
                key={s.year_label}
                type="monotone"
                dataKey={s.year_label}
                name={s.year_label}
                stroke={styles[s.year_label]!.color}
                strokeDasharray={styles[s.year_label]!.dash}
                strokeWidth={s.year_label === selected ? 2.5 : 2}
                strokeLinecap="round"
                dot={
                  s.points.length === 1
                    ? { r: 5, fill: styles[s.year_label]!.color, stroke: '#ffffff', strokeWidth: 2 }
                    : false
                }
                activeDot={{ r: 4, stroke: '#ffffff', strokeWidth: 2 }}
                label={(props: {
                  x?: number | string
                  y?: number | string
                  index?: number
                  value?: unknown
                }) =>
                  props.index === lastIndex[s.year_label] && props.value != null ? (
                    <text
                      key={`end-${s.year_label}`}
                      x={Number(props.x ?? 0) + 8}
                      y={Number(props.y ?? 0) + 4}
                      fontSize={11}
                      fontWeight={600}
                      fill="hsl(var(--foreground))"
                    >
                      {formatNumber(Number(props.value))}
                    </text>
                  ) : (
                    <g key={`none-${s.year_label}-${props.index}`} />
                  )
                }
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function AdmissionYearsCard({
  years,
  series,
  selected,
}: {
  years: AdmissionYearSummary[]
  series: AdmissionSeasonSeries[]
  selected: string | null
}) {
  const labels = years.map((year) => year.year_label)
  const styles = yearStyles(labels, selected)
  return (
    <Card
      title="So sánh với các năm trước"
      subtitle="Số hồ sơ cộng dồn theo ngày nộp; các năm đặt chung một lịch ngày/tháng"
    >
      <div className="space-y-3 p-4">
        <SeasonLineChart series={series} selected={selected} unit="hồ sơ" yearLabels={labels} />
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Kết quả các năm">
          {[...years].reverse().map((year) => (
            <li
              key={year.year_label}
              className={`rounded-lg border p-3 ${
                year.year_label === selected ? 'border-rose-200 bg-accent' : 'border-slate-200'
              }`}
              data-testid="year-summary"
            >
              <p className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <YearSwatch color={styles[year.year_label]!.color} dash={styles[year.year_label]!.dash} />
                Năm {year.year_label}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {formatNumber(year.applications)}
                <span className="ml-1 text-xs font-normal text-slate-500">hồ sơ</span>
              </p>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-slate-500">Trúng tuyển</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">
                    {formatNumber(year.admitted)}
                    <span className="ml-1 font-normal text-slate-500">
                      {rate(year.admitted, year.decided)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nhập học</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">
                    {formatNumber(year.confirmed)}
                    <span className="ml-1 font-normal text-slate-500">
                      {rate(year.confirmed, year.admitted)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Từ chối</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">
                    {formatNumber(year.declined ?? 0)}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
