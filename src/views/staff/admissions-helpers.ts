import type { StatusTone } from '@/types/page/page-parts'

export type AdmissionsRow = Record<string, string | number | boolean | null>
export type AdmissionsPage = {
  items: AdmissionsRow[]
  total: number
  supported_filters?: string[]
}

export function str(val: unknown): string {
  return typeof val === 'string' || typeof val === 'number' ? String(val) : ''
}

export function num(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** Format ISO/date string strictly as dd/MM/yyyy without timezone drift for YYYY-MM-DD. */
export function formatDateDDMMYYYY(val: unknown): string {
  const raw = str(val).trim()
  if (!raw) return '—'
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw)
  if (isoDateOnly) {
    return `${isoDateOnly[3]}/${isoDateOnly[2]}/${isoDateOnly[1]}`
  }
  const timestamp = Date.parse(raw)
  if (Number.isNaN(timestamp)) return raw
  const d = new Date(timestamp)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

export const CATALOG_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'emerald' },
  OPEN: { label: 'Đang mở', tone: 'emerald' },
  CLOSED: { label: 'Đã kết thúc', tone: 'slate' },
  ENDED: { label: 'Đã kết thúc', tone: 'slate' },
  COMPLETED: { label: 'Đã kết thúc', tone: 'slate' },
  INACTIVE: { label: 'Ngừng áp dụng', tone: 'rose' },
  DRAFT: { label: 'Bản nháp', tone: 'amber' },
}

export function getCatalogStatusMeta(raw: unknown): { label: string; tone: StatusTone } | null {
  const code = str(raw).trim().toUpperCase()
  if (!code) return null
  return CATALOG_STATUS_META[code] ?? { label: str(raw), tone: 'slate' }
}

export const ADMISSION_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  APPLIED: { label: 'Chờ kết quả', tone: 'amber' },
  PENDING: { label: 'Chờ kết quả', tone: 'amber' },
  WAITLISTED: { label: 'Danh sách chờ', tone: 'sky' },
  ACCEPTED: { label: 'Trúng tuyển', tone: 'emerald' },
  REJECTED: { label: 'Không trúng tuyển', tone: 'rose' },
  WITHDRAWN: { label: 'Đã rút hồ sơ', tone: 'slate' },
}

export function getAdmissionStatusMeta(raw: unknown): { label: string; tone: StatusTone } | null {
  const code = str(raw).trim().toUpperCase()
  if (!code) return null
  return ADMISSION_STATUS_META[code] ?? { label: str(raw), tone: 'slate' }
}

export function getEnrollmentMeta(row: AdmissionsRow): { label: string; tone: StatusTone } {
  const confirmed = row.enrollment_confirmed
  const status = str(row.enrollment_status || row.confirmation_status).trim().toUpperCase()
  const admissionStatus = str(row.admission_status).trim().toUpperCase()

  if (confirmed === true || status === 'CONFIRMED' || status === 'ENROLLED') {
    return { label: 'Đã xác nhận nhập học', tone: 'emerald' }
  }
  if (confirmed === false || status === 'DECLINED' || status === 'REJECTED') {
    return { label: 'Từ chối nhập học', tone: 'rose' }
  }
  if (admissionStatus && admissionStatus !== 'ACCEPTED') {
    if (admissionStatus === 'REJECTED' || admissionStatus === 'WITHDRAWN') {
      return { label: 'Không áp dụng', tone: 'slate' }
    }
    return { label: 'Chưa đến giai đoạn', tone: 'slate' }
  }
  return { label: 'Chờ xác nhận', tone: 'amber' }
}
