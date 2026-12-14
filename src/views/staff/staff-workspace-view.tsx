'use client'

import { useEffect, useRef, useState } from 'react'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'

import { http } from '@/api/http'
import { API_ManagerCatalog } from '@/api/manager/catalog'
import { API_ListDatasets } from '@/api/shared/datasets'
import { API_ListNotifications, issueNotificationHref } from '@/api/shared/notifications'
import { API_GetStaffDashboard } from '@/api/staff/dashboard'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  statusTone,
} from '@/components/page/page-parts'
import { Dialog, DialogTitle, RightDrawerContent } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { BusinessCharts } from '@/views/data/business-charts'
import { AdmissionCorrection } from '@/views/manager/admission-correction'
import { AdmissionsUpdateDownload } from '@/views/staff/staff-business-import'

import { BusinessEntityDetail } from './business-entity-detail'
import { StaffContextGate } from './staff-context-gate'
import {
  StaffFileDetails,
  displayUploadedAt,
  fileIdentity,
  fileStates,
  fileStatus,
} from './staff-file-details'
import { formatBytes } from './staff-helpers'

import type { FileIdentity, StaffFileDetail } from './staff-file-details'

type RecordRow = Record<string, string | number | boolean | null>
type Page = {
  items: RecordRow[]
  total: number
  updated_at?: string | null
  supported_filters?: string[]
}
export type WorkspaceMode = 'business' | 'files' | 'quality' | 'work' | 'activity'
type Mode = WorkspaceMode
type Detail = { item: RecordRow; relations: string[] }

export const staffCatalogs: Record<string, Record<string, [string, string]>> = {
  hr: {
    employees: ['Nhân viên', 'employee_id'],
    lecturers: ['Giảng viên', 'employee_id'],
    positions: ['Chức vụ', 'position_id'],
    assignments: ['Phân công công tác', 'assignment_id'],
    'employee-qualifications': ['Trình độ chuyên môn', 'qualification_id'],
    qualifications: ['Danh mục trình độ', 'qualification_id'],
  },
  academic: {
    faculties: ['Khoa', 'faculty_id'],
    majors: ['Ngành đào tạo', 'major_id'],
    programs: ['Chương trình đào tạo', 'program_code'],
    courses: ['Học phần', 'course_id'],
    semesters: ['Học kỳ', 'semester_id'],
    students: ['Sinh viên', 'student_id'],
    cohorts: ['Lớp sinh hoạt', 'cohort_class_id'],
    classes: ['Lớp học phần', 'class_id'],
    teaching: ['Phân công giảng dạy', 'class_lecturer_id'],
    curricula: ['Khung chương trình', 'curriculum_id'],
    'curriculum-courses': ['Học phần trong khung', 'curriculum_course_id'],
    enrollments: ['Đăng ký học phần', 'enrollment_id'],
    grades: ['Kết quả học tập', 'enrollment_grade_id'],
  },
  admissions: {
    applicants: ['Thí sinh', 'applicant_id'],
    applications: ['Hồ sơ xét tuyển', 'admission_id'],
    results: ['Kết quả xét tuyển', 'admission_id'],
    enrollment: ['Xác nhận nhập học', 'admission_id'],
    years: ['Năm tuyển sinh', 'admission_year_id'],
    methods: ['Phương thức tuyển sinh', 'admission_method_id'],
  },
}

const labels: Record<string, string> = {
  job_id: 'Mã lần nạp',
  root_job_id: 'Mã lần nạp gốc',
  dataset_id: 'Mã bộ dữ liệu',
  source_type: 'Định dạng tệp',
  can_download: 'Cho phép tải',
  step_count: 'Số bước',
  synced_steps: 'Số bước đã hoàn tất',
  filename: 'Tên tệp',
  dataset: 'Bộ dữ liệu',
  status: 'Trạng thái',
  full_name: 'Họ và tên',
  rows: 'Số dòng dữ liệu nguồn',
  processing_status: 'Trạng thái xử lý',
  size_bytes: 'Dung lượng',
  sheet_count: 'Số trang tính',
  rows_to_fix: 'Dòng cần sửa',
  sha256: 'Checksum SHA-256',
  batch_id: 'Mã đợt nạp',
  bronze_version: 'Phiên bản Bronze',
  uploaded_at: 'Ngày giờ nạp',
  uploader: 'Người nạp',
  import_type: 'Hợp đồng nhập liệu',
  mapping_revision: 'Phiên bản ánh xạ',
  quality_policy_version: 'Phiên bản chính sách chất lượng',
  employee_code: 'Mã nhân viên',
  position_name: 'Tên chức vụ',
  position_code: 'Mã chức vụ',
  position_level: 'Cấp chức vụ',
  qualification_name: 'Tên trình độ',
  qualification_type: 'Loại trình độ',
  faculty_code: 'Mã khoa',
  faculty_name: 'Tên khoa',
  major_code: 'Mã ngành',
  major_name: 'Tên ngành',
  program_code: 'Mã chương trình',
  program_name: 'Tên chương trình',
  course_code: 'Mã học phần',
  course_name: 'Tên học phần',
  student_code: 'Mã sinh viên',
  class_code: 'Mã lớp học phần',
  cohort_code: 'Mã lớp sinh hoạt',
  semester_code: 'Mã học kỳ',
  academic_year: 'Năm học',
  curriculum_name: 'Tên khung',
  curriculum_code: 'Mã khung',
  credit_hours: 'Số tín chỉ',
  applicant_code: 'Mã thí sinh',
  year_label: 'Năm tuyển sinh',
  method_name: 'Tên phương thức',
  method_code: 'Mã phương thức',
  preference_rank: 'Nguyện vọng',
  revision: 'Phiên bản',
  admission_status: 'Trạng thái xét tuyển',
  enrollment_status: 'Trạng thái nhập học',
  admission_score: 'Điểm xét tuyển',
  total_score: 'Điểm tổng kết',
  letter_grade: 'Điểm chữ',
}

