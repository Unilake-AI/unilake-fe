'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'

import { http } from '@/api/http'
import type { StaffDashboard } from '@/api/staff/dashboard'
import { ChartCard } from '@/components/charts/chart-card'
import { chartValue } from '@/components/charts/chart-format'
import { ComparisonChart } from '@/components/charts/dashboard-charts'
import { EmptyState, formatNumber } from '@/components/page/page-parts'

import { StaffAnalyticsCharts } from './staff-analytics-charts'

type RecordRow = Record<string, string | number | boolean | null>
type Page = { items: RecordRow[]; total: number }

const scoreFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

export function AcademicPerformanceAnalytics({
  dashboard,
  hasBusinessFilters,
}: {
  dashboard: StaffDashboard
  hasBusinessFilters: boolean
}) {
  const grades = useQuery({
    enabled: !hasBusinessFilters,
    queryKey: ['academic-perf-grades', dashboard.dataset_id],
    queryFn: async () =>
      (
        await http.get<Page>('/staff/business/academic/grades', {
          params: { limit: 100, dataset_id: dashboard.dataset_id || undefined },
        })
      )?.data ?? { items: [], total: 0 },
    retry: false,
  })

  const enrollments = useQuery({
    enabled: !hasBusinessFilters,
    queryKey: ['academic-perf-enrollments', dashboard.dataset_id],
    queryFn: async () =>
      (
        await http.get<Page>('/staff/business/academic/enrollments', {
          params: { limit: 1, dataset_id: dashboard.dataset_id || undefined },
        })
      )?.data ?? { items: [], total: 0 },
    retry: false,
  })

  const gradeItems = grades.data?.items ?? []
  const scores = gradeItems.flatMap(({ total_score }) => {
    if (typeof total_score !== 'number' && (typeof total_score !== 'string' || !total_score.trim()))
      return []
    const score = Number(total_score)
    return Number.isFinite(score) ? [score] : []
  })

  const avgScore =
    scores.length > 0
      ? scoreFormat.format(scores.reduce((sum, v) => sum + v, 0) / scores.length)
      : null

  const totalGrades = grades.data?.total ?? 0
  const totalEnrollments = enrollments.data?.total
  const completionPct =
    totalEnrollments != null && totalEnrollments > 0
      ? Math.min(100, Math.round((totalGrades / totalEnrollments) * 100))
      : null

  const buckets = [
    { label: '< 4,0', value: scores.filter((s) => s < 4).length },
    { label: '4,0 – < 5,5', value: scores.filter((s) => s >= 4 && s < 5.5).length },
    { label: '5,5 – < 7,0', value: scores.filter((s) => s >= 5.5 && s < 7).length },
    { label: '7,0 – < 8,5', value: scores.filter((s) => s >= 7 && s < 8.5).length },
    { label: '≥ 8,5', value: scores.filter((s) => s >= 8.5).length },
  ]

  return (
    <div className="space-y-4">
      {dashboard.charts.length > 0 && (
        <StaffAnalyticsCharts domain="academic" charts={dashboard.charts.slice(0, 1)} />
      )}

      <ChartCard
        title="Phân tích kết quả học tập"
        loading={!hasBusinessFilters && grades.isPending}
        onRetry={!hasBusinessFilters && grades.isError ? () => void grades.refetch() : undefined}
        retrying={grades.isFetching}
        right={
          <Link
            href="/staff/academic/grades"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#BE123C] hover:underline"
          >
            <span>Mở Bảng điểm</span>
            <ArrowRight className="size-3.5" />
          </Link>
        }
      >
        {hasBusinessFilters ? (
          <EmptyState
            title="Phân bố điểm chỉ hỗ trợ lọc theo nguồn dữ liệu"
            description="Xóa bộ lọc nghiệp vụ để xem phân bố điểm của nguồn đang chọn."
          />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-xs text-slate-500">Đã có điểm / Đăng ký</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#172033]">
                  {formatNumber(totalGrades)} / {formatNumber(totalEnrollments)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-xs text-slate-500">Tỷ lệ hoàn thành nhập điểm</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#172033]">
                  {completionPct != null ? chartValue(completionPct, '%') : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-xs text-slate-500">Điểm TB (mẫu hiện tại)</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#172033]">
                  {avgScore ?? '—'}
                </p>
              </div>
            </div>

            {scores.length === 0 ? (
              <EmptyState title="Chưa có bản ghi điểm tổng kết" />
            ) : (
              <div>
                <p className="mb-2 text-xs font-medium text-slate-500">
                  Phân bố điểm tổng kết ({scores.length} bản ghi gần nhất)
                </p>
                <ComparisonChart points={buckets} unit="bản ghi" orientation="column" />
              </div>
            )}
            {enrollments.isError && (
              <button
                type="button"
                onClick={() => void enrollments.refetch()}
                className="text-xs text-primary underline"
              >
                Thử tải lại tổng số lượt đăng ký
              </button>
            )}
          </div>
        )}
      </ChartCard>
    </div>
  )
}
