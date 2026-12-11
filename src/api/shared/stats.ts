import type { AvailabilityStatus } from '@/api/manager/analytics'

/**
 * Hợp đồng chung của các API thống kê `/stats` (BE: app/shared/stats_contracts.py).
 * `value: null` kèm `NOT_EVALUATED` nghĩa là chưa đủ dữ liệu để kết luận, không phải 0.
 */
export type StatKpiCard = {
  key: string
  label: string
  value: number | null
  unit: string
  unit_label: string
  availability_status: AvailabilityStatus
  delta_value?: number | null
  delta_pct?: number | null
  note?: string | null
  numerator?: number | null
  denominator?: number | null
}

export type StatChartPoint = {
  key: string | null
  label: string
  value: number
  extra?: Record<string, number | string | boolean | null>
}

export type StatChartType =
  'bar' | 'line' | 'donut' | 'stacked_bar' | 'funnel' | 'histogram' | 'table'

export type StatChart = {
  chart_id: string
  title: string
  chart_type: StatChartType
  counting_unit: string
  unit_label: string
  data_source: string
  availability_status: AvailabilityStatus
  items: StatChartPoint[]
  series?: { series_key: string; label: string; unit: string; points: StatChartPoint[] }[]
  note?: string | null
}

export type StatsEnvelope = {
  role_scope: string
  domain: string
  data_freshness: string | null
  availability_status: AvailabilityStatus
  kpis: StatKpiCard[]
  charts: StatChart[]
  unsupported: { feature_key: string; label: string; reason: string }[]
  note?: string | null
}

export function findStatKpi(envelope: StatsEnvelope | undefined, key: string) {
  return envelope?.kpis.find((kpi) => kpi.key === key)
}

export function findStatChart(envelope: StatsEnvelope | undefined, chartId: string) {
  return envelope?.charts.find((chart) => chart.chart_id === chartId)
}