const managerStatusLabels: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  DRAFT: 'Bản nháp',
  ACCEPTED: 'Trúng tuyển',
  REJECTED: 'Không trúng tuyển',
  APPLIED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  WITHDRAWN: 'Đã rút',
  PENDING: 'Đang chờ',
  CONFIRMED: 'Đã xác nhận',
  DECLINED: 'Từ chối',
  ENROLLED: 'Đang học',
  GRADUATED: 'Đã tốt nghiệp',
  COMPLETED: 'Hoàn tất',
  RESIGNED: 'Đã thôi việc',
  RETIRED: 'Đã nghỉ hưu',
  ENDED: 'Đã kết thúc',
  OPEN: 'Đang mở',
  CLOSED: 'Đã kết thúc',
  IN_PROGRESS: 'Đang triển khai',
  RECORDED: 'Có điểm tổng kết',
  PARTIAL: 'Chưa có điểm tổng kết',
  PRIMARY_LECTURER: 'Giảng viên chính',
  ASSISTANT_LECTURER: 'Giảng viên hỗ trợ',
  REQUIRED: 'Bắt buộc',
  ELECTIVE: 'Tự chọn',
}
const managerLabels: Record<string, string> = {
  ...labels,
  hire_date: 'Ngày vào làm',
  employee_status: 'Trạng thái làm việc',
  assignment_status: 'Trạng thái phân công',
  start_date: 'Ngày bắt đầu',
  end_date: 'Ngày kết thúc',
  institution: 'Nơi cấp',
  year_obtained: 'Năm cấp',
  degree_level: 'Bậc học',
  duration_years: 'Thời lượng (năm)',
  student_status: 'Tình trạng sinh viên',
  academic_status: 'Tình trạng học tập',
  class_status: 'Trạng thái lớp',
  application_date: 'Ngày đăng ký',
  enrollment_date: 'Ngày xác nhận',
  semester_name: 'Tên học kỳ',
  cohort_name: 'Tên lớp sinh hoạt',
  max_score: 'Điểm tối đa',
  total_credits: 'Tổng tín chỉ',
  room: 'Phòng học',
  max_capacity: 'Sĩ số tối đa',
  teaching_role: 'Vai trò giảng dạy',
  assigned_from: 'Phân công từ ngày',
  assigned_to: 'Phân công đến ngày',
  version: 'Phiên bản',
  semester_no: 'Học kỳ dự kiến',
  course_type: 'Loại học phần',
  is_required: 'Bắt buộc',
  midterm_score: 'Điểm giữa kỳ',
  final_score: 'Điểm cuối kỳ',
  grade_value: 'Điểm quy đổi',
  high_school_name: 'Trường phổ thông',
  province: 'Tỉnh, thành phố',
  is_active: 'Đang áp dụng',
  department_name: 'Đơn vị',
  department_code: 'Mã đơn vị',
  academic_degree: 'Học vị',
  academic_title: 'Học hàm',
  research_field: 'Lĩnh vực nghiên cứu',
  grade_state: 'Tình trạng cập nhật',
}
function fieldTitle(field: string, manager: boolean) {
  if (!manager && field === 'enrollment_date') return 'Ngày đăng ký hoặc xác nhận'
  return managerLabels[field] ?? field
}
function businessFields(row: RecordRow, manager: boolean) {
  return Object.keys(row).filter(
    (key) => Object.hasOwn(managerLabels, key) && (manager || key !== 'revision')
  )
}

function display(name: string, value: RecordRow[string] | undefined, manager = false) {
  if (value == null) return '—'
  if (
    /(?:^|_)status$/.test(name) ||
    name === 'teaching_role' ||
    name === 'course_type' ||
    name === 'grade_state'
  )
    return (
      managerStatusLabels[String(value).toUpperCase()] ??
      (manager ? 'Chưa có diễn giải' : String(value))
    )
  if (name === 'size_bytes') return formatBytes(Number(value))
  if (name === 'uploaded_at') return displayUploadedAt(String(value))
  return typeof value === 'boolean' ? (value ? 'Có' : 'Không') : String(value)
}

