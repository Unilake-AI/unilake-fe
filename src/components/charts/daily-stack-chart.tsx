'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { DailyCount } from '@/api/admin/system-status'
import { EmptyState, formatNumber } from '@/components/page/page-parts'

/** Màu đã kiểm tra mù màu (xanh dương ↔ đỏ ↔ xám); xám dưới 3:1 nên luôn có bảng số liệu. */
export const DAILY_COLORS = { ok: '#3b6fd4', failed: '#dc3c3d', other: '#9ca3af' } as const

export interface DailySeries {
  key: keyof typeof DAILY_COLORS
  label: string
}

export function shortDay(day: string) {
  const [, month, date] = day.split('-')
  return `${date}/${month}`
}

/** Cột theo ngày, xếp chồng các loại kết quả; kèm bảng số liệu để đọc không cần màu. */
export function DailyStackChart({
  data,
  series,
  unit,
  title,
}: {
  data: DailyCount[]
  series: DailySeries[]
  unit: string
  title: string
}) {
  const total = data.reduce(
    (sum, day) => sum + series.reduce((inner, { key }) => inner + day[key], 0),
    0
  )
  if (total === 0) return <EmptyState title={`Chưa có ${unit} nào trong 14 ngày qua`} />
  const rows = data.map((day) => ({ ...day, label: shortDay(day.day) }))
  const last = series[series.length - 1]?.key

  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-xs font-medium text-slate-600">{title}</figcaption>
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-700">
          {series.map(({ key, label }) => (
            <li key={key} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: DAILY_COLORS[key] }}
                aria-hidden="true"
              />
              {label}
            </li>
          ))}
        </ul>
      )}
      <div className="h-52 w-full min-w-0 [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          initialDimension={{ width: 320, height: 208 }}
        >
          <BarChart data={rows} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e7e7e7" />
            <XAxis
              dataKey="label"
              axisLine={{ stroke: '#c2c2c2' }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={12}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
            />
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted))' }}
              content={({ active, label }) => {
                const row = rows.find((item) => item.label === label)
                if (!active || !row || !series.some(({ key }) => row[key] > 0)) return null
                return (
                  <div className="rounded-md border bg-card px-3 py-2 text-xs text-foreground shadow-sm">
                    <p className="mb-1 font-semibold">{label}</p>
                    {series
                      .filter(({ key }) => row[key] > 0)
                      .map(({ key, label: name }) => (
                        <p key={key} className="flex items-center gap-1.5">
                          <span
                            className="size-2 rounded-sm"
                            style={{ backgroundColor: DAILY_COLORS[key] }}
                            aria-hidden="true"
                          />
                          {name}: {formatNumber(row[key])} {unit}
                        </p>
                      ))}
                  </div>
                )
              }}
            />
            {series.map(({ key, label }) => (
              <Bar
                key={key}
                dataKey={key}
                name={label}
                stackId="day"
                fill={DAILY_COLORS[key]}
                stroke="#ffffff"
                strokeWidth={1}
                maxBarSize={22}
                radius={key === last ? [4, 4, 0, 0] : 0}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-slate-600 hover:text-slate-900">
          Xem bảng số liệu
        </summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 font-medium">Ngày</th>
              {series.map(({ key, label }) => (
                <th key={key} className="py-1 text-right font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {rows
              .filter((row) => series.some(({ key }) => row[key] > 0))
              .map((row) => (
                <tr key={row.day}>
                  <td className="py-1">{row.label}</td>
                  {series.map(({ key }) => (
                    <td key={key} className="py-1 text-right">
                      {formatNumber(row[key])}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
