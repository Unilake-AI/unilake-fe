import { http } from '@/api/http'
import type { HrAssignmentAlerts, HrDashboard, HrProfileQuality } from '@/api/shared/hr-dashboard'

/** Bộ lọc chung của `/staff/hr/dashboard/*`. */
export type StaffHrFilters = {
  /** Chỉ tính nhân sự nạp từ bộ dữ liệu này. */
  dataset_id?: number
}

export type StaffHrPageFilters = StaffHrFilters & { limit?: number; offset?: number }

/** Việc cần làm: hồ sơ cần bổ sung và phân công cần rà soát. */
export async function API_StaffHrOverview(filters: StaffHrFilters = {}) {
  return (await http.get<HrDashboard>('/staff/hr/dashboard/overview', { params: filters })).data
}

/** Hồ sơ thiếu thông tin: số người thiếu theo trường và danh sách cần bổ sung. */
export async function API_StaffHrProfileQuality(filters: StaffHrPageFilters = {}) {
  return (
    await http.get<HrProfileQuality>('/staff/hr/dashboard/profile-quality', { params: filters })
  ).data
}

/** Phân công cần rà soát, xếp theo mức khẩn cấp; `horizon_days` 7–180, mặc định 60. */
export async function API_StaffHrAssignmentAlerts(
  filters: StaffHrPageFilters & { horizon_days?: number } = {}
) {
  return (
    await http.get<HrAssignmentAlerts>('/staff/hr/dashboard/assignment-alerts', {
      params: filters,
    })
  ).data
}
