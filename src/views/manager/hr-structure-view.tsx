'use client'

import { useQuery } from '@tanstack/react-query'
import { GraduationCap, Network, UserCheck, UserMinus, UserPlus, Users } from 'lucide-react'

import {
  API_ManagerHrAgeGender,
  API_ManagerHrQualificationMix,
  API_ManagerHrWorkforce,
} from '@/api/manager/hr-dashboard'
import { findChart, findKpi, findTable } from '@/api/shared/hr-dashboard'
import { HrChartCard } from '@/components/charts/hr-chart-card'
import { HrKpiItem } from '@/components/charts/hr-kpi-item'
import { HrTableCard } from '@/components/charts/hr-table-card'
import { KpiStrip } from '@/components/page/kpi-strip'
import { ErrorState } from '@/components/page/page-parts'

import { HrManagerPage, HrPageHeader, HrTabs, KpiRow, chartState } from './hr-page-parts'

function OverviewTab({ workforce }: { workforce: ReturnType<typeof useWorkforce> }) {
  const data = workforce.data
  const state = chartState(workforce)
  return (
    <>
      {workforce.isError ? (
        <ErrorState
          message="Không tải được số liệu cơ cấu nhân sự."
          onRetry={() => void workforce.refetch()}
          retrying={workforce.isFetching}
        />
      ) : (
        <KpiStrip columns={5} label="Chỉ số cơ cấu nhân sự">
          <HrKpiItem
            kpi={findKpi(data, 'total_employees')}
            loading={workforce.isPending}
            icon={<Users className="size-4" />}
          />
          <HrKpiItem
            kpi={findKpi(data, 'active_employees')}
            loading={workforce.isPending}
            icon={<UserCheck className="size-4" />}
          />
          <HrKpiItem
            kpi={findKpi(data, 'active_lecturers')}
            loading={workforce.isPending}
            icon={<GraduationCap className="size-4" />}
            href="/manager/hr/lecturers"
          />
          <HrKpiItem
            kpi={findKpi(data, 'departed_employees')}
            loading={workforce.isPending}
            icon={<UserMinus className="size-4" />}
          />
          <HrKpiItem
            kpi={findKpi(data, 'hired_this_year')}
            loading={workforce.isPending}
            icon={<UserPlus className="size-4" />}
          />
        </KpiStrip>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <HrChartCard
          chart={findChart(data, 'employees_by_status')}
          centerLabel="Người"
          {...state}
        />
        <HrChartCard chart={findChart(data, 'active_by_gender')} centerLabel="Người" {...state} />
        <HrChartCard chart={findChart(data, 'active_by_age')} {...state} />
        <HrChartCard chart={findChart(data, 'active_by_tenure')} {...state} />
        <HrChartCard chart={findChart(data, 'hires_by_year')} {...state} />
        <HrChartCard
          chart={findChart(data, 'active_by_highest_level')}
          variant="horizontal"
          {...state}
        />
      </div>
    </>
  )
}

function AgeGenderTab() {
  const query = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'workforce-age-gender'],
    queryFn: () => API_ManagerHrAgeGender(),
  })
  const data = query.data
  const state = chartState(query)
  return (
    <>
      {query.isError ? (
        <ErrorState
          message="Không tải được tháp tuổi."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <KpiRow
          label="Chỉ số độ tuổi"
          data={data}
          loading={query.isPending}
          keys={[
            'average_age',
            'average_age_lecturers',
            'average_age_staff',
            'under_35_rate',
            'over_55_rate',
          ]}
        />
      )}
      <HrTableCard table={findTable(data, 'age_by_gender')} {...state} />
      <div className="grid gap-4 lg:grid-cols-2">
        <HrTableCard table={findTable(data, 'age_by_staff_type')} chart="stacked" {...state} />
        <HrChartCard chart={findChart(data, 'average_age_by_gender')} {...state} />
      </div>
    </>
  )
}

function QualificationTab() {
  const query = useQuery({
    queryKey: ['manager', 'hr-dashboard', 'workforce-qualification-mix'],
    queryFn: () => API_ManagerHrQualificationMix(),
  })
  const data = query.data
  const state = chartState(query)
  return (
    <>
      {query.isError ? (
        <ErrorState
          message="Không tải được số liệu trình độ."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <KpiRow
          label="Chỉ số trình độ"
          data={data}
          loading={query.isPending}
          keys={[
            'doctor_share',
            'master_plus_share',
            'lecturer_master_plus',
            'female_doctor_share',
          ]}
        />
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <HrTableCard table={findTable(data, 'level_by_staff_type')} {...state} />
        <HrTableCard table={findTable(data, 'level_by_gender')} {...state} />
      </div>
    </>
  )
}

function useWorkforce() {
  return useQuery({
    queryKey: ['manager', 'hr-dashboard', 'workforce'],
    queryFn: () => API_ManagerHrWorkforce(),
  })
}

function StructureContent() {
  const workforce = useWorkforce()
  return (
    <>
      <HrPageHeader
        icon={<Network />}
        title="Cơ cấu nhân sự"
        description="Quy mô, trạng thái công tác, giới tính, độ tuổi, thâm niên và trình độ của toàn bộ nhân sự."
        dashboard={workforce.data}
      />
      <HrTabs
        tabs={[
          { value: 'overview', label: 'Tổng quan', content: <OverviewTab workforce={workforce} /> },
          { value: 'age', label: 'Tháp tuổi', content: <AgeGenderTab /> },
          { value: 'qualification', label: 'Trình độ', content: <QualificationTab /> },
        ]}
      />
    </>
  )
}

/** Cơ cấu nhân sự của HR_MANAGER, đọc `/manager/hr/dashboard/workforce[/…]`. */
export function HrStructureView() {
  return (
    <HrManagerPage>
      <StructureContent />
    </HrManagerPage>
  )
}
