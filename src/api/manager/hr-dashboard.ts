import { http } from '@/api/http'
import type { HrDashboard } from '@/api/shared/hr-dashboard'

/** Bộ lọc chung của `/manager/hr/dashboard/*`. */
export type ManagerHrFilters = {
  /** Chỉ tính nhân sự nạp từ bộ dữ liệu này. */
  dataset_id?: number
}

/** Cơ cấu nhân sự: quy mô, trạng thái, giới tính, độ tuổi, thâm niên, số người vào làm theo năm. */
export async function API_ManagerHrWorkforce(filters: ManagerHrFilters = {}) {
  return (await http.get<HrDashboard>('/manager/hr/dashboard/workforce', { params: filters })).data
}

/** Phân bổ nhân sự: theo đơn vị, cấp chức vụ, kiêm nhiệm, phân công sắp hết hạn. */
export async function API_ManagerHrOrganization(filters: ManagerHrFilters = {}) {
  return (await http.get<HrDashboard>('/manager/hr/dashboard/organization', { params: filters }))
    .data
}

/** Đội ngũ giảng viên: học vị, học hàm, lĩnh vực nghiên cứu, văn bằng. */
export async function API_ManagerHrLecturers(filters: ManagerHrFilters = {}) {
  return (await http.get<HrDashboard>('/manager/hr/dashboard/lecturers', { params: filters })).data
}
