'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'

import { http } from '@/api/http'
import type { StaffDashboard } from '@/api/staff/dashboard'
import { Card, EmptyState, ErrorState, LoadingState, formatNumber } from '@/components/page/page-parts'

import { StaffAnalyticsCharts } from './staff-analytics-charts'

type RecordRow = Record<string, string | number | boolean | null>
type Page = { items: RecordRow[]; total: number }

function str(val: unknown) {
  return typeof val === 'string' || typeof val === 'number' ? String(val) : ''
}

export function AcademicStructureOverview({
  dashboard,
}: {
  dashboard: StaffDashboard
}) {
  const faculties = useQuery({
    queryKey: ['academic-overview-faculties'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/faculties', { params: { limit: 100 } }))
        ?.data ?? { items: [], total: 0 },
    retry: false,
  })

  const majors = useQuery({
    queryKey: ['academic-overview-majors'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/majors', { params: { limit: 100 } }))
        ?.data ?? { items: [], total: 0 },
    retry: false,
  })

  const cohorts = useQuery({
    queryKey: ['academic-overview-cohorts'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/cohorts', { params: { limit: 100 } }))
        ?.data ?? { items: [], total: 0 },
    retry: false,
  })

  const facultyList = faculties.data?.items ?? []
  const majorList = majors.data?.items ?? []
  const cohortList = cohorts.data?.items ?? []

  // Lấy số sinh viên theo khoa từ biểu đồ đầu tiên của dashboard (nếu có)
  const studentPoints = dashboard.charts[0]?.points ?? []
  const maxStudents = Math.max(1, ...studentPoints.map((p) => p.value))

  if (facultyList.length === 0 && dashboard.charts.length > 0) {
    return <StaffAnalyticsCharts domain="academic" charts={dashboard.charts.slice(0, 1)} />
  }

  return (
    <Card
      title="Cơ cấu đào tạo theo khoa"
      right={
        <Link
          href="/staff/academic/structure"
          className="text-xs font-semibold text-[#BE123C] hover:underline"
        >
          Mở cây tổ chức
        </Link>
      }
    >
      {(faculties.isError || (!faculties.isPending && facultyList.length === 0)) &&
      dashboard.charts.length > 0 ? (
        <StaffAnalyticsCharts domain="academic" charts={dashboard.charts.slice(0, 1)} />
      ) : faculties.isPending ? (
        <LoadingState />
      ) : faculties.isError ? (
        <ErrorState
          message="Không thể tải danh sách khoa."
          onRetry={() => void faculties.refetch()}
        />
      ) : facultyList.length === 0 ? (
        <EmptyState title="Chưa có dữ liệu khoa" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Khoa</th>
                <th className="px-3 py-2.5 text-right">Ngành</th>
                <th className="px-3 py-2.5 text-right">Lớp SH</th>
                <th className="px-4 py-2.5 text-right">Sinh viên</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facultyList.map((f) => {
                const fCode = str(f.faculty_code || f.faculty_id)
                const fName = str(f.faculty_name || f.name || fCode)
                const fMajors = majorList.filter(
                  (m) => str(m.faculty_code) === fCode || str(m.faculty_id) === str(f.faculty_id)
                )
                const majorCodes = new Set(fMajors.map((m) => str(m.major_code || m.major_id)))
                const fCohorts = cohortList.filter((c) => majorCodes.has(str(c.major_code)))

                const point = studentPoints.find(
                  (p) => p.label === fName || p.label === fCode
                )

                if (facultyList.length === 0 && dashboard.charts.length > 0) {
    return <StaffAnalyticsCharts domain="academic" charts={dashboard.charts.slice(0, 1)} />
  }

  return (
                  <tr key={fCode} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <Link
                        href="/staff/academic/structure"
                        className="font-medium text-[#172033] hover:text-[#BE123C]"
                      >
                        {fName}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                      {majors.isPending ? '—' : formatNumber(fMajors.length)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                      {cohorts.isPending ? '—' : formatNumber(fCohorts.length)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {point ? (
                        <div className="inline-flex items-center gap-2">
                          <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 sm:block">
                            <div
                              className="h-full rounded-full bg-[#2563EB]"
                              style={{ width: `${(point.value / maxStudents) * 100}%` }}
                            />
                          </div>
                          <span className="font-semibold tabular-nums text-[#172033]">
                            {formatNumber(point.value)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa có</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
