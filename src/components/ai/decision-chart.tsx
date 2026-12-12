'use client'

import { useId } from 'react'

import { BarChart3 } from 'lucide-react'
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { chartBrand, chartGradient } from '@/components/charts/chart-format'
import type { ChartTone, DecisionChart } from '@/types/ai'

/** Màu chuyển sắc từ đầu đến chân cột. */
const TONE_GRADIENTS: Record<ChartTone, readonly string[]> = {
  focus: chartGradient,
  normal: [chartBrand.pale, chartBrand.light],
  warning: ['#fcd34d', '#f59e0b'],
  danger: [chartBrand.primary, chartBrand.dark],
  neutral: ['#94a3b8', '#64748b'],
}

/** Màu đặc dùng cho chú thích. */
const TONE_SWATCH: Record<ChartTone, string> = {
  focus: chartBrand.medium,
  normal: chartBrand.light,
  warning: '#f59e0b',
  danger: chartBrand.dark,
  neutral: '#64748b',
}

/** Vạch so sánh luôn nhạt và nét đứt: không tranh chú ý với cột. */
const REFERENCE_STROKE = '#94a3b8'

const ROW_HEIGHT = 30
const COLUMN_CHART_HEIGHT = 240
/** Cột đứng chỉ hợp khi nhãn ngắn: tổng (số cột × nhãn dài nhất) vượt ngưỡng thì tên sẽ đè nhau. */
const COLUMN_LABEL_BUDGET = 64
/** Độ rộng cột nhãn của thanh ngang: theo tên dài nhất, trong khoảng này (px). */
const LABEL_WIDTH_MIN = 72
const LABEL_WIDTH_MAX = 168
const LABEL_CHAR_PX = 6.6
/** Tiền tố lặp lại ở mọi nhãn (tiêu đề đã nói "theo khoa"), bỏ trên trục cho gọn. */
const REPEATED_PREFIXES = ['Khoa ', 'Ngành ', 'Chương trình ']

type Bar = DecisionChart['bars'][number]

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload?: Bar }[] }) {
  const bar = payload?.[0]?.payload
  if (!active || !bar) return null
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-foreground">
        {bar.label} · {bar.display}
      </p>
      {bar.note && <p className="mt-0.5 text-muted-foreground">{bar.note}</p>}
    </div>
  )
}

/**
 * Chọn cột đứng hay thanh ngang: `columns` chỉ giữ cột đứng khi nhãn đủ ngắn để không đè nhau
 * (A–F, K28, "Dưới 50%"); tên khoa, chương trình, lớp học phần dài thì chuyển sang thanh ngang.
 */
export function prefersColumns(variant: 'bars' | 'columns', labels: string[]) {
  if (variant !== 'columns') return false
  const longest = Math.max(0, ...labels.map((label) => label.length))
  return longest * labels.length <= COLUMN_LABEL_BUDGET
}

/** Nhãn hiển thị trên trục: bỏ tiền tố lặp lại ở đa số nhãn, cắt "…" khi quá rộng. */
export function axisLabels(labels: string[], maxChars: number) {
  const prefix = REPEATED_PREFIXES.find(
    (p) => labels.filter((label) => label.startsWith(p)).length * 2 >= labels.length
  )
  return new Map(
    labels.map((label) => {
      const short = prefix && label.startsWith(prefix) ? label.slice(prefix.length) : label
      const text = short.length > maxChars ? `${short.slice(0, maxChars - 1).trimEnd()}…` : short
      return [label, text]
    })
  )
}

/**
 * Biểu đồ trả lời đúng một câu hỏi: tiêu đề nói đo gì, câu kết luận nói nhìn vào thấy gì.
 * - `columns`: cột đứng, số ghi trên đầu cột — dùng cho trang tổng quan rộng.
 * - `bars`: cột ngang — dùng khi khung hẹp hoặc nhãn dài (vd. trong khung chat).
 */
