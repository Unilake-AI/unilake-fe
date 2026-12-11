'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { Award, BookOpen, GraduationCap, Search, Users } from 'lucide-react'

import {
  API_ManagerHrLecturerList,
  API_ManagerHrLecturers,
  API_ManagerHrTeachingLoad,
} from '@/api/manager/hr-dashboard'
import { findChart, findKpi } from '@/api/shared/hr-dashboard'
import { HrChartCard } from '@/components/charts/hr-chart-card'
import { HrKpiItem } from '@/components/charts/hr-kpi-item'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiStrip } from '@/components/page/kpi-strip'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  formatNumber,
} from '@/components/page/page-parts'

import {
  HrManagerPage,
  HrPageHeader,
  HrPagination,
  HrTabs,
  KpiRow,
  chartState,
} from './hr-page-parts'

const PAGE_SIZE = 20

function LecturerTable({ semester }: { semester: string | undefined }) {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const keyword = search.trim()
  const list = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'lecturer-list', keyword, offset],
    queryFn: () =>
      API_ManagerHrLecturerList({
        search: keyword || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
    placeholderData: (previous) => previous,
  })
  const page = list.data
  const semesterCode = page?.semester_code ?? semester

  return (
    <Card
      title="Danh sách giảng viên đang công tác"
      subtitle={
        semesterCode ? `Số lớp tính trong học kỳ ${semesterCode}.` : 'Chưa xác định được học kỳ.'
      }
      right={
        <label className="relative">
          <span className="sr-only">Tìm giảng viên</span>
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            className={`${filterControlClassName} pl-8`}
            placeholder="Mã hoặc họ tên"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setOffset(0)
            }}
          />
        </label>
      }
      bodyClassName="p-0"
    >
      {list.isPending ? (
        <LoadingState label="Đang tải danh sách giảng viên…" />
      ) : list.isError ? (
        <ErrorState
          message="Không tải được danh sách giảng viên."
          onRetry={() => void list.refetch()}
        />
      ) : !page?.items.length ? (
        <EmptyState
          title={keyword ? 'Không tìm thấy giảng viên phù hợp' : 'Chưa có giảng viên đang công tác'}
        />
      ) : (
        <div aria-busy={list.isFetching}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-2.5">
                    Giảng viên
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Học vị
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Học hàm
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Lĩnh vực nghiên cứu
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Số lớp
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {page.items.map((row) => (
                  <tr key={row.employee_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-[#172033]">{row.full_name}</p>
                      <p className="font-mono text-xs text-slate-500">{row.employee_code}</p>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{row.degree_label}</td>
                    <td className="px-3 py-2.5 text-slate-700">{row.title_label}</td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {row.research_field ?? <span className="text-amber-700">Chưa cập nhật</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {row.classes ? (
                        formatNumber(row.classes)
                      ) : (
                        <span className="text-slate-400">Chưa đứng lớp</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <HrPagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            unit="giảng viên"
            onChange={setOffset}
          />
        </div>
      )}
    </Card>
  )
}

function TeachingLoadTab() {
  const [offset, setOffset] = useState(0)
  const query = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'teaching-load', offset],
    queryFn: () => API_ManagerHrTeachingLoad({ limit: PAGE_SIZE, offset }),
    placeholderData: (previous) => previous,
  })
  const data = query.data
  const state = chartState(query)
  return (
    <>
      {query.isError ? (
        <ErrorState
          message="Không tải được khối lượng giảng dạy."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <KpiRow
          label="Chỉ số khối lượng giảng dạy"
          data={data}
          loading={query.isPending}
          keys={['teaching_lecturers', 'average_credits', 'max_credits', 'students_taught']}
        />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <HrChartCard chart={findChart(data, 'lecturers_by_credit_load')} {...state} />
        <HrChartCard chart={findChart(data, 'average_credits_by_degree')} {...state} />
      </div>
      {data?.warnings.map((warning) => (
        <p key={warning} className="text-xs text-muted-foreground">
          {warning}
        </p>
      ))}
      <Card
        title="Khối lượng từng giảng viên"
        subtitle={
          data?.semester_code
            ? `Học kỳ ${data.semester_code}; xếp theo tổng tín chỉ giảm dần.`
            : 'Chưa xác định được học kỳ.'
        }
        bodyClassName="p-0"
      >
        {query.isPending ? (
          <LoadingState label="Đang tải khối lượng giảng dạy…" />
        ) : !data?.items.length ? (
          <EmptyState title="Chưa có giảng viên đang công tác" />
        ) : (
          <div aria-busy={query.isFetching}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">
                      Giảng viên
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Học vị
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      Số lớp
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      Tín chỉ
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Lượt sinh viên
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {data.items.map((row) => (
                    <tr key={row.employee_id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-[#172033]">{row.full_name}</p>
                        <p className="font-mono text-xs text-slate-500">{row.employee_code}</p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{row.degree_label}</td>
                      {row.classes ? (
                        <>
                          <td className="px-3 py-2.5 text-right">{formatNumber(row.classes)}</td>
                          <td className="px-3 py-2.5 text-right font-semibold">
                            {formatNumber(row.credits)}
                          </td>
                          <td className="px-4 py-2.5 text-right">{formatNumber(row.students)}</td>
                        </>
                      ) : (
                        <td colSpan={3} className="px-4 py-2.5 text-right text-slate-400">
                          Chưa đứng lớp
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <HrPagination
              total={data.total}
              limit={data.limit}
              offset={data.offset}
              unit="giảng viên"
              onChange={setOffset}
            />
          </div>
        )}
      </Card>
    </>
  )
}

function LecturersContent() {
  const lecturers = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'lecturers'],
    queryFn: () => API_ManagerHrLecturers(),
  })
  const data = lecturers.data
  const state = chartState(lecturers)
  const semester = data?.meta.applied_filters.semester_code
  const semesterCode = typeof semester === 'string' ? semester : undefined

  return (
    <>
      <HrPageHeader
        icon={<GraduationCap />}
        title="Đội ngũ giảng viên"
        description="Học vị, học hàm, lĩnh vực nghiên cứu và mức tham gia giảng dạy của giảng viên đang công tác."
        dashboard={data}
        extra={semesterCode ? <span>Học kỳ: {semesterCode}</span> : undefined}
      />

      <HrTabs
        tabs={[
          {
            value: 'overview',
            label: 'Tổng quan',
            content: (
              <>
                {lecturers.isError ? (
                  <ErrorState
                    message="Không tải được số liệu giảng viên."
                    onRetry={() => void lecturers.refetch()}
                    retrying={lecturers.isFetching}
                  />
                ) : (
                  <KpiStrip columns={4} label="Chỉ số đội ngũ giảng viên">
                    <HrKpiItem
                      kpi={findKpi(data, 'active_lecturers')}
                      loading={lecturers.isPending}
                      icon={<Users className="size-4" />}
                    />
                    <HrKpiItem
                      kpi={findKpi(data, 'doctor_rate')}
                      loading={lecturers.isPending}
                      icon={<GraduationCap className="size-4" />}
                    />
                    <HrKpiItem
                      kpi={findKpi(data, 'professor_rate')}
                      loading={lecturers.isPending}
                      icon={<Award className="size-4" />}
                    />
                    <HrKpiItem
                      kpi={findKpi(data, 'teaching_rate')}
                      loading={lecturers.isPending}
                      icon={<BookOpen className="size-4" />}
                    />
                  </KpiStrip>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                  <HrChartCard
                    chart={findChart(data, 'lecturers_by_degree')}
                    centerLabel="Giảng viên"
                    {...state}
                  />
                  <HrChartCard
                    chart={findChart(data, 'lecturers_by_title')}
                    variant="horizontal"
                    {...state}
                  />
                  <HrChartCard
                    chart={findChart(data, 'lecturers_by_research_field')}
                    variant="horizontal"
                    {...state}
                  />
                  <HrChartCard chart={findChart(data, 'lecturers_by_class_load')} {...state} />
                </div>

                <LecturerTable semester={semesterCode} />
              </>
            ),
          },
          {
            value: 'teaching-load',
            label: 'Khối lượng giảng dạy',
            content: <TeachingLoadTab />,
          },
        ]}
      />
    </>
  )
}

/** Đội ngũ giảng viên của HR_MANAGER, đọc `/manager/hr/dashboard/lecturers[/list]`. */
export function HrLecturersView() {
  return (
    <HrManagerPage>
      <LecturersContent />
    </HrManagerPage>
  )
}
