'use client'

import Link from 'next/link'

import { AlertTriangle, ClipboardList, FileWarning, UserX, Users } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { AvailabilityStatus, ManagerChart, ManagerMetricValue } from '@/api/manager/analytics'
import { chartBrand } from '@/components/charts/chart-format'
import { formatNumber } from '@/components/page/page-parts'

import { CompactChartCard, MetricAvailabilityState } from './metric-availability-state'

export function PassRateByMajorChart({ chart }: { chart?: ManagerChart }) {
  const items = (chart?.items ?? []).slice(0, 8).map((it) => ({
    label: it.label.length > 18 ? `${it.label.slice(0, 17)}…` : it.label,
    fullLabel: it.label,
    value: it.value,
    passed: it.extra?.passed_count,
    failed: it.extra?.failed_count,
    graded: it.extra?.graded_count,
  }))

  return (
    <CompactChartCard
      title="Tỷ lệ học phần đạt theo ngành"
      right={
        <Link
          href="/manager/academic/grades"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
          Xem chi tiết
        </Link>
      }
      availability={items.length > 0 ? 'AVAILABLE' : chart ? 'NO_DATA' : 'UNSUPPORTED_API'}
      emptyReason={
        chart
          ? 'Chưa có dữ liệu điểm tổng kết theo ngành trong phạm vi lọc.'
          : 'Chưa có API tổng hợp tỷ lệ học phần đạt theo từng ngành.'
      }
    >
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={items} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" width={42} />
            <Tooltip
              formatter={(value, _name, props) => {
                const payload = props.payload as {
                  passed?: number | string | null
                  failed?: number | string | null
                  graded?: number | string | null
                }
                const extraParts: string[] = []
                if (payload?.passed != null) extraParts.push(`Đạt: ${payload.passed}`)
                if (payload?.failed != null) extraParts.push(`Không đạt: ${payload.failed}`)
                if (payload?.graded != null) extraParts.push(`Đã có KQ: ${payload.graded}`)
                const suffix = extraParts.length > 0 ? ` (${extraParts.join(' · ')})` : ''
                return [`${formatNumber(Number(value ?? 0))}%${suffix}`, 'Tỷ lệ đạt']
              }}
              labelFormatter={(_, payload) => {
                const item = payload?.[0]?.payload as { fullLabel?: string } | undefined
                return item?.fullLabel ?? ''
              }}
            />
            <Bar dataKey="value" fill={chartBrand.primary} radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </CompactChartCard>
  )
}

export function AcademicAlertList({
  ungradedEnrollments,
  unassignedSectionsCount,
  unassignedSectionsSupported,
  studentsMissingInfo,
  openIssuesCount,
  datasetsWithIssuesCount,
}: {
  ungradedEnrollments?: ManagerMetricValue
  unassignedSectionsCount: number | null
  unassignedSectionsSupported: boolean
  studentsMissingInfo?: ManagerMetricValue
  openIssuesCount: number | null
  datasetsWithIssuesCount: number | null
}) {
  const hasUngraded =
    ungradedEnrollments?.availability_status === 'AVAILABLE' && ungradedEnrollments.value != null

  const items: {
    id: string
    icon: React.ReactNode
    label: string
    value: string | null
    status: AvailabilityStatus
    attention: boolean
    href: string
  }[] = [
    {
      id: 'missing-grades',
      icon: <ClipboardList className="size-4 text-[#D97706]" aria-hidden="true" />,
      label: 'Lượt đăng ký chưa cập nhật kết quả',
      value: hasUngraded ? `${formatNumber(ungradedEnrollments.value)} lượt` : null,
      status:
        ungradedEnrollments?.availability_status &&
        ungradedEnrollments.availability_status !== 'AVAILABLE'
          ? ungradedEnrollments.availability_status
          : 'NO_DATA',
      attention: hasUngraded && ungradedEnrollments.value! > 0,
      href: '/manager/academic/grades',
    },
    {
      id: 'unassigned-sections',
      icon: <UserX className="size-4 text-[#D97706]" aria-hidden="true" />,
      label: 'Lớp học phần chưa phân công giảng viên',
      value:
        unassignedSectionsCount != null ? `${formatNumber(unassignedSectionsCount)} lớp` : null,
      status: unassignedSectionsSupported ? 'NO_DATA' : 'UNSUPPORTED_API',
      attention: unassignedSectionsCount != null && unassignedSectionsCount > 0,
      href: '/manager/academic/teaching',
    },
    {
      id: 'student-missing-info',
      icon: <Users className="size-4 text-[#64748B]" aria-hidden="true" />,
      label: 'Hồ sơ sinh viên thiếu thông tin bắt buộc',
      value:
        studentsMissingInfo?.availability_status === 'AVAILABLE' &&
        studentsMissingInfo.value != null
          ? `${formatNumber(studentsMissingInfo.value)} hồ sơ`
          : null,
      status:
        studentsMissingInfo?.availability_status &&
        studentsMissingInfo.availability_status !== 'AVAILABLE'
          ? studentsMissingInfo.availability_status
          : 'UNSUPPORTED_API',
      attention:
        studentsMissingInfo?.availability_status === 'AVAILABLE' &&
        (studentsMissingInfo.value ?? 0) > 0,
      href: '/manager/academic/scale',
    },
    {
      id: 'quality-issues',
      icon: <FileWarning className="size-4 text-[#DC2626]" aria-hidden="true" />,
      label: 'Vấn đề chất lượng dữ liệu chưa xử lý',
      value:
        openIssuesCount != null
          ? `${formatNumber(openIssuesCount)} yêu cầu${
              datasetsWithIssuesCount != null && datasetsWithIssuesCount > 0
                ? ` (${formatNumber(datasetsWithIssuesCount)} bộ)`
                : ''
            }`
          : null,
      status: 'NO_DATA' as const,
      attention: (openIssuesCount ?? 0) > 0,
      href: '/manager/issues',
    },
  ]

  return (
    <CompactChartCard
      title="Vấn đề cần quan tâm"
      right={
        <Link
          href="/manager/issues"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
          Xem chi tiết
        </Link>
      }
    >
      <ul className="divide-y divide-slate-100">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
            <Link
              href={item.href}
              className="flex min-w-0 items-center gap-2.5 text-[13px] text-slate-700 hover:text-[#BE123C]"
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate font-medium">{item.label}</span>
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              {item.attention && (
                <AlertTriangle className="size-3.5 text-[#D97706]" aria-label="Cần chú ý" />
              )}
              {item.value != null ? (
                <span className="text-[13px] font-semibold tabular-nums text-[#172033]">
                  {item.value}
                </span>
              ) : (
                <MetricAvailabilityState status={item.status} compact />
              )}
            </div>
          </li>
        ))}
      </ul>
    </CompactChartCard>
  )
}
