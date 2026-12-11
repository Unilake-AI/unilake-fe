import { http } from '@/api/http'
import type {
  HrAssignmentAlerts,
  HrDashboard,
  HrLecturerPage,
  HrTeachingLoad,
} from '@/api/shared/hr-dashboard'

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

/** Đội ngũ giảng viên: học vị, học hàm, lĩnh vực nghiên cứu, đứng lớp trong học kỳ. */
export async function API_ManagerHrLecturers(
  filters: ManagerHrFilters & { semester_code?: string } = {}
) {
  return (await http.get<HrDashboard>('/manager/hr/dashboard/lecturers', { params: filters })).data
}

/** Danh sách giảng viên đang công tác, tìm theo mã hoặc họ tên. */
export async function API_ManagerHrLecturerList(
  filters: ManagerHrFilters & {
    semester_code?: string
    search?: string
    limit?: number
    offset?: number
  } = {}
) {
  return (
    await http.get<HrLecturerPage>('/manager/hr/dashboard/lecturers/list', { params: filters })
  ).data
}

/** Phân công cần rà soát (chỉ xem); `horizon_days` 7–180, mặc định 60. */
export async function API_ManagerHrAssignmentAlerts(
  filters: ManagerHrFilters & { horizon_days?: number; limit?: number; offset?: number } = {}
) {
  return (
    await http.get<HrAssignmentAlerts>('/manager/hr/dashboard/assignment-alerts', {
      params: filters,
    })
  ).data
}

// --- Phân tích chi tiết ---------------------------------------------------------------------

/** Tháp tuổi: nhóm tuổi 5 năm theo giới tính và theo loại nhân sự, tuổi trung bình. */
export async function API_ManagerHrAgeGender(filters: ManagerHrFilters = {}) {
  return (
    await http.get<HrDashboard>('/manager/hr/dashboard/workforce/age-gender', { params: filters })
  ).data
}

/** Trình độ cao nhất theo loại nhân sự và theo giới tính. */
export async function API_ManagerHrQualificationMix(filters: ManagerHrFilters = {}) {
  return (
    await http.get<HrDashboard>('/manager/hr/dashboard/workforce/qualification-mix', {
      params: filters,
    })
  ).data
}

/** Khối lượng giảng dạy từng giảng viên trong học kỳ: lớp, tín chỉ, sinh viên. */
export async function API_ManagerHrTeachingLoad(
  filters: ManagerHrFilters & { semester_code?: string; limit?: number; offset?: number } = {}
) {
  return (
    await http.get<HrTeachingLoad>('/manager/hr/dashboard/lecturers/teaching-load', {
      params: filters,
    })
  ).data
}

/** Ma trận đơn vị theo cấp chức vụ, kèm tỷ lệ nữ, tuổi trung bình, tỷ lệ Tiến sĩ. */
export async function API_ManagerHrOrganizationMatrix(filters: ManagerHrFilters = {}) {
  return (
    await http.get<HrDashboard>('/manager/hr/dashboard/organization/matrix', { params: filters })
  ).data
}

/** Phân công bắt đầu/kết thúc theo tháng và lịch hết hạn; `months` 3–24, mặc định 12. */
export async function API_ManagerHrOrganizationTimeline(
  filters: ManagerHrFilters & { months?: number } = {}
) {
  return (
    await http.get<HrDashboard>('/manager/hr/dashboard/organization/timeline', { params: filters })
  ).data
}
