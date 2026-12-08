'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { http } from '@/api/http'
import type { StaffDashboard } from '@/api/staff/dashboard'
import { Card, EmptyState, ErrorState, LoadingState, formatNumber } from '@/components/page/page-parts'

import { StaffAnalyticsCharts } from './staff-analytics-charts'

type RecordRow = Record<string, string | number | boolean | null>
type Page = { items: RecordRow[]; total: number }

export function AcademicPerformanceAnalytics({
  dashboard,
}: {
  dashboard: StaffDashboard
}) {
  const grades = useQuery({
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
  const scores = gradeItems
    .map((g) => (typeof g.total_score === 'number' ? g.total_score : Number(g.total_score)))
    .filter((v) => Number.isFinite(v))

  const avgScore =
    scores.length > 0
      ? (scores.reduce((sum, v) => sum + v, 0) / scores.length).toFixed(2)
      : null

  const totalGrades = grades.data?.total ?? 0
  const totalEnrollments = enrollments.data?.total ?? 0
  const completionPct =
    totalEnrollments > 0 ? Math.min(100, Math.round((totalGrades / totalEnrollments) * 100)) : null

  const buckets = [
    { range: '< 4.0', count: scores.filter((s) => s < 4).length },
    { range: '4.0 – 5.4', count: scores.filter((s) => s >= 4 && s < 5.5).length },
    { range: '5.5 – 6.9', count: scores.filter((s) => s >= 5.5 && s < 7).length },
    { range: '7.0 – 8.4', count: scores.filter((s) => s >= 7 && s < 8.5).length },
    { range: '8.5 – 10', count: scores.filter((s) => s >= 8.5).length },
  ]

  return (
    <div className="space-y-4">
      {dashboard.charts.length > 0 && (
        <StaffAnalyticsCharts domain="academic" charts={dashboard.charts.slice(0, 1)} />
      )}

      <Card
        title="Phân tích kết quả học tập"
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
        <div className="space-y-4 p-4">
          {grades.isPending ? (
            <LoadingState />
          ) : grades.isError ? (
            <ErrorState
              message="Không thể tải dữ liệu kết quả học tập."
              onRetry={() => void grades.refetch()}
            />
          ) : (
            <>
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
                    {completionPct != null ? `${completionPct}%` : '—'}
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
                  <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={buckets} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip formatter={(v) => [formatNumber(Number(v ?? 0)), 'Số bản ghi']} />
                        <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  )
}
