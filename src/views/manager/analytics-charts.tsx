'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell as RechartsCell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type Cell = string | number | null

export type AnalyticsReportMeta = {
  code: string
  title: string
  category: string
  chart?: boolean
}

type ChartKind = 'donut' | 'bar' | 'horizontal-bar' | 'line'

interface ChartDatum {
  key: string
  label: string
  shortLabel: string
  value: number
  sourceInfo?: string
}

const CHART_PALETTE = [
  '#B5122B',
  '#1E293B',
  '#0F766E',
  '#D97706',
  '#4F46E5',
  '#0284C7',
  '#64748B',
  '#BE185D',
]

function formatNumber(value: number) {
  return value.toLocaleString('vi-VN')
}

function formatCellText(value: Cell): string {
  if (value === null) return 'Chưa có'
  if (typeof value === 'number') return formatNumber(value)
  const date = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return date ? `${date[3]}/${date[2]}/${date[1]}` : String(value)
}

function truncateLabel(text: string, max = 22) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function detectChartKind(report: AnalyticsReportMeta, data: ChartDatum[]): ChartKind {
  const haystack = `${report.code} ${report.title} ${report.category}`.toLowerCase()

  if (
    /year|trend|history|thời gian|năm|biến động|theo tháng|theo kỳ/.test(haystack) ||
    data.every((item) => /^\d{4}$/.test(item.label.trim()))
  ) {
    return 'line'
  }

  const hasLongLabels = data.some((item) => item.label.length > 18)
  if (hasLongLabels || data.length > 6) {
    return 'horizontal-bar'
  }

  if (
    data.length >= 2 &&
    data.length <= 6 &&
    /cơ cấu|tỷ trọng|tình trạng|trạng thái|kết quả|xác nhận|phương thức|status|result/.test(
      haystack
    )
  ) {
    return 'donut'
  }

  return 'bar'
}

function buildChartData(rows: Cell[][]): ChartDatum[] {
  const entries = rows.filter((row): row is [Cell, number, ...Cell[]] => typeof row[1] === 'number')
  const labelCounts = new Map<string, number>()

  for (const [name] of entries) {
    const text = formatCellText(name)
    labelCounts.set(text, (labelCounts.get(text) ?? 0) + 1)
  }

  return entries.map(([name, value, dataset, source, updated], index) => {
    const baseLabel = formatCellText(name)
    const sourceParts = [dataset, source, updated]
      .filter((cell): cell is string | number => cell != null)
      .map(formatCellText)
    const sourceInfo = sourceParts.length ? sourceParts.join(' · ') : undefined
    const isDuplicateLabel = (labelCounts.get(baseLabel) ?? 0) > 1
    const displayLabel = isDuplicateLabel && dataset != null ? `${baseLabel} (${formatCellText(dataset)})` : baseLabel

    return {
      key: `${index}-${baseLabel}`,
      label: displayLabel,
      shortLabel: truncateLabel(displayLabel),
      value,
      sourceInfo,
    }
  })
}

export function AnalyticsCharts({
  report,
  columns,
  rows,
}: {
  report: AnalyticsReportMeta
  columns: string[]
  rows: Cell[][]
}) {
  const data = buildChartData(rows)
  if (!data.length) return null

  const primaryKind = detectChartKind(report, data)
  const metricLabel = columns[1] ?? 'Giá trị'
  const totalOnChart = data.reduce((sum, item) => sum + item.value, 0)

  // Biểu đồ bổ sung: nếu biểu đồ chính là bar/horizontal-bar và có 2..6 nhóm (hoặc tổng > 0),
  // hiển thị thêm Donut Chart cơ cấu tỷ trọng để cung cấp góc nhìn bổ sung.
  const showSecondaryDonut =
    (primaryKind === 'bar' || primaryKind === 'horizontal-bar') &&
    data.length >= 2 &&
    data.length <= 6 &&
    totalOnChart > 0

  return (
    <div className={showSecondaryDonut ? 'grid gap-4 lg:grid-cols-2' : 'space-y-4'}>
      <figure className="rounded-xl border bg-card p-4">
        <figcaption className="text-sm font-semibold text-foreground">{report.title}</figcaption>
        <p className="mb-3 text-xs text-muted-foreground">
          {metricLabel} · Biểu đồ phân tích chính
        </p>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {primaryKind === 'line' ? (
              <LineChart data={data} margin={{ top: 10, right: 20, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  formatter={(value) => [formatNumber(Number(value ?? 0)), metricLabel]}
                  labelFormatter={(_, payload) => {
                    const entry = payload?.[0]?.payload as ChartDatum | undefined
                    return entry?.label ?? ''
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#B5122B"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#B5122B' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            ) : primaryKind === 'donut' ? (
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={104}
                  paddingAngle={2}
                >
                  {data.map((entry, idx) => (
                    <RechartsCell
                      key={entry.key}
                      fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [formatNumber(Number(value ?? 0)), metricLabel]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            ) : primaryKind === 'horizontal-bar' ? (
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="shortLabel"
                  width={150}
                  tick={{ fontSize: 12, fill: '#334155' }}
                />
                <Tooltip
                  formatter={(value) => [formatNumber(Number(value ?? 0)), metricLabel]}
                  labelFormatter={(_, payload) => {
                    const entry = payload?.[0]?.payload as ChartDatum | undefined
                    return entry?.label ?? ''
                  }}
                />
                <Bar dataKey="value" fill="#B5122B" radius={[0, 4, 4, 0]} maxBarSize={28} />
              </BarChart>
            ) : (
              <BarChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  formatter={(value) => [formatNumber(Number(value ?? 0)), metricLabel]}
                  labelFormatter={(_, payload) => {
                    const entry = payload?.[0]?.payload as ChartDatum | undefined
                    return entry?.label ?? ''
                  }}
                />
                <Bar dataKey="value" fill="#B5122B" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
        {data.some((item) => item.sourceInfo) && (
          <ul className="mt-3 space-y-1 border-t pt-2 text-xs text-muted-foreground">
            {data
              .filter((item) => item.sourceInfo)
              .map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 break-words">{item.sourceInfo}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {formatNumber(item.value)}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </figure>

      {showSecondaryDonut && (
        <figure className="rounded-xl border bg-card p-4">
          <figcaption className="text-sm font-semibold text-foreground">
            Cơ cấu tỷ trọng · {report.title}
          </figcaption>
          <p className="mb-3 text-xs text-muted-foreground">
            Phân bổ tỷ trọng giữa các nhóm trên tập dữ liệu hiện tại
          </p>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={104}
                  paddingAngle={2}
                >
                  {data.map((entry, idx) => (
                    <RechartsCell
                      key={entry.key}
                      fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [formatNumber(Number(value ?? 0)), metricLabel]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </figure>
      )}
    </div>
  )
}
