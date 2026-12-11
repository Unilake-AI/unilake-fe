import { http } from '@/api/http'
import type { StatsEnvelope } from '@/api/shared/stats'

/** Bộ lọc chung của `/manager/hr/stats/*` (BE: HRStatsFilters). */
export type ManagerHrStatsFilters = {
  dataset_id?: number
  department_code?: string
  position_code?: string
  employee_status?: string
}

/** Tổng quan lực lượng: KPI nhân sự, giới tính, độ tuổi, thâm niên, tuyển dụng theo năm. */
export async function API_ManagerHrWorkforceOverview(filters: ManagerHrStatsFilters = {}) {
  return (
    await http.get<StatsEnvelope>('/manager/hr/stats/workforce-overview', { params: filters })
  ).data
}

/** Tổ chức và phân công: nhân sự theo đơn vị, theo cấp chức vụ, phân công sắp hết hạn. */
export async function API_ManagerHrOrganization(filters: ManagerHrStatsFilters = {}) {
  return (
    await http.get<StatsEnvelope>('/manager/hr/stats/organization-and-assignments', {
      params: filters,
    })
  ).data
}

/** Giảng viên và văn bằng: học vị, tỷ lệ Tiến sĩ, GS/PGS, loại văn bằng. */
export async function API_ManagerHrLecturers(filters: ManagerHrStatsFilters = {}) {
  return (
    await http.get<StatsEnvelope>('/manager/hr/stats/lecturers-and-qualifications', {
      params: filters,
    })
  ).data
}
