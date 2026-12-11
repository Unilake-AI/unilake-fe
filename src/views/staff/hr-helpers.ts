import type { StatusTone } from '@/types/page/page-parts'

import { formatDateDDMMYYYY, num, str } from './admissions-helpers'

export { formatDateDDMMYYYY, num, str }

export type HrRow = Record<string, string | number | boolean | null>
export type HrPage = {
  items: HrRow[]
  total: number
  supported_filters?: string[]
}

export const HR_EMPLOYEE_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang công tác', tone: 'emerald' },
  WORKING: { label: 'Đang công tác', tone: 'emerald' },
  INACTIVE: { label: 'Ngừng công tác', tone: 'slate' },
  ON_LEAVE: { label: 'Nghỉ phép', tone: 'amber' },
  RESIGNED: { label: 'Đã thôi việc', tone: 'rose' },
  RETIRED: { label: 'Đã nghỉ hưu', tone: 'slate' },
  TERMINATED: { label: 'Đã nghỉ việc', tone: 'rose' },
}

export function getHrStatusMeta(raw: unknown): { label: string; tone: StatusTone } | null {
  const code = str(raw).trim().toUpperCase()
  if (!code) return null
  return HR_EMPLOYEE_STATUS_META[code] ?? { label: str(raw), tone: 'slate' }
}

export const HR_ASSIGNMENT_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang phân công', tone: 'emerald' },
  CURRENT: { label: 'Đang phân công', tone: 'emerald' },
  ENDED: { label: 'Đã kết thúc', tone: 'slate' },
  COMPLETED: { label: 'Đã kết thúc', tone: 'slate' },
  INACTIVE: { label: 'Ngừng áp dụng', tone: 'rose' },
  CANCELLED: { label: 'Đã hủy', tone: 'rose' },
}

export function getAssignmentStatusMeta(raw: unknown): { label: string; tone: StatusTone } | null {
  const code = str(raw).trim().toUpperCase()
  if (!code) return null
  return HR_ASSIGNMENT_STATUS_META[code] ?? { label: str(raw), tone: 'slate' }
}

const QUALIFICATION_TYPE_LABELS: Record<string, string> = {
  BACHELOR: 'Đại học / Cử nhân',
  MASTER: 'Thạc sĩ',
  DOCTORATE: 'Tiến sĩ',
  PHD: 'Tiến sĩ',
  ASSOCIATE_PROFESSOR: 'Phó giáo sư',
  PROFESSOR: 'Giáo sư',
  DEGREE: 'Văn bằng',
  CERTIFICATE: 'Chứng chỉ',
  DIPLOMA: 'Bằng cấp chuyên môn',
}

export function formatQualificationType(raw: unknown): string {
  const val = str(raw).trim()
  if (!val) return '—'
  return QUALIFICATION_TYPE_LABELS[val.toUpperCase()] ?? val
}

const GENDER_LABELS: Record<string, string> = {
  M: 'Nam',
  MALE: 'Nam',
  NAM: 'Nam',
  F: 'Nữ',
  FEMALE: 'Nữ',
  NU: 'Nữ',
  NỮ: 'Nữ',
  OTHER: 'Khác',
}

export function formatGender(raw: unknown): string {
  const val = str(raw).trim()
  if (!val) return 'Chưa xác minh'
  return GENDER_LABELS[val.toUpperCase()] ?? val
}

const ACADEMIC_DEGREE_LABELS: Record<string, string> = {
  TSKH: 'Tiến sĩ khoa học',
  TS: 'Tiến sĩ',
  'TIẾN SĨ': 'Tiến sĩ',
  PHD: 'Tiến sĩ',
  'PH.D.': 'Tiến sĩ',
  DOCTORATE: 'Tiến sĩ',
  THS: 'Thạc sĩ',
  'THẠC SĨ': 'Thạc sĩ',
  MASTER: 'Thạc sĩ',
  'M.SC.': 'Thạc sĩ',
  'M.A.': 'Thạc sĩ',
  MBA: 'Thạc sĩ',
  CN: 'Cử nhân',
  'CỬ NHÂN': 'Cử nhân',
  BACHELOR: 'Cử nhân',
  KS: 'Kỹ sư',
  ENGINEER: 'Kỹ sư',
  UNKNOWN: 'Chưa khai báo',
}

/** Học vị giảng viên theo giá trị hồ sơ (TS, ThS, PhD…); giá trị lạ giữ nguyên. */
export function formatAcademicDegree(raw: unknown): string {
  const val = str(raw).trim()
  if (!val) return 'Chưa khai báo'
  return ACADEMIC_DEGREE_LABELS[val.toUpperCase()] ?? val
}

const AGE_BRACKET_LABELS: Record<string, string> = {
  '<30': 'Dưới 30',
  '30-39': '30–39',
  '40-49': '40–49',
  '50-59': '50–59',
  '>=60': 'Từ 60',
}

/** Nhóm tuổi của BE (`<30`, `30-39`, `>=60`…) sang nhãn đọc được. */
export function formatAgeBracket(raw: unknown): string {
  const val = str(raw).trim()
  return AGE_BRACKET_LABELS[val] ?? val
}