export function DecisionChartView({
  chart,
  showCaption = true,
  onBarClick,
  selectedLabel,
  labelWidth,
  minBars = 2,
  variant = 'bars',
}: {
  chart: DecisionChart
  /** Tắt khi khung bên ngoài đã có tiêu đề riêng (câu kết luận vẫn hiện). */
  showCaption?: boolean
  /** Bấm vào cột để xem chi tiết (vd. theo lớp). */
  onBarClick?: (label: string) => void
  selectedLabel?: string
  /** Độ rộng cột nhãn bên trái của thanh ngang; mặc định theo tên dài nhất. */
  labelWidth?: number
  minBars?: number
  variant?: 'bars' | 'columns'
}) {
  const gradientPrefix = `dc-${useId().replace(/:/g, '')}`
  if (chart.bars.length < minBars) return null
  const labels = chart.bars.map((b) => b.label)
  const columns = prefersColumns(variant, labels)
  const ticks = axisLabels(labels, Math.floor(LABEL_WIDTH_MAX / LABEL_CHAR_PX))
  const longestTick = Math.max(0, ...[...ticks.values()].map((t) => t.length))
  const yAxisWidth =
    labelWidth ??
    Math.min(LABEL_WIDTH_MAX, Math.max(LABEL_WIDTH_MIN, Math.ceil(longestTick * LABEL_CHAR_PX) + 8))
  const references = chart.references ?? []
  const max = Math.max(...chart.bars.map((b) => b.value), ...references.map((r) => r.value), 0)
  const domainMax =
    chart.unit === '%'
      ? Math.min(100, Math.ceil((max * 1.15) / 5) * 5) || 100
      : Math.ceil(max * 1.2) || 1
  const tonesPresent = new Set(chart.bars.map((b) => b.tone ?? 'normal'))
  // Chú thích màu chỉ cần khi có từ hai loại cột trở lên.
  const legend =
    tonesPresent.size > 1
      ? (Object.entries(chart.legend ?? {}).filter(([tone]) =>
          tonesPresent.has(tone as ChartTone)
        ) as [ChartTone, string][])
      : []

  const handleClick = onBarClick
    ? (entry: unknown) => {
        const label = (entry as { label?: unknown } | null)?.label
        if (typeof label === 'string') onBarClick(label)
      }
    : undefined

  const gradients = (
    <defs>
      {(Object.keys(TONE_GRADIENTS) as ChartTone[]).map((tone) => {
        const stops = TONE_GRADIENTS[tone]
        return (
          <linearGradient
            key={tone}
            id={`${gradientPrefix}-${tone}`}
            x1={columns ? '0' : '1'}
            y1="0"
            x2="0"
            y2={columns ? '1' : '0'}
          >
            {stops.map((color, index) => (
              <stop key={color} offset={index / (stops.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        )
      })}
    </defs>
  )

  const cells = chart.bars.map((bar) => (
    <Cell
      key={bar.label}
      fill={`url(#${gradientPrefix}-${bar.tone ?? 'normal'})`}
      fillOpacity={selectedLabel && selectedLabel !== bar.label ? 0.4 : 1}
    />
  ))

  const referenceLines = references.map((ref) => (
    <ReferenceLine
      key={ref.label}
      {...(columns ? { y: ref.value } : { x: ref.value })}
      stroke={REFERENCE_STROKE}
      strokeOpacity={ref.tone === 'neutral' ? 0.6 : 0.9}
      strokeDasharray={ref.tone === 'neutral' ? '2 4' : '5 4'}
      strokeWidth={1}
    />
  ))

  return (
    <figure
      className={showCaption ? 'rounded-xl border border-border bg-card p-3.5' : ''}
      data-testid="decision-chart"
    >
      <figcaption className="space-y-1">
        <p
          className={
            showCaption
              ? 'flex items-center gap-1.5 text-sm font-semibold text-foreground'
              : 'sr-only'
          }
        >
          <BarChart3 className="size-4 text-primary" aria-hidden="true" />
          {chart.title}
        </p>
        <p className="text-sm text-foreground" data-testid="decision-chart-takeaway">
          {chart.takeaway}
        </p>
      </figcaption>

      <div
        className="mt-3 w-full"
        style={{ height: columns ? COLUMN_CHART_HEIGHT : chart.bars.length * ROW_HEIGHT + 16 }}
      >
        <ResponsiveContainer width="100%" height="100%">
          {columns ? (
            <BarChart data={chart.bars} margin={{ top: 24, right: 8, bottom: 4, left: 8 }}>
              {gradients}
              <XAxis
                dataKey="label"
                interval={0}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                tickMargin={8}
              />
              <YAxis hide domain={[0, domainMax]} />
              <Tooltip cursor={{ fill: 'hsl(var(--accent))' }} content={<ChartTooltip />} />
              {referenceLines}
              <Bar
                dataKey="value"
                maxBarSize={44}
                radius={[8, 8, 0, 0]}
                isAnimationActive={false}
                cursor={handleClick ? 'pointer' : undefined}
                onClick={handleClick}
              >
                {cells}
                <LabelList
                  dataKey="display"
                  position="top"
                  offset={8}
                  style={{ fontSize: 12, fill: 'hsl(var(--foreground))', fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          ) : (
            <BarChart
              data={chart.bars}
              layout="vertical"
              margin={{ top: 0, right: 56, bottom: 0, left: 4 }}
              barCategoryGap={7}
            >
              {gradients}
              <XAxis type="number" hide domain={[0, domainMax]} />
              <YAxis
                type="category"
                dataKey="label"
                width={yAxisWidth}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickFormatter={(label: string) => ticks.get(label) ?? label}
                interval={0}
              />
              <Tooltip cursor={{ fill: 'hsl(var(--accent))' }} content={<ChartTooltip />} />
              {referenceLines}
              <Bar
                dataKey="value"
                radius={[0, 8, 8, 0]}
                isAnimationActive={false}
                cursor={handleClick ? 'pointer' : undefined}
                onClick={handleClick}
              >
                {cells}
                <LabelList
                  dataKey="display"
                  position="right"
                  offset={8}
                  style={{ fontSize: 12, fill: 'hsl(var(--foreground))', fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {(legend.length > 0 || references.length > 0) && (
        <ul
          className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
          data-testid="decision-chart-legend"
        >
          {legend.map(([tone, label]) => (
            <li key={tone} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: TONE_SWATCH[tone] }} />
              {label}
            </li>
          ))}
          {references.map((ref) => (
            <li key={ref.label} className="inline-flex items-center gap-1.5">
              <span
                className="w-4 border-t"
                style={{
                  borderColor: REFERENCE_STROKE,
                  borderStyle: 'dashed',
                  opacity: ref.tone === 'neutral' ? 0.6 : 0.9,
                }}
              />
              {ref.label}
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}