function Table({
  rows,
  fields,
  onOpen,
  rowKey,
  actionLabel = 'Chi tiết',
  manager = false,
}: {
  rows: RecordRow[]
  fields: string[]
  onOpen?: (row: RecordRow) => void
  rowKey: (row: RecordRow) => string
  actionLabel?: string
  manager?: boolean
}) {
  if (!rows.length) return <EmptyState title="Không có bản ghi" />
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted/50">
          <tr>
            {fields.map((field) => (
              <th key={field} scope="col" className="whitespace-nowrap p-3">
                {fieldTitle(field, manager)}
              </th>
            ))}
            {onOpen && (
              <th scope="col" className="p-3">
                {actionLabel}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b last:border-0">
              {fields.map((field) => (
                <td key={field} className="max-w-xs break-words p-3">
                  {field === 'processing_status' ? (
                    <FileStatusCell value={row[field]} />
                  ) : (field === 'status' || field.endsWith('_status')) && row[field] ? (
                    <Tag tone={statusTone(String(row[field]))}>
                      {display(field, row[field], manager)}
                    </Tag>
                  ) : (
                    display(field, row[field], manager)
                  )}
                </td>
              ))}
              {onOpen && (
                <td className="p-3">
                  <Button variant="outline" onClick={() => onOpen(row)}>
                    Xem
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function FileStatusCell({ value }: { value: RecordRow[string] | undefined }) {
  const state = fileStatus(value)
  return state ? <Tag tone={state.tone}>{state.label}</Tag> : 'Chưa có kết quả'
}

const businessFilters: Record<string, string> = {
  department_code: 'Đơn vị',
  position_code: 'Chức vụ',
  employee_status: 'Trạng thái công tác',
  qualification_type: 'Loại trình độ',
  faculty_code: 'Khoa',
  major_code: 'Ngành',
  year_label: 'Năm tuyển sinh hoặc khóa',
  academic_year: 'Năm học',
  semester_code: 'Học kỳ',
  method_code: 'Phương thức',
  admission_status: 'Trạng thái hồ sơ',
  subset: 'Nhóm hồ sơ',
}
const businessSubsets: Record<string, string> = {
  working: 'Đang công tác',
  departed: 'Đã nghỉ việc hoặc nghỉ hưu',
  current: 'Phân công hiện hành',
  'missing-grade': 'Thiếu điểm tổng kết',
  'recorded-grade': 'Đã có điểm tổng kết',
  assigned: 'Đã có phân công giảng dạy',
  'missing-teacher': 'Lớp đã triển khai, thiếu giảng viên',
  decided: 'Đã có kết quả cuối',
  'pending-result': 'Chưa có kết quả cuối',
  accepted: 'Trúng tuyển',
  rejected: 'Không trúng tuyển',
  confirmed: 'Đã xác nhận nhập học',
  'pending-confirmation': 'Đang chờ xác nhận',
  declined: 'Từ chối nhập học',
}

const limit = 25

export function Workspace({
  domain,
  mode,
  manager = false,
  canCorrectAdmissions = false,
  managerUserId,
  dataAdmin = false,
  initial,
}: {
  domain: string
  mode: Mode
  manager?: boolean
  canCorrectAdmissions?: boolean
  managerUserId?: number
  dataAdmin?: boolean
  initial?: Record<string, string>
}) {
  const [uploader, setUploader] = useState('')
  const [from, setFrom] = useState('')
  const [through, setThrough] = useState('')
  const supervise = manager || undefined
  const fileFilters = {
    uploader: uploader.trim() || undefined,
    uploaded_from: from ? from + 'T00:00:00+07:00' : undefined,
    uploaded_before: through ? through + 'T23:59:59.999999+07:00' : undefined,
  }
  const searchParams = useSearchParams()
  const urlEntity = searchParams?.get('entity') ?? null
  const [entity, setEntity] = useState(() =>
    initial?.entity && Object.hasOwn(staffCatalogs[domain] ?? {}, initial.entity)
      ? initial.entity
      : ''
  )
  useEffect(() => {
    if (
      urlEntity &&
      Object.hasOwn(staffCatalogs[domain] ?? {}, urlEntity) &&
      urlEntity !== entity
    ) {
      setEntity(urlEntity)
      setOffset(0)
      setSearch('')
      setSelected('')
      setRelation('')
      setRelationOffset(0)
    }
  }, [urlEntity, domain, entity])
  const [dimensions, setDimensions] = useState(() =>
    Object.fromEntries(
      Object.entries(initial ?? {}).filter(([key]) => Object.hasOwn(businessFilters, key))
    )
  )
  const [selected, setSelected] = useState('')
  const [fileSelection, setFileSelection] = useState<FileIdentity | null>(null)
  const [application, setApplication] = useState<RecordRow | null>(null)
  const [relation, setRelation] = useState('')
  const [relationOffset, setRelationOffset] = useState(0)
  const detailTrigger = useRef<HTMLElement | null>(null)
  const [dataset, setDataset] = useState(
    /^\d+$/.test(initial?.dataset_id ?? '') ? (initial?.dataset_id ?? '') : ''
  )
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(mode === 'work' ? 'PROCESSING' : '')
  const [sort, setSort] = useState(mode === 'activity' ? 'uploaded_at' : '')
  const [descending, setDescending] = useState(mode !== 'business')
  const [offset, setOffset] = useState(0)
  const [downloadError, setDownloadError] = useState(false)
  const catalog = Object.fromEntries(
    Object.entries(staffCatalogs[domain] ?? {}).filter(([kind]) => !manager || kind !== 'lecturers')
  )
  const registration =
    (manager && entity === 'applications') || ['results', 'enrollment'].includes(entity)
  const needsDataset = registration || entity === 'applicants' || entity === 'applications'
  const registrationFilter = {
    search: search.trim() || undefined,
    status: entity !== 'enrollment' ? status || undefined : undefined,
    enrollment_status: entity === 'enrollment' ? status || undefined : undefined,
    descending,
  }
  const base = mode === 'business' ? `/staff/business/${domain}` : `/staff/files/${domain}`
  const resource = mode === 'business' ? `${base}/${entity}` : base
  const datasets = useQuery({
    queryKey: ['staff-workspace-datasets', domain, managerUserId],
    queryFn: async () =>
      manager
        ? (await API_ManagerCatalog({ domain, limit: 100 })).items
        : API_ListDatasets({ domain: 'admissions', limit: 100 }),
    enabled:
      manager || (domain === 'admissions' && mode === 'business' && (needsDataset || !entity)),
  })
  const overview = useQuery({
    queryKey: ['staff-business-overview', domain, dataset, managerUserId],
    queryFn: async () =>
      (
        await http.get<Record<string, number>>(base, {
          params: { dataset_id: dataset || undefined, supervise },
        })
      ).data,
    enabled: mode === 'business' && !entity,
  })
  const page = useQuery({
    queryKey: [
      'staff-workspace-records',
      managerUserId,
      fileFilters,
      mode,
      resource,
      dataset,
      dimensions,
      offset,
      search,
      status,
      sort,
      descending,
    ],
    queryFn: async () =>
      (
        await http.get<Page>(registration ? '/admissions/registrations' : resource, {
          params: {
            limit,
            offset,
            ...(mode === 'business' && !registration ? dimensions : {}),
            ...(!registration ? { supervise } : {}),
            ...(manager && mode !== 'business' ? fileFilters : {}),
            ...(manager && mode === 'work' ? { include_attempts: true } : {}),
            quality_only: mode === 'quality' || undefined,
            search: search.trim() || undefined,
            status:
              mode === 'business' && entity !== 'enrollment' ? status || undefined : undefined,
            ...(entity === 'enrollment' ? { enrollment_status: status || undefined } : {}),
            processing_status: mode !== 'business' ? status || undefined : undefined,
            sort: registration ? undefined : sort || undefined,
            descending,
            dataset_id: dataset || undefined,
            workflow:
              entity === 'enrollment' ? 'enrollment' : entity === 'results' ? 'results' : undefined,
          },
        })
      ).data,
    enabled: (mode !== 'business' || Boolean(entity)) && (!needsDataset || Boolean(dataset)),
  })
  const filterCatalog = useQuery({
    queryKey: ['staff-business-options', domain, dataset],
    queryFn: () => API_GetStaffDashboard(domain, dataset ? { dataset_id: dataset } : {}),
    enabled: !manager && mode === 'business' && Boolean(page.data?.supported_filters?.length),
    staleTime: 60_000,
  })
  const filterOptions = (filterCatalog.data?.filters ?? []).filter(({ key }) =>
    page.data?.supported_filters?.includes(key)
  )
  const detail = useQuery({
    queryKey: ['staff-workspace-detail', resource, selected, dataset, managerUserId],
    queryFn: async () =>
      (
        await http.get<Detail & { file?: StaffFileDetail }>(
          `${resource}/${encodeURIComponent(selected)}`,
          { params: { dataset_id: dataset || undefined, supervise } }
        )
      ).data,
    enabled: Boolean(selected) && !registration,
    refetchInterval: ({ state }) =>
      state.data?.file?.processing_status === 'PROCESSING' ? 4000 : false,
  })
  const related = useQuery({
    queryKey: [
      'staff-workspace-relation',
      resource,
      selected,
      relation,
      dataset,
      relationOffset,
      managerUserId,
    ],
    queryFn: async () =>
      (
        await http.get<Page>(
          relation === 'applications'
            ? '/admissions/registrations'
            : `${resource}/${encodeURIComponent(selected)}/relations/${relation}`,
          {
            params: {
              limit,
              offset: relationOffset,
              dataset_id: dataset || undefined,
              ...(relation === 'applications'
                ? { applicant_code: detail.data?.item?.applicant_code }
                : { supervise }),
            },
          }
        )
      ).data,
    enabled: Boolean(
      selected &&
      relation &&
      detail.data &&
      (relation !== 'applications' || detail.data.item?.applicant_code)
    ),
  })
  const visible = page.data?.items ?? []
  const title =
    mode === 'activity'
      ? 'Hoạt động nhân viên'
      : mode === 'work'
        ? 'Theo dõi công việc'
        : mode === 'files'
          ? manager
            ? 'Tệp dữ liệu'
            : 'Quản lý dữ liệu nguồn'
          : mode === 'quality'
            ? 'Kiểm tra dữ liệu'
            : manager
              ? 'Dữ liệu nghiệp vụ'
              : (catalog[entity]?.[0] ?? 'Hồ sơ và danh mục')
  const fields =
    mode !== 'business'
      ? dataAdmin
        ? [
            'filename',
            'dataset',
            'uploader',
            'uploaded_at',
            'size_bytes',
            'rows',
            'sheet_count',
            'rows_to_fix',
            'processing_status',
          ]
        : ['filename', 'dataset', 'uploader', 'uploaded_at', 'rows', 'processing_status']
      : businessFields(visible[0] ?? {}, manager)
  const heading = catalog[entity]?.[0] ?? title
  const keyFor = (row: RecordRow, kind = entity) =>
    kind === 'employee-qualifications'
      ? `${row.employee_id}-${row.qualification_id}`
      : String(row[catalog[kind]?.[1] ?? 'job_id'])
  const changeEntity = (kind: string) => {
    setEntity(kind)
    setDimensions({})
    setOffset(0)
    setSelected('')
    setApplication(null)
    setRelation('')
    setSearch('')
    setStatus('')
    setSort('')
  }
  function open(row: RecordRow) {
    detailTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setRelationOffset(0)
    setDownloadError(false)
    setRelation('')
    if (mode !== 'business') {
      setFileSelection({
        job_id: Number(row.job_id),
        uploader: typeof row.uploader === 'string' ? row.uploader : null,
        uploaded_at: typeof row.uploaded_at === 'string' ? row.uploaded_at : null,
        rows: typeof row.rows === 'number' ? row.rows : null,
      })
    }
    if (registration) setApplication(row)
    else {
      setSelected(keyFor(row))
      if (entity === 'applicants') setRelation('applications')
    }
  }
  async function download(filename: string, jobId: string) {
    try {
      const { data } = await http.get<Blob>(`${resource}/${jobId}/download`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setDownloadError(true)
    }
  }
  const file =
    detail.data?.file && String(detail.data.file.job_id) === selected
      ? fileIdentity(detail.data.file, fileSelection)
      : null
  const item = detail.data?.item ?? application
  const datasetPicker = (
    <select
      aria-label="Bộ dữ liệu"
      className={filterControlClassName}
      value={dataset}
      onChange={(e) => {
        setDataset(e.target.value)
        setSelected('')
        setApplication(null)
        setOffset(0)
      }}
    >
      <option value="">{needsDataset ? 'Chọn bộ dữ liệu tuyển sinh' : 'Tất cả bộ dữ liệu'}</option>
      {(datasets.data ?? []).map((row) => (
        <option key={row.dataset_id} value={row.dataset_id}>
          {row.dataset_name}
        </option>
      ))}
    </select>
  )
  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        description={
          mode === 'work'
            ? 'Theo dõi kết quả tiếp nhận, kiểm tra, tổng hợp và cập nhật của từng lần nạp.'
            : mode === 'activity'
              ? 'Tra cứu các lần nạp theo nhân viên, bộ dữ liệu và thời gian.'
              : undefined
        }
        breadcrumb={[
          dataAdmin ? 'Quản trị dữ liệu' : manager ? 'Quản lý phòng ban' : 'Không gian cán bộ',
          title,
        ]}
        actions={
          mode === 'quality' && !manager ? (
            <Link className="text-primary underline" href="/staff/quality-issues">
              Yêu cầu sửa lỗi
            </Link>
          ) : undefined
        }
      />
      {mode === 'business' && domain === 'admissions' && !entity && datasetPicker}
      {mode === 'business' && !entity ? (
        overview.isPending ? (
          <LoadingState />
        ) : overview.isError ? (
          <ErrorState
            message="Không thể tải tổng quan nghiệp vụ."
            onRetry={() => void overview.refetch()}
          />
        ) : (
          <div className="space-y-3">
            <div
              className={cn(
                'grid gap-3 sm:grid-cols-2',
                dataAdmin ? 'md:grid-cols-4 xl:grid-cols-7' : 'lg:grid-cols-3'
              )}
            >
              {Object.entries(overview.data).map(([kind, count]) => (
                <Card key={kind}>
                  <button
                    className={cn('block w-full text-left', dataAdmin ? 'px-3 py-2.5' : 'p-4')}
                    onClick={() => changeEntity(kind)}
                  >
                    <span
                      className={cn(
                        'block',
                        dataAdmin ? 'truncate text-xs text-slate-500' : 'text-sm'
                      )}
                    >
                      {catalog[kind]?.[0] ?? kind}
                    </span>
                    <strong className={dataAdmin ? 'text-lg tabular-nums' : 'text-2xl'}>
                      {count.toLocaleString('vi-VN')}
                    </strong>
                  </button>
                </Card>
              ))}
            </div>
            {dataAdmin && <BusinessCharts domain={domain} />}
          </div>
        )
      ) : (
        <Card>
          <div className="space-y-3 p-4">
            {heading !== title && <h2 className="text-lg font-semibold">{heading}</h2>}
            {mode === 'business' && Object.values(dimensions).some(Boolean) && (
              <div className="flex flex-wrap gap-2 text-sm">
                {Object.entries(dimensions)
                  .filter(([, value]) => value)
                  .map(([key, value]) => (
                    <Button
                      key={key}
                      variant="outline"
                      onClick={() => {
                        setDimensions((current) =>
                          Object.fromEntries(
                            Object.entries(current).filter(([field]) => field !== key)
                          )
                        )
                        setOffset(0)
                      }}
                      aria-label={`Bỏ bộ lọc ${businessFilters[key]}`}
                    >
                      {businessFilters[key]} ·{' '}
                      {businessSubsets[value] ?? managerStatusLabels[value] ?? value} ×
                    </Button>
                  ))}
              </div>
            )}
            {filterOptions.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {filterOptions.map(({ key, label, options }) => (
                  <label key={key} className="grid gap-1 text-sm">
                    {label}
                    <select
                      className={filterControlClassName}
                      value={dimensions[key] ?? ''}
                      onChange={(event) => {
                        const value = event.target.value
                        setDimensions((current) => ({ ...current, [key]: value }))
                        setOffset(0)
                      }}
                    >
                      <option value="">Tất cả</option>
                      {options.map(({ value, label: title }) => (
                        <option key={value} value={value}>
                          {managerStatusLabels[value] ?? title ?? value}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              {(needsDataset || (manager && mode !== 'business')) && datasetPicker}
              {manager && mode !== 'business' && (
                <>
                  <input
                    className={filterControlClassName}
                    aria-label="Người nạp"
                    placeholder="Tên tài khoản người nạp"
                    maxLength={100}
                    value={uploader}
                    onChange={(e) => {
                      setUploader(e.target.value)
                      setOffset(0)
                    }}
                  />
                  <label className="grid text-xs">
                    Từ ngày
                    <input
                      className={filterControlClassName}
                      type="date"
                      value={from}
                      onChange={(e) => {
                        setFrom(e.target.value)
                        setOffset(0)
                      }}
                    />
                  </label>
                  <label className="grid text-xs">
                    Đến ngày
                    <input
                      className={filterControlClassName}
                      type="date"
                      value={through}
                      onChange={(e) => {
                        setThrough(e.target.value)
                        setOffset(0)
                      }}
                    />
                  </label>
                </>
              )}
              <input
                aria-label="Tìm kiếm"
                placeholder={mode === 'business' ? 'Tìm kiếm bản ghi' : 'Tên tệp hoặc bộ dữ liệu'}
                className={filterControlClassName}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setOffset(0)
                }}
              />
              {mode === 'business' && registration ? (
                <select
                  aria-label="Trạng thái hồ sơ"
                  className={filterControlClassName}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value)
                    setOffset(0)
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  {Object.entries(managerStatusLabels)
                    .filter(([value]) =>
                      (entity === 'enrollment'
                        ? ['PENDING', 'CONFIRMED', 'DECLINED']
                        : ['APPLIED', 'WAITLISTED', 'ACCEPTED', 'REJECTED']
                      ).includes(value)
                    )
                    .map(([value, title]) => (
                      <option value={value} key={value}>
                        {title}
                      </option>
                    ))}
                </select>
              ) : mode === 'business' && !manager ? (
                <input
                  aria-label="Lọc theo mã trạng thái"
                  placeholder="Mã trạng thái"
                  className={filterControlClassName}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value)
                    setOffset(0)
                  }}
                />
              ) : (
                mode !== 'business' && (
                  <select
                    aria-label="Trạng thái xử lý"
                    className={filterControlClassName}
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value)
                      setOffset(0)
                    }}
                  >
                    <option value="">Tất cả trạng thái</option>
                    {Object.entries(fileStates).map(([value, state]) => (
                      <option key={value} value={value}>
                        {state.label}
                      </option>
                    ))}
                  </select>
                )
              )}
              {!registration && (
                <select
                  aria-label="Cột sắp xếp"
                  className={filterControlClassName}
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value)
                    setOffset(0)
                  }}
                >
                  <option value="">Thứ tự mặc định</option>
                  {fields.map((field) => (
                    <option key={field} value={field}>
                      {fieldTitle(field, manager)}
                    </option>
                  ))}
                </select>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  setDescending(!descending)
                  setOffset(0)
                }}
              >
                {descending ? 'Giảm dần' : 'Tăng dần'}
              </Button>
            </div>
            {!manager &&
              needsDataset &&
              registration &&
              dataset &&
              ['results', 'enrollment'].includes(entity) && (
                <AdmissionsUpdateDownload
                  key={JSON.stringify([dataset, entity, registrationFilter])}
                  datasetId={Number(dataset)}
                  workflow={entity === 'results' ? 'results' : 'enrollment'}
                  filters={registrationFilter}
                />
              )}
          </div>
          {needsDataset && !dataset ? (
            <EmptyState title="Chọn bộ dữ liệu để xem bản ghi" />
          ) : page.isPending ? (
            <LoadingState />
          ) : page.isError ? (
            <ErrorState
              message="Không thể đọc danh sách dữ liệu."
              onRetry={() => void page.refetch()}
            />
          ) : (
            <>
              <Table
                manager={manager}
                rows={visible}
                fields={fields}
                onOpen={open}
                rowKey={keyFor}
                actionLabel={mode === 'business' ? 'Chi tiết' : 'Thao tác'}
              />
              <div className="flex flex-wrap items-center justify-end gap-3 p-4">
                {mode === 'business' && !manager && !registration && (
                  <span className="mr-auto text-xs text-muted-foreground">
                    {page.data.updated_at
                      ? `Đồng bộ gần nhất · ${displayUploadedAt(page.data.updated_at)}`
                      : 'Chưa ghi nhận thời điểm đồng bộ'}
                  </span>
                )}
                <span>
                  {page.data.total.toLocaleString('vi-VN')}{' '}
                  {mode === 'business' ? 'bản ghi' : 'lần nạp'}
                </span>
                <Button
                  variant="outline"
                  disabled={offset === 0}
                  onClick={() => setOffset(offset - limit)}
                >
                  Trước
                </Button>
                <Button
                  variant="outline"
                  disabled={offset + limit >= page.data.total}
                  onClick={() => setOffset(offset + limit)}
                >
                  Sau
                </Button>
              </div>
            </>
          )}
        </Card>
      )}
      <Dialog
        open={Boolean(selected || application)}
        onOpenChange={(opened) => {
          if (!opened) {
            setSelected('')
            setApplication(null)
            setFileSelection(null)
            setRelation('')
          }
        }}
      >
        <RightDrawerContent
          showCloseButton
          className="max-w-[680px] gap-4 overflow-y-auto overscroll-contain p-5"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            detailTrigger.current?.focus()
          }}
        >
          <DialogTitle className="pr-10">
            {mode === 'business' ? `Chi tiết ${heading.toLowerCase()}` : 'Chi tiết tệp dữ liệu'}
          </DialogTitle>
          {selected && detail.isPending && <LoadingState />}
          {selected && detail.isError && (
            <ErrorState message="Không thể đọc chi tiết." onRetry={() => void detail.refetch()} />
          )}
          {file && (
            <StaffFileDetails
              file={file}
              showProcessingLink={!manager}
              dataAdmin={dataAdmin}
              downloadError={downloadError}
              onDownload={() => void download(file.filename, String(file.job_id))}
            />
          )}
          {item && (
            <BusinessEntityDetail
              key={`${entity}-${selected}`}
              heading={heading}
              selectedId={selected}
              item={item}
              fields={businessFields(item, manager)}
              fieldTitle={(key) => fieldTitle(key, manager)}
              display={(key, value) => display(key, value, manager)}
              relations={detail.data?.relations ?? []}
              relation={relation}
              onSelectRelation={(kind) => {
                setRelation(kind)
                setRelationOffset(0)
              }}
              relationLabel={(kind) => catalog[kind]?.[0] ?? kind}
              relatedLoading={related.isPending}
              relatedError={related.isError}
              onRetryRelated={() => void related.refetch()}
              relatedRows={related.data?.items ?? []}
              relatedTotal={related.data?.total}
              relatedOffset={relationOffset}
              limit={limit}
              onPrevRelated={() => setRelationOffset(relationOffset - limit)}
              onNextRelated={() => setRelationOffset(relationOffset + limit)}
              renderRelatedTable={(rows) => (
                <Table
                  rows={rows}
                  manager={manager}
                  fields={businessFields(rows[0] ?? {}, manager)}
                  rowKey={(row) => keyFor(row, relation)}
                  onOpen={
                    relation === 'applications'
                      ? undefined
                      : (row) => {
                          changeEntity(relation)
                          setSelected(keyFor(row, relation))
                        }
                  }
                />
              )}
              correctionSlot={
                canCorrectAdmissions &&
                application &&
                dataset &&
                (entity === 'results' || entity === 'enrollment') &&
                typeof application.admission_id === 'number' &&
                typeof application.revision === 'number' ? (
                  <AdmissionCorrection
                    key={application.admission_id}
                    datasetId={Number(dataset)}
                    admissionId={application.admission_id}
                    revision={application.revision}
                    enrollment={entity === 'enrollment'}
                  />
                ) : undefined
              }
            />
          )}
        </RightDrawerContent>
      </Dialog>
    </div>
  )
}

