'use client'

import Link from 'next/link'

import type { ManagerChart, ManagerMetricValue } from '@/api/manager/analytics'
import { formatNumber } from '@/components/page/page-parts'

import { CompactChartCard, MetricAvailabilityState } from './metric-availability-state'

export function FacultyPerformanceTable({ chart }: { chart?: ManagerChart }) {
  const rows = (chart?.items ?? []).slice(0, 5)
  const hasPrevComparison = rows.some((r) => r.extra?.previous_delta != null)

  return (
    <CompactChartCard
      title="So sánh kết quả đào tạo theo khoa"
      right={
        <Link
          href="/manager/academic/grades"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
          Xem tất cả
        </Link>
      }
      availability={rows.length > 0 ? 'AVAILABLE' : chart ? 'NO_DATA' : 'UNSUPPORTED_API'}
      emptyReason={
        chart
          ? 'Chưa có dữ liệu kết quả đào tạo theo khoa trong phạm vi lọc.'
          : 'Chưa có API tổng hợp tỷ lệ đạt và tiến độ cập nhật kết quả theo khoa.'
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-slate-200 text-xs font-semibold text-[#64748B]">
            <tr>
              <th className="py-2 pr-3">Tên khoa</th>
              <th className="px-3 py-2 text-right">Tỷ lệ học phần đạt</th>
              <th className="px-3 py-2 text-right">Tiến độ cập nhật KQ</th>
              <th className="px-3 py-2 text-right">Số lượt có KQ</th>
              {hasPrevComparison && <th className="py-2 pl-3 text-right">So với kỳ trước</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const passRate = r.extra?.pass_rate ?? r.value
              const completionRate = r.extra?.completion_rate
              const gradedCount = r.extra?.graded_count
              const delta = r.extra?.previous_delta
              return (
                <tr key={r.key || r.label} className="hover:bg-slate-50/70">
                  <td className="py-2 pr-3 font-medium text-[#172033]">{r.label}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#059669]">
                    {passRate != null ? `${formatNumber(Number(passRate))}%` : '—'}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                    {completionRate != null ? `${formatNumber(Number(completionRate))}%` : '—'}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                    {gradedCount != null ? formatNumber(Number(gradedCount)) : '—'}
                  </td>
                  {hasPrevComparison && (
                    <td className="py-2 pl-3 text-right tabular-nums text-slate-700">
                      {delta != null ? `${Number(delta) >= 0 ? '+' : ''}${delta}%` : '—'}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </CompactChartCard>
  )
}

export function TeachingOperationSummary({
  totalClasses,
  totalEnrollments,
  enrolledStudents,
  assignedClasses,
  unassignedClassesCount,
}: {
  totalClasses?: ManagerMetricValue
  totalEnrollments?: ManagerMetricValue
  enrolledStudents?: ManagerMetricValue
  assignedClasses?: ManagerMetricValue
  unassignedClassesCount: number | null
}) {
  const classesVal =
    totalClasses?.availability_status === 'AVAILABLE' && totalClasses.value != null
      ? totalClasses.value
      : null
  const enrollmentsVal =
    totalEnrollments?.availability_status === 'AVAILABLE' && totalEnrollments.value != null
      ? totalEnrollments.value
      : null
  const studentsVal =
    enrolledStudents?.availability_status === 'AVAILABLE' && enrolledStudents.value != null
      ? enrolledStudents.value
      : null

  // Only compute average class size when both metrics are AVAILABLE and share the same filter scope
  const sameScope =
    totalClasses &&
    totalEnrollments &&
    JSON.stringify(totalClasses.supported_filters) ===
      JSON.stringify(totalEnrollments.supported_filters)

  const avgClassSize =
    sameScope && classesVal != null && classesVal > 0 && enrollmentsVal != null
      ? Math.round((enrollmentsVal / classesVal) * 10) / 10
      : null

  const assignedVal =
    assignedClasses?.availability_status === 'AVAILABLE' && assignedClasses.value != null
      ? assignedClasses.value
      : classesVal != null && unassignedClassesCount != null
        ? Math.max(0, classesVal - unassignedClassesCount)
        : null

  const assignmentPct =
    assignedVal != null && classesVal != null && classesVal > 0
      ? Math.round((assignedVal / classesVal) * 1000) / 10
      : null

  const rows: {
    label: string
    value: string | null
    fallbackStatus: 'NO_DATA' | 'NOT_EVALUATED' | 'UNSUPPORTED_API' | 'UNPUBLISHED'
  }[] = [
    {
      label: 'Tổng lớp học phần',
      value: classesVal != null ? `${formatNumber(classesVal)} lớp` : null,
      fallbackStatus:
        totalClasses?.availability_status && totalClasses.availability_status !== 'AVAILABLE'
          ? totalClasses.availability_status
          : 'NO_DATA',
    },
    {
      label: 'Tổng lượt đăng ký',
      value: enrollmentsVal != null ? `${formatNumber(enrollmentsVal)} lượt` : null,
      fallbackStatus:
        totalEnrollments?.availability_status &&
        totalEnrollments.availability_status !== 'AVAILABLE'
          ? totalEnrollments.availability_status
          : 'NO_DATA',
    },
    {
      label: 'Số sinh viên đăng ký duy nhất',
      value: studentsVal != null ? `${formatNumber(studentsVal)} sinh viên` : null,
      fallbackStatus:
        enrolledStudents?.availability_status &&
        enrolledStudents.availability_status !== 'AVAILABLE'
          ? enrolledStudents.availability_status
          : 'NO_DATA',
    },
    {
      label: 'Sĩ số trung bình / lớp',
      value: avgClassSize != null ? `${formatNumber(avgClassSize)} sv/lớp` : null,
      fallbackStatus: 'NO_DATA',
    },
    {
      label: 'Tiến độ phân công giảng viên',
      value:
        assignmentPct != null && assignedVal != null && classesVal != null
          ? `${formatNumber(assignedVal)}/${formatNumber(classesVal)} lớp (${formatNumber(assignmentPct)}%)`
          : null,
      fallbackStatus: 'UNSUPPORTED_API',
    },
  ]

  return (
    <CompactChartCard
      title="Tình hình tổ chức giảng dạy"
      right={
        <Link
          href="/manager/academic/teaching"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
          Xem chi tiết
        </Link>
      }
    >
      <dl className="divide-y divide-slate-100">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3 py-2.5 text-[13px] first:pt-0 last:pb-0"
          >
            <dt className="font-medium text-slate-600">{row.label}</dt>
            <dd className="font-semibold tabular-nums text-[#172033]">
              {row.value != null ? (
                row.value
              ) : (
                <MetricAvailabilityState status={row.fallbackStatus} compact />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </CompactChartCard>
  )
}
