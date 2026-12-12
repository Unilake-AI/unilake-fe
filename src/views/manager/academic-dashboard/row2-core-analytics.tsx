'use client'

import Link from 'next/link'

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { ManagerChart, ManagerMetricValue } from '@/api/manager/analytics'
import { chartBrand, chartPalette } from '@/components/charts/chart-format'
import { formatNumber } from '@/components/page/page-parts'

import { CompactChartCard, MetricAvailabilityState } from './metric-availability-state'

export function StudentDistributionChart({ chart }: { chart?: ManagerChart }) {
  const rawItems = (chart?.items ?? []).filter((it) => it.value > 0)
  const total = rawItems.reduce((sum, it) => sum + it.value, 0)

  let segments: { label: string; value: number }[] = []
  if (rawItems.length <= 5) {
    segments = rawItems.map((it) => ({ label: it.label, value: it.value }))
  } else {
    const sorted = [...rawItems].sort((a, b) => b.value - a.value)
    const top4 = sorted.slice(0, 4).map((it) => ({ label: it.label, value: it.value }))
    const otherSum = sorted.slice(4).reduce((sum, it) => sum + it.value, 0)
    segments = otherSum > 0 ? [...top4, { label: 'Khác', value: otherSum }] : top4
  }

  return (
    <CompactChartCard
      title="Cơ cấu sinh viên theo khoa"
      right={
        <Link
          href="/manager/academic/scale"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
          Chi tiết
        </Link>
      }
      availability={!chart || rawItems.length === 0 ? 'NO_DATA' : 'AVAILABLE'}
      emptyReason="Chưa có dữ liệu phân bổ sinh viên theo khoa."
    >
      <div className="grid items-center gap-3 sm:grid-cols-12">
        <div className="relative h-[180px] w-full sm:col-span-6">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={segments}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={48}
                outerRadius={72}
                paddingAngle={segments.length > 1 ? 2 : 0}
              >
                {segments.map((s, idx) => (
                  <Cell
                    key={s.label}
                    fill={chartPalette[idx % chartPalette.length]}
                  />
                ))}
              </Pie>
              <Tooltip
                formatter={(value) => {
                  const num = Number(value ?? 0)
                  const pct = total > 0 ? Math.round((num / total) * 1000) / 10 : 0
                  return [`${formatNumber(num)} sinh viên (${pct}%)`, 'Quy mô']
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-bold tabular-nums text-[#172033]">
              {formatNumber(total)}
            </span>
            <span className="text-[10px] font-medium text-[#64748B]">sinh viên</span>
          </div>
        </div>

        <ul className="space-y-1.5 text-xs sm:col-span-6">
          {segments.map((s, idx) => {
            const pct = total > 0 ? Math.round((s.value / total) * 1000) / 10 : 0
            return (
              <li key={s.label} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: chartPalette[idx % chartPalette.length] }}
                  />
                  <span className="truncate text-slate-700" title={s.label}>
                    {s.label}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-[#172033]">
                  {formatNumber(s.value)} ({pct}%)
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </CompactChartCard>
  )
}

export function StudentScaleTrendChart({ chart }: { chart?: ManagerChart }) {
  const points = (chart?.items ?? []).map((it) => ({
    label: it.label,
    value: it.value,
  }))
  const hasSeries = points.length >= 2

  return (
    <CompactChartCard
      title="Xu hướng quy mô đào tạo"
      availability={hasSeries ? 'AVAILABLE' : chart ? 'NO_DATA' : 'UNSUPPORTED_API'}
      emptyReason={
        chart && points.length === 1
          ? 'Chỉ có 1 mốc thời gian, không vẽ đường xu hướng giả định.'
          : 'Chưa có API chuỗi thời gian lịch sử quy mô sinh viên theo nhiều kỳ.'
      }
    >
      <div className="h-[180px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="academicScaleFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={chartBrand.light} stopOpacity={0.22} />
                <stop offset="95%" stopColor={chartBrand.light} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} width={40} />
            <Tooltip
              formatter={(value) => [
                `${formatNumber(Number(value ?? 0))} ${chart?.unit_label ?? 'sinh viên'}`,
                'Quy mô',
              ]}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={chartBrand.primary}
              strokeWidth={2}
              fill="url(#academicScaleFill)"
              dot={{ r: 3, fill: chartBrand.primary }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </CompactChartCard>
  )
}

function ProgressItem({
  label,
  pctValue,
  fractionText,
  metric,
  barColor,
}: {
  label: string
  pctValue: number | null
  fractionText?: string
  metric?: ManagerMetricValue
  barColor: string
}) {
  const unavailableStatus =
    pctValue == null
      ? metric?.availability_status && metric.availability_status !== 'AVAILABLE'
        ? metric.availability_status
        : metric
          ? 'NO_DATA'
          : 'UNSUPPORTED_API'
      : 'AVAILABLE'

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        {pctValue != null ? (
          <span className="font-semibold tabular-nums text-[#172033]">
            {fractionText ? `${fractionText} · ` : ''}
            {formatNumber(pctValue)}%
          </span>
        ) : (
          <MetricAvailabilityState status={unavailableStatus} compact />
        )}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        {pctValue != null && (
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${Math.min(100, Math.max(0, pctValue))}%` }}
          />
        )}
      </div>
    </div>
  )
}

export function KeyMetricsProgress({
  activeStudents,
  uniqueStudents,
  passRate,
  passedEnrollments,
  failedEnrollments,
  gradeCompletionRate,
  gradedEnrollments,
  totalEnrollments,
  lecturerAssignmentRate,
  assignedClasses,
  totalClasses,
}: {
  activeStudents?: ManagerMetricValue
  uniqueStudents?: ManagerMetricValue
  passRate?: ManagerMetricValue
  passedEnrollments?: ManagerMetricValue
  failedEnrollments?: ManagerMetricValue
  gradeCompletionRate?: ManagerMetricValue
  gradedEnrollments?: ManagerMetricValue
  totalEnrollments?: ManagerMetricValue
  lecturerAssignmentRate?: ManagerMetricValue
  assignedClasses?: ManagerMetricValue
  totalClasses?: ManagerMetricValue
}) {
  const activeRatio =
    activeStudents?.availability_status === 'AVAILABLE' &&
    uniqueStudents?.availability_status === 'AVAILABLE' &&
    activeStudents.value != null &&
    uniqueStudents.value != null &&
    uniqueStudents.value > 0
      ? Math.round((activeStudents.value / uniqueStudents.value) * 1000) / 10
      : null

  const activeFraction =
    activeRatio != null
      ? `${formatNumber(activeStudents!.value)}/${formatNumber(uniqueStudents!.value)}`
      : undefined

  const passPct =
    passRate?.availability_status === 'AVAILABLE' && passRate.value != null ? passRate.value : null
  const decidedTotal =
    passedEnrollments?.availability_status === 'AVAILABLE' &&
    failedEnrollments?.availability_status === 'AVAILABLE' &&
    passedEnrollments.value != null &&
    failedEnrollments.value != null
      ? passedEnrollments.value + failedEnrollments.value
      : null
  const passFraction =
    passPct != null && decidedTotal != null
      ? `${formatNumber(passedEnrollments!.value)}/${formatNumber(decidedTotal)}`
      : undefined

  const completionPct =
    gradeCompletionRate?.availability_status === 'AVAILABLE' && gradeCompletionRate.value != null
      ? gradeCompletionRate.value
      : null
  const completionFraction =
    completionPct != null &&
    gradedEnrollments?.availability_status === 'AVAILABLE' &&
    totalEnrollments?.availability_status === 'AVAILABLE' &&
    gradedEnrollments.value != null &&
    totalEnrollments.value != null
      ? `${formatNumber(gradedEnrollments.value)}/${formatNumber(totalEnrollments.value)}`
      : undefined

  const assignmentPct =
    lecturerAssignmentRate?.availability_status === 'AVAILABLE' &&
    lecturerAssignmentRate.value != null
      ? lecturerAssignmentRate.value
      : assignedClasses?.availability_status === 'AVAILABLE' &&
          totalClasses?.availability_status === 'AVAILABLE' &&
          assignedClasses.value != null &&
          totalClasses.value != null &&
          totalClasses.value > 0
        ? Math.round((assignedClasses.value / totalClasses.value) * 1000) / 10
        : null

  const assignmentFraction =
    assignmentPct != null &&
    assignedClasses?.value != null &&
    totalClasses?.value != null
      ? `${formatNumber(assignedClasses.value)}/${formatNumber(totalClasses.value)}`
      : undefined

  return (
    <CompactChartCard title="Chỉ số trọng tâm">
      <div className="space-y-3.5">
        <ProgressItem
          label="Tỷ lệ sinh viên đang học"
          pctValue={activeRatio}
          fractionText={activeFraction}
          metric={activeStudents ?? uniqueStudents}
          barColor="bg-rose-700"
        />
        <ProgressItem
          label="Tỷ lệ học phần đạt"
          pctValue={passPct}
          fractionText={passFraction}
          metric={passRate}
          barColor="bg-rose-600"
        />
        <ProgressItem
          label="Tiến độ cập nhật kết quả"
          pctValue={completionPct}
          fractionText={completionFraction}
          metric={gradeCompletionRate}
          barColor="bg-rose-700"
        />
        <ProgressItem
          label="Tiến độ phân công giảng viên"
          pctValue={assignmentPct}
          fractionText={assignmentFraction}
          metric={lecturerAssignmentRate}
          barColor="bg-rose-500"
        />
      </div>
    </CompactChartCard>
  )
}