export function StaffWorkspaceView({
  mode,
  dataAdmin = false,
  initial,
}: {
  mode: Mode
  dataAdmin?: boolean
  initial?: Record<string, string>
}) {
  const [chosen, setChosen] = useState(initial?.domain ?? '')
  return (
    <StaffContextGate>
      {(context) => {
        const domain =
          context.domains.find((entry) => entry.domain === chosen)?.domain ||
          context.default_domain ||
          context.domains[0]?.domain
        if (!domain) return <EmptyState title="Chưa có phạm vi nghiệp vụ" />
        return (
          <>
            {context.domains.length > 1 && (
              <select
                aria-label="Lĩnh vực"
                className={filterControlClassName}
                value={domain}
                onChange={(e) => setChosen(e.target.value)}
              >
                {context.domains.map((entry) => (
                  <option key={entry.domain} value={entry.domain}>
                    {entry.name}
                  </option>
                ))}
              </select>
            )}
            <Workspace
              key={`${domain}:${JSON.stringify(initial)}`}
              domain={domain}
              mode={mode}
              dataAdmin={dataAdmin}
              initial={domain === initial?.domain ? initial : undefined}
            />
          </>
        )
      }}
    </StaffContextGate>
  )
}

export function WorkspaceNotificationsView({
  manager = false,
  dataAdmin = false,
}: { manager?: boolean; dataAdmin?: boolean } = {}) {
  const workspace = dataAdmin ? 'DATA_ADMIN' : manager ? 'MANAGER' : 'STAFF'
  const [offset, setOffset] = useState(0)
  const query = useQuery({
    queryKey: ['workspace-notifications-page', workspace, offset],
    queryFn: () => API_ListNotifications(workspace, offset),
  })
  return (
    <div className="space-y-4">
      <PageHeader
        title="Thông báo"
        breadcrumb={[
          dataAdmin ? 'Quản trị dữ liệu' : manager ? 'Quản lý phòng ban' : 'Không gian cán bộ',
          'Thông báo',
        ]}
      />
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message="Không thể tải thông báo." onRetry={() => void query.refetch()} />
      ) : !query.data.items.length ? (
        <EmptyState title="Chưa có thông báo" />
      ) : (
        <Card>
          <ul className="divide-y">
            {query.data.items.map((item) => (
              <li key={item.notification_id ?? item.event_id} className="space-y-1 p-4">
                {(item.href?.startsWith('/data/') && dataAdmin) || item.issue_id ? (
                  <Link
                    className="text-primary underline"
                    href={
                      item.href?.startsWith('/data/') && dataAdmin
                        ? item.href
                        : issueNotificationHref(workspace, item.issue_id ?? '')
                    }
                  >
                    {item.title}
                  </Link>
                ) : (
                  <strong>{item.title}</strong>
                )}
                {item.message && <p className="text-sm">{item.message}</p>}
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-3 p-4">
            <Button variant="outline" disabled={!offset} onClick={() => setOffset(offset - 20)}>
              Trước
            </Button>
            <Button
              variant="outline"
              disabled={query.data.items.length < 20}
              onClick={() => setOffset(offset + 20)}
            >
              Sau
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}

export function StaffNotificationsView() {
  return <StaffContextGate>{() => <WorkspaceNotificationsView />}</StaffContextGate>
}

export function StaffBatchesView() {
  return (
    <StaffContextGate>
      {(context) => {
        const domain = context.default_domain ?? context.domains[0]?.domain
        return domain ? (
          <BatchTable domain={domain} />
        ) : (
          <EmptyState title="Chưa có phạm vi nghiệp vụ" />
        )
      }}
    </StaffContextGate>
  )
}

function BatchTable({ domain }: { domain: string }) {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const router = useRouter()
  const batch = useQuery({
    queryKey: ['staff-batches', domain, search, offset],
    queryFn: async () =>
      (await http.get<Page>(`/staff/batches/${domain}`, { params: { search, offset, limit } }))
        .data,
  })
  return (
    <div className="space-y-4">
      <PageHeader
        title="Các đợt nạp"
        breadcrumb={['Không gian cán bộ', 'Theo dõi nạp dữ liệu']}
        actions={
          <Link className="underline" href="/staff/ingestion">
            Xem các lần nạp
          </Link>
        }
      />
      <Card>
        <div className="p-4">
          <input
            className={filterControlClassName}
            value={search}
            aria-label="Tìm đợt nạp theo tên tệp"
            placeholder="Tên tệp Excel"
            onChange={(event) => {
              setSearch(event.target.value)
              setOffset(0)
            }}
          />
        </div>
        {batch.isPending ? (
          <LoadingState />
        ) : batch.isError ? (
          <ErrorState
            message="Không tải được danh sách đợt nạp."
            onRetry={() => void batch.refetch()}
          />
        ) : (
          <>
            <Table
              rows={batch.data.items}
              fields={['batch_id', 'filename', 'uploaded_at', 'step_count', 'synced_steps']}
              onOpen={(row) => router.push(`/staff/ingestion/workbooks/${row.batch_id}`)}
              rowKey={(row) => String(row.batch_id)}
            />
            <div className="flex justify-end gap-3 p-4">
              <Button
                variant="outline"
                disabled={!offset}
                onClick={() => setOffset(offset - limit)}
              >
                Trước
              </Button>
              <Button
                variant="outline"
                disabled={offset + limit >= batch.data.total}
                onClick={() => setOffset(offset + limit)}
              >
                Sau
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
