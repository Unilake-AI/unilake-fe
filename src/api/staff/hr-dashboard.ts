import { http } from '@/api/http'
import type { StatsEnvelope } from '@/api/shared/stats'

/** Bộ lọc chung của `/staff/stats/hr/*` (BE: StaffHRStatsFilters). */
export type StaffHrStatsFilters = {
  dataset_id?: number
  department_code?: string
  position_code?: string
  employee_status?: string
  /** 7–180 ngày, mặc định 60. */
  expiring_within_days?: number
}

/** Việc cần làm của phòng nhân sự: KPI, nhân sự theo trạng thái, đầu việc cần rà soát. */
export async function API_StaffHrOverview(filters: StaffHrStatsFilters = {}) {
  return (await http.get<StatsEnvelope>('/staff/stats/hr/overview', { params: filters })).data
}

/** Độ đầy đủ hồ sơ: số nhân sự thiếu từng trường thông tin. */
export async function API_StaffHrProfileCompleteness(filters: StaffHrStatsFilters = {}) {
  return (
    await http.get<StatsEnvelope>('/staff/stats/hr/profile-completeness', { params: filters })
  ).data
}

/** Giám sát phân công: sắp hết hạn, quá hạn vẫn ACTIVE, người đã nghỉ còn phân công. */
export async function API_StaffHrAssignmentMonitoring(filters: StaffHrStatsFilters = {}) {
  return (
    await http.get<StatsEnvelope>('/staff/stats/hr/assignment-monitoring', { params: filters })
  ).data
}
