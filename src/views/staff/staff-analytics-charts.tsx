'use client'

import Link from 'next/link'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { staffBusinessHref } from '@/api/staff/dashboard'
import type { StaffDashboard } from '@/api/staff/dashboard'
import { Card, EmptyState, formatNumber } from '@/components/page/page-parts'

const PALETTE = ['#2563EB', '#0F766E', '#D97706', '#4F46E5', '#BE123C', '#64748B']

const BUSINESS_LABELS: Record<string, string> = {
  ACTIVE: 'Đang công tác',
  INACTIVE: 'Ngừng công tác',
  RESIGNED: 'Đã thôi việc',
  RETIRED: 'Đã nghỉ hưu',
  APPLIED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  ACCEPTED: 'Trúng tuyển',
  REJECTED: 'Không trúng tuyển',
  WITHDRAWN: 'Đã rút hồ sơ',
}

function pointLabel(raw: string | null) {
  if (!raw) return 'Chưa phân loại'
  return BUSINESS_LABELS[raw] ?? raw
}

function truncate(text: string, max = 20) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

export function StaffAnalyticsCharts({
  domain,
  charts,
}: {
  domain: string
  charts: StaffDashboard['charts']
}) {
  if (!charts.length) return null

  return (
    <div className={charts.length === 1 ? 'w-full' : 'grid gap-4 md:grid-cols-2'}>
      {charts.map((chart) => {
        const points = chart.points.map((p) => ({
          ...p,
          displayLabel: pointLabel(p.label),
          shortLabel: truncate(pointLabel(p.label)),
        }))

        if (!points.length) {
          return (
            <Card key={chart.label} title={chart.label}>
              <EmptyState title="Chưa có dữ liệu phù hợp" />
            </Card>
          )
        }

        // Nếu chỉ có 1 category, hiển thị compact KPI thay vì biểu đồ lớn
        const single = points[0]
        if (points.length === 1 && single) {
          return (
            <Card key={chart.label} title={chart.label}>
              <div className="p-4">
                <Link
                  href={staffBusinessHref(domain, single.drilldown)}
                  className="block rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition-colors hover:border-[#BE123C]/40 hover:bg-[#FFF1F2]/40"
                >
                  <p className="text-xs font-medium text-[#64748B]">{single.displayLabel}</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#172033]">
                    {formatNumber(single.value)}{' '}
                    <span className="text-sm font-normal text-[#64748B]">{chart.unit}</span>
                  </p>
                </Link>
              </div>
            </Card>
          )
        }

        const isDonut =
          points.length <= 5 &&
          /khoa|cơ cấu|tình trạng|trạng thái|kết quả|xác nhận|phương thức/i.test(chart.label)

        return (
          <Card key={chart.label} title={`${chart.label} (${chart.unit})`}>
            <div className="p-4">
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {isDonut ? (
                    <PieChart>
                      <Pie
                        data={points}
                        dataKey="value"
                        nameKey="displayLabel"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={88}
                        paddingAngle={2}
                      >
                        {points.map((p, idx) => (
                          <Cell key={p.displayLabel} fill={PALETTE[idx % PALETTE.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [formatNumber(Number(value ?? 0)), chart.unit]}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  ) : (
                    <BarChart
                      data={points}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis
                        type="category"
                        dataKey="shortLabel"
                        width={120}
                        tick={{ fontSize: 11, fill: '#172033' }}
                      />
                      <Tooltip
                        formatter={(value) => [formatNumber(Number(value ?? 0)), chart.unit]}
                        labelFormatter={(_, payload) => {
                          const item = payload?.[0]?.payload as
                            { displayLabel?: string } | undefined
                          return item?.displayLabel ?? ''
                        }}
                      />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22}>
                        {points.map((p, idx) => (
                          <Cell key={p.displayLabel} fill={PALETTE[idx % PALETTE.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs">
                {points.slice(0, 5).map((p) => (
                  <li key={p.displayLabel}>
                    <Link
                      href={staffBusinessHref(domain, p.drilldown)}
                      className="flex items-center justify-between gap-2 rounded px-1.5 py-1 text-[#172033] hover:bg-slate-100"
                    >
                      <span className="truncate">{p.displayLabel}</span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {formatNumber(p.value)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
