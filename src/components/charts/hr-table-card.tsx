'use client'

import { useSyncExternalStore } from 'react'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { HrTable } from '@/api/shared/hr-dashboard'
import { EmptyState, formatNumber } from '@/components/page/page-parts'

import { ChartCard } from './chart-card'
import { chartAxisNumber, chartPalette } from './chart-format'
import { HR_AVAILABILITY_TEXT } from './hr-chart-card'

const border = 'hsl(var(--border))'
const tick = { fill: 'hsl(var(--muted-foreground))', fontSize: 11 }
const motionQuery = '(prefers-reduced-motion: reduce)'

function supportsMotion() {
  return typeof window.matchMedia === 'function' && !window.matchMedia(motionQuery).matches
}

function subscribeMotion(callback: () => void) {
  const media = window.matchMedia?.(motionQuery)
  media?.addEventListener('change', callback)
  return () => media?.removeEventListener('change', callback)
}

function cell(value: number | string | null | undefined) {
  if (value == null) return '—'
  return typeof value === 'number' ? formatNumber(value) : value
}

function GroupedBars({ table, stacked }: { table: HrTable; stacked: boolean }) {
  const animate = useSyncExternalStore(subscribeMotion, supportsMotion, () => false)
  const data = table.rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(table.columns.map((column, index) => [column.key, row.values[index]])),
  }))
  const minWidth = Math.max(320, data.length * (stacked ? 56 : 28 * table.columns.length + 24))
  return (
    <figure className="min-w-0">
      <figcaption className="sr-only">
        {table.rows
          .map(
            (row) =>
              `${row.label}: ${table.columns
                .map((column, index) => `${column.label} ${row.values[index]}`)
                .join(', ')}`
          )
          .join('. ')}
      </figcaption>
      <div className="overflow-x-auto">
        <div className="h-64" style={{ minWidth }}>
          <ResponsiveContainer minWidth={0} initialDimension={{ width: minWidth, height: 256 }}>
            <BarChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
              <CartesianGrid vertical={false} stroke={border} strokeDasharray="3 5" />
              <XAxis
                dataKey="label"
                interval={0}
                tick={tick}
                tickLine={false}
                axisLine={{ stroke: border }}
              />
              <YAxis
                width="auto"
                allowDecimals={false}
                tick={tick}
                axisLine={false}
                tickLine={false}
                tickFormatter={chartAxisNumber}
              />
              <Tooltip
                cursor={{ fill: 'hsl(var(--muted))' }}
                formatter={(value) =>
                  typeof value === 'number'
                    ? `${formatNumber(value)} ${table.unit_label}`
                    : String(value)
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {table.columns.map((column, index) => (
                <Bar
                  key={column.key}
                  dataKey={column.key}
                  name={column.label}
                  fill={chartPalette[index % chartPalette.length]}
                  stackId={stacked ? 'stack' : undefined}
                  maxBarSize={stacked ? 46 : 22}
                  radius={stacked ? undefined : [3, 3, 0, 0]}
                  isAnimationActive={animate}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </figure>
  )
}

/**
 * Bảng chéo của dashboard nhân sự: biểu đồ cột nhóm (hoặc chồng) và bảng số liệu,
 * kèm cột Tổng và các cột phụ (tỷ lệ nữ, tuổi trung bình…).
 */
export function HrTableCard({
  table,
  title,
  chart = 'grouped',
  loading,
  onRetry,
  retrying,
  className,
}: {
  table?: HrTable
  title?: string
  chart?: 'grouped' | 'stacked' | 'none'
  loading?: boolean
  onRetry?: () => void
  retrying?: boolean
  className?: string
}) {
  const heading = title ?? table?.title ?? 'Bảng số liệu'
  if (loading || onRetry || !table) {
    return (
      <ChartCard
        title={heading}
        className={className}
        loading={loading}
        onRetry={onRetry}
        retrying={retrying}
        empty={!loading && !onRetry ? 'Chưa có dữ liệu' : undefined}
      />
    )
  }
  return (
    <ChartCard title={heading} subtitle={table.description} className={className}>
      {table.availability_status !== 'AVAILABLE' ? (
        <EmptyState
          title={HR_AVAILABILITY_TEXT[table.availability_status]}
          description={table.note ?? undefined}
        />
      ) : (
        <div className="space-y-3">
          {chart !== 'none' && <GroupedBars table={table} stacked={chart === 'stacked'} />}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th scope="col" className="px-3 py-2">
                    {table.row_header}
                  </th>
                  {table.columns.map((column) => (
                    <th key={column.key} scope="col" className="px-3 py-2 text-right">
                      {column.label}
                    </th>
                  ))}
                  {table.show_total && (
                    <th scope="col" className="px-3 py-2 text-right">
                      Tổng
                    </th>
                  )}
                  {table.extra_columns.map((column) => (
                    <th key={column.key} scope="col" className="px-3 py-2 text-right">
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {table.rows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50/70">
                    <th scope="row" className="px-3 py-2 font-medium text-[#172033]">
                      {row.label}
                    </th>
                    {row.values.map((value, index) => (
                      <td
                        key={table.columns[index]?.key ?? index}
                        className={`px-3 py-2 text-right ${value ? 'text-slate-700' : 'text-slate-300'}`}
                      >
                        {cell(value)}
                      </td>
                    ))}
                    {table.show_total && (
                      <td className="px-3 py-2 text-right font-semibold">{cell(row.total)}</td>
                    )}
                    {table.extra_columns.map((column) => (
                      <td key={column.key} className="px-3 py-2 text-right text-slate-700">
                        {cell(row.extra[column.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {table.note && <p className="text-xs text-muted-foreground">{table.note}</p>}
        </div>
      )}
    </ChartCard>
  )
}
