'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { CheckCircle2, CircleAlert, Clock, FileUp, History, Upload, X } from 'lucide-react'
import { toast } from 'sonner'

import { getApiErrorCode, getApiErrorMessage, getErrorMessageForCode } from '@/api/http'
import { API_ListDatasets } from '@/api/shared/datasets'
import { API_GetIngestionJob } from '@/api/shared/ingestion'
import {
  API_AnalyzeStaffImport,
  API_ConfirmImportProfile,
  API_DiscoverWorkbook,
  API_GetStaffImportReport,
  API_GetQualityReviewAvailability,
  API_ProposeValueMapping,
  importMappingPath,
  API_ListStaffImportTypes,
  API_ReadUploadFileLayout,
  API_UploadIngestion,
} from '@/api/staff/upload'
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  ErrorState,
  Tag,
  formatDateTime,
  formatNumber,
  statusLabel,
  statusTone,
} from '@/components/page/page-parts'
import { QualityEvidence } from '@/components/page/quality-evidence'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ASK_AI_PATHS } from '@/config/menu'
import type { DatasetItem } from '@/types/datasets'
import type { IngestionJob } from '@/types/ingestion'
import type { StaffContext } from '@/types/staff-context'
import type {
  StaffImportDateFormat,
  StaffImportLayout,
  StaffImportIssue,
  StaffImportOptions,
  UploadDomain,
  UploadFileLayout,
  WorkbookDiscovery,
} from '@/types/staff-upload'

import { CorrectionWorkspaceTable } from './correction-workspace-table'
import { StaffAcademicWorkbook } from './staff-academic-workbook'
import {
  AdmissionsUpdateDownload,
  DUPLICATE_KEY_ISSUE,
  ImportDuplicateKeyReview,
  ImportLayoutReview,
  ImportReferenceReview,
  StaffBusinessImportStatus,
  businessImportQueryKey,
  businessImportStageLabel,
  formatIssueMessage,
  ignoreSourceColumn,
} from './staff-business-import'
import { StaffAccessDeniedState, StaffContextGate } from './staff-context-gate'
import {
  BRONZE_SUCCESS_MESSAGE,
  CSV_DELIMITER_OPTIONS,
  CSV_ENCODING_OPTIONS,
  CSV_QUOTE_CHAR_OPTIONS,
  INGESTION_POLL_INTERVAL_MS,
  datasetAllowsWorkflow,
  domainLabel,
  extractSafeValidationDetails,
  formatBytes,
  getFileExtension,
  isCsvFilename,
  isExcelFilename,
  isIngestionJobActive,
  isValidUploadFilename,
} from './staff-helpers'
import { RecentUploads, UploadTodoList } from './staff-upload-page-parts'
import { StaffValueIssues } from './staff-value-issues'
import { StaffWorkbookPlan } from './staff-workbook-plan'

import type { CorrectionRow } from './correction-workspace-table'

const DATASET_PAGE_SIZE = 100
const sheetReasons: Record<string, string> = {
  empty: 'Bỏ qua vì sheet trống',
  no_data: 'Bỏ qua vì không có dòng dữ liệu',
  documentation: 'Bỏ qua vì là hướng dẫn, ghi chú hoặc tổng hợp',
  hidden: 'Bỏ qua vì sheet bị ẩn',
  needs_mapping: 'Cần xác nhận ánh xạ',
  incompatible_destination: 'Bỏ qua vì không phù hợp bộ tiếp nhận',
  invalid_header: 'Cần kiểm tra dòng tiêu đề',
}

/** Gợi ý cách sửa cho một sheet chưa nạp được, bằng lời của nhân viên nghiệp vụ. */
export function sheetAdvice(
  sheet: WorkbookDiscovery['sheets'][number],
  domains: StaffContext['domains']
): string | null {
  switch (sheet.status === 'forbidden_domain' ? 'forbidden_domain' : sheet.reason) {
    case 'forbidden_domain': {
      const names = (sheet.foreign_domains ?? []).map((d) => domainLabel(d, domains))
      return `Đây là dữ liệu ${names.length ? names.join(', ') : 'của phòng khác'}, tài khoản của bạn không nạp được. Gửi tệp cho phòng phụ trách.`
    }
    case 'empty':
    case 'no_data':
      return 'Sheet này không có dòng dữ liệu. Kiểm tra lại đã chọn đúng tệp chưa.'
    case 'hidden':
      return 'Sheet đang bị ẩn nên được bỏ qua. Bỏ ẩn sheet nếu cần nạp.'
    case 'invalid_header':
    case 'unrecognized_layout':
      return 'Tên cột chưa giống mẫu nào. Dòng đầu tiên phải là tên cột: bỏ các dòng tiêu đề trang trí hoặc ô gộp phía trên, rồi chọn lại tệp.'
    default:
      return null
  }
}

function workbookSheetStatus({ status, reason }: WorkbookDiscovery['sheets'][number]) {
  if (status === 'recognized') return 'Đã nhận diện'
  if (status === 'confirm') return 'Cần xác nhận'
  if (status === 'manual') return 'Cần ánh xạ thủ công'
  if (status === 'forbidden_domain') {
    return 'Dữ liệu thuộc lĩnh vực khác. Tài khoản của bạn không có quyền nạp.'
  }
  return sheetReasons[reason ?? ''] ?? 'Chưa nhận diện được nghiệp vụ hỗ trợ'
}
const uploadDialogTiming =
  'data-[state=open]:duration-300 data-[state=closed]:duration-75 motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none'

const inputClass =
  'h-10 w-full rounded-lg border border-[#cbd4e3] bg-white px-3 text-sm text-[#17233d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:bg-slate-50 disabled:text-slate-500'

type CheckedUpload = {
  file: File
  datasetId: number
  parserKey: string
  optionsKey: string
  layout: UploadFileLayout
  analysis: StaffImportLayout | null
}

function JobTrackerCard({
  jobId,
  initialJob,
  dataAdmin,
}: {
  jobId: number
  initialJob: IngestionJob
  dataAdmin: boolean
}) {
  const query = useQuery({
    queryKey: ['ingestion-jobs', jobId],
    queryFn: () => API_GetIngestionJob(jobId),
    initialData: initialJob,
    refetchInterval: (q) =>
      q.state.data && isIngestionJobActive(q.state.data.status)
        ? INGESTION_POLL_INTERVAL_MS
        : false,
  })

  const job = query.data ?? initialJob
  const status = (job?.status ?? initialJob.status ?? 'QUEUED').toUpperCase()
  const active = isIngestionJobActive(status)
  const validationDetails = extractSafeValidationDetails(job.validation_report)
  // Tệp nghiệp vụ: sau khi lưu Bronze còn làm sạch, tổng hợp và cập nhật vào hệ thống. Đọc cùng
  // kết quả (chung cache) với StaffBusinessImportStatus để thẻ và dòng "Giai đoạn" không đứng ở
  // "Đã tiếp nhận tệp" khi dữ liệu đã lưu xong.
  const business = useQuery({
    queryKey: businessImportQueryKey(jobId),
    queryFn: () => API_GetStaffImportReport(jobId),
    enabled: status === 'SUCCESS' && Boolean(job.import_type),
  })
  const businessImport =
    status === 'SUCCESS' && Boolean(job.import_type) && !job.bronze_only && !job.quality_review
  // Nhãn ngắn ở góc thẻ; câu đầy đủ đã có trong khung kết quả bên dưới.
  const businessTag =
    status === 'SUCCESS' && job.import_type
      ? !business.data
        ? 'Đã tiếp nhận tệp'
        : business.data.database_committed
          ? 'Hoàn tất'
          : businessImportStageLabel(business.data) === 'Chưa lưu được dữ liệu'
            ? 'Chưa lưu được'
            : business.data.bronze_only
              ? 'Đã tiếp nhận tệp'
              : 'Đang xử lý'
      : null

  return (
    <Card
      title="Theo dõi lần nạp"
      subtitle={`Tệp: ${job.source_table ?? '—'}`}
      right={
        <Tag
          tone={
            businessTag === 'Chưa lưu được'
              ? 'rose'
              : businessTag === 'Đang xử lý'
                ? 'amber'
                : statusTone(status)
          }
        >
          {businessTag ?? statusLabel(status)}
        </Tag>
      }
    >
      <div className="space-y-3 text-sm">
        {status === 'QUEUED' && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"
          >
            <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Đã tiếp nhận yêu cầu — Đang chờ xử lý</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Hệ thống đã ghi nhận tệp vào hàng đợi kiểm tra và sẽ xử lý trong giây lát.
              </p>
            </div>
          </div>
        )}

        {status === 'RUNNING' && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"
          >
            <Skeleton className="mt-1 size-3 shrink-0 bg-amber-200" aria-hidden="true" />
            <div>
              <p className="font-semibold">Đang xử lý tệp dữ liệu</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Hệ thống đang kiểm tra cấu trúc và lưu dữ liệu…
              </p>
            </div>
          </div>
        )}

        {status === 'RETRY_WAIT' && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900"
          >
            <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Đang chờ hệ thống tự động thử lại (RETRY_WAIT)</p>
              <p className="mt-0.5 text-amber-800">
                Lần xử lý tạm thời bị gián đoạn. Hệ thống sẽ tự động chạy lại trong giây lát.
              </p>
            </div>
          </div>
        )}

        {/* Tệp nghiệp vụ: kết quả và các bước nằm trong StaffBusinessImportStatus, không lặp lại
            khung "Đã lưu tệp" ở đây. */}
        {status === 'SUCCESS' && !businessImport && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {job.bronze_only
                  ? 'Chỉ lưu Bronze · chưa đồng bộ nghiệp vụ'
                  : job.quality_review
                    ? 'Đã gửi để quản trị viên kiểm tra chất lượng'
                    : job.import_type
                      ? 'Đã lưu tệp vào Bronze'
                      : BRONZE_SUCCESS_MESSAGE}
              </p>
              <p className="mt-0.5 text-emerald-800">
                Đã đọc {formatNumber(job.rows_read)} dòng · Đã ghi {formatNumber(job.rows_written)}{' '}
                dòng · Loại {formatNumber(job.rows_rejected)} dòng.
              </p>
            </div>
          </div>
        )}

        {status === 'SUCCESS' && job.import_type && (
          <StaffBusinessImportStatus
            jobId={jobId}
            rows={{
              read: job.rows_read ?? 0,
              written: job.rows_written ?? 0,
              rejected: job.rows_rejected ?? 0,
            }}
          />
        )}

        {(status === 'FAILED' || status === 'REJECTED') && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-rose-900"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">
                {status === 'REJECTED'
                  ? 'Yêu cầu nạp dữ liệu bị từ chối (REJECTED)'
                  : 'Nạp dữ liệu không thành công (FAILED)'}
              </p>
              <p className="text-rose-800">
                {getErrorMessageForCode(job.error_message) ??
                  'Tệp dữ liệu chưa đạt kiểm tra hoặc gặp lỗi khi lưu vào Bronze. Vui lòng kiểm tra lại tệp nguồn và tải lên bản mới.'}
              </p>
              {validationDetails.length > 0 && (
                <ul className="list-disc pl-4 text-rose-700">
                  {validationDetails.map((detail, idx) => (
                    <li key={idx}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
          <span>
            {/* Tệp nghiệp vụ: các bước xử lý đã hiện ở khung kết quả, không lặp lại ở đây. */}
            {!businessTag && (
              <>
                Giai đoạn:{' '}
                <strong className="text-slate-700">
                  {status === 'SUCCESS' ? 'Đã tiếp nhận tệp' : statusLabel(job.stage ?? status)}
                </strong>{' '}
                ·{' '}
              </>
            )}
            Tạo lúc: {formatDateTime(job.created_at)}
            {active && ' · Tự động cập nhật mỗi 4 giây'}
          </span>
          <Link
            href={`${dataAdmin ? '/data/ingestion' : '/staff/ingestion'}?jobId=${job.ingestion_job_id}`}
            className="inline-flex items-center gap-1 font-semibold text-[#BE123C] hover:text-[#9F1239] hover:underline"
          >
            <History className="size-3.5" aria-hidden="true" />
            Xem trong lịch sử nạp dữ liệu
          </Link>
        </div>

        {query.isError && (
          <ErrorState
            message={getApiErrorMessage(query.error, 'Không cập nhật được trạng thái job.')}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        )}
      </div>
    </Card>
  )
}

function UploadContent({
  context,
  onRunningChange,
  dataAdmin = false,
}: {
  context: StaffContext
  onRunningChange: (running: boolean) => void
  dataAdmin?: boolean
}) {
  const [workbookRunning, setWorkbookRunning] = useState(false)
  const [dragging, setDragging] = useState(false)
  // Đã nhận ra tệp thì thu gọn hai ô chọn; "Đổi" mở lại.
  const [showPickers, setShowPickers] = useState(false)
  const queryClient = useQueryClient()
  const hasMultipleDomains = context.domains.length > 1 || context.default_domain == null
  const datasetDomain = hasMultipleDomains ? undefined : (context.default_domain as UploadDomain)
  // "Nạp lại" / "Nạp mới" ở trang Tổng quan mở trang này với ?dataset_id=… để chọn sẵn bộ dữ liệu.
  const searchParams = useSearchParams()
  const [selectedDatasetId, setSelectedDatasetId] = useState(
    () => searchParams?.get('dataset_id') ?? ''
  )
  const [manualSheet, setManualSheet] = useState('')
  const [selectedWorkflow, setSelectedWorkflow] = useState('')
  const [dateFormat, setDateFormat] = useState<StaffImportDateFormat>('%Y-%m-%d')
  const [columnChoices, setColumnChoices] = useState<Record<string, string>>({})
  const [uploadValidationIssues, setUploadValidationIssues] = useState<StaffImportIssue[]>([])
  const [checkedUpload, setCheckedUpload] = useState<CheckedUpload | null>(null)

  // File & parser options
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileSelection, setFileSelection] = useState(0)
  const discoveryScope = useId()
  const lastDefaultDiscovery = useRef<unknown>(null)
  const [customizeParser, setCustomizeParser] = useState(false)
  const [csvEncoding, setCsvEncoding] = useState('utf-8')
  const [csvDelimiter, setCsvDelimiter] = useState(',')
  const [csvQuoteChar, setCsvQuoteChar] = useState('"')
  const [excelSheetName, setExcelSheetName] = useState('')
  const [excelSheetGroup, setExcelSheetGroup] = useState<string[]>([])
  const [excelHeaderRow, setExcelHeaderRow] = useState('1')
  const [skipRows, setSkipRows] = useState('0')

  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [submittedJob, setSubmittedJob] = useState<IngestionJob | null>(null)

  const datasetsQuery = useQuery({
    queryKey: ['datasets', 'staff-upload', datasetDomain],
    enabled: context.can_upload,
    queryFn: async () => {
      const datasets: DatasetItem[] = []
      for (let offset = 0; ; offset += DATASET_PAGE_SIZE) {
        const page = await API_ListDatasets({
          domain: datasetDomain,
          limit: DATASET_PAGE_SIZE,
          offset,
        })
        datasets.push(...page)
        if (page.length < DATASET_PAGE_SIZE) return datasets
      }
    },
  })

  const workflowsQuery = useQuery({
    queryKey: ['staff-import-types', context.user_id],
    queryFn: API_ListStaffImportTypes,
    enabled: context.can_upload && Boolean(selectedDatasetId || selectedFile),
  })

  const workbookParser = customizeParser
    ? { header_row: Number(excelHeaderRow), skip_rows: Number(skipRows) }
    : {}
  const discoveryIsCsv = Boolean(selectedFile && isCsvFilename(selectedFile.name))
  const discoveryParser = discoveryIsCsv
    ? customizeParser
      ? {
          delimiter: csvDelimiter,
          encoding: csvEncoding.trim(),
          quote_char: csvQuoteChar,
          skip_rows: Number(skipRows),
        }
      : {}
    : workbookParser
  const discoveryQuery = useQuery({
    queryKey: [
      'import-workbook-plan',
      discoveryScope,
      fileSelection,
      selectedDatasetId,
      discoveryParser,
    ],
    queryFn: () => API_DiscoverWorkbook(selectedFile!, discoveryParser, Number(selectedDatasetId)),
    enabled:
      context.can_upload &&
      !!selectedFile &&
      (isExcelFilename(selectedFile.name) || discoveryIsCsv) &&
      (!customizeParser ||
        (Number.isInteger(Number(skipRows)) &&
          Number(skipRows) >= 0 &&
          (discoveryIsCsv
            ? Boolean(csvEncoding.trim()) && csvDelimiter.length === 1 && csvQuoteChar.length === 1
            : Number.isInteger(Number(excelHeaderRow)) && Number(excelHeaderRow) > 0))),
    retry: false,
    refetchOnWindowFocus: false,
  })
  const discovery = discoveryQuery.data?.sheets ? discoveryQuery.data : undefined
  const foreignOnly = Boolean(
    discovery?.sheets.some((sheet) => sheet.status === 'forbidden_domain') &&
    !discovery.sheets.some((sheet) => sheet.candidates.length > 0 || sheet.status === 'manual')
  )
  const isMixedWorkbook =
    !manualSheet &&
    (discovery?.kind === 'mixed' ||
      (discovery?.kind === 'needs_review' &&
        discovery.sheets.filter((sheet) => sheet.candidates.length > 0).length > 1))
  // Trường hợp đơn giản (một sheet nhận ra được, hoặc tệp không khớp bộ đã chọn) chỉ cần một dòng;
  // nhiều sheet, cần ánh xạ hay xác nhận thì vẫn hiện bảng chi tiết bên dưới.
  const recognizedSheet = discovery?.sheets.find((sheet) => sheet.status === 'recognized')
  const recognizedLabel = recognizedSheet?.candidates
    .map((id) => workflowsQuery.data?.find((entry) => entry.import_type === id)?.label ?? id)
    .join(', ')
  const simpleDiscovery: 'recognized' | 'mismatch' | null =
    !discovery || manualSheet
      ? null
      : discovery.kind === 'single' &&
          recognizedSheet &&
          !discovery.sheets.some((sheet) => sheet.reason === 'needs_mapping')
        ? 'recognized'
        : discovery.kind === 'none' &&
            selectedDatasetId &&
            discovery.sheets.some((sheet) => sheet.reason === 'incompatible_destination')
          ? 'mismatch'
          : null

  useEffect(() => {
    if (
      !discovery ||
      manualSheet ||
      (discoveryIsCsv && Boolean(selectedDatasetId)) ||
      !datasetsQuery.data ||
      !workflowsQuery.data ||
      lastDefaultDiscovery.current === discovery ||
      (discovery.kind !== 'single' && discovery.kind !== 'same')
    )
      return
    lastDefaultDiscovery.current = discovery
    const recognized = discovery.sheets.filter((sheet) => sheet.status === 'recognized')
    const first = recognized[0]
    const id = first?.candidates[0]
    if (!first || !id) return
    const contract = workflowsQuery.data.find((item) => item.enabled && item.import_type === id)
    if (!contract) return
    const destinations = datasetsQuery.data.filter((dataset) =>
      datasetAllowsWorkflow(dataset, contract)
    )
    const explicit = destinations.filter((dataset) => dataset.upload_import_types?.includes(id))
    const suggestions = explicit.length ? explicit : destinations
    // Nhiều bộ dữ liệu cùng nhận loại tệp này (vd. Khung chương trình và Chương trình đào tạo):
    // chọn bộ có tên trùng tên sheet, nếu chỉ có đúng một bộ như vậy.
    const sameName = suggestions.filter(
      (dataset) => normalizeName(dataset.dataset_name) === normalizeName(first.name)
    )
    const destination =
      suggestions.length === 1 ? suggestions[0] : sameName.length === 1 ? sameName[0] : undefined
    if (!selectedDatasetId && destination) {
      setSelectedDatasetId(String(destination.dataset_id))
    } else if (
      selectedDatasetId &&
      !destinations.some((dataset) => String(dataset.dataset_id) === selectedDatasetId)
    ) {
      return
    }
    setSelectedWorkflow((current) => current || id)
    const [group] = discovery.groups
    if (discovery.groups.length === 1 && group?.length === recognized.length) {
      setExcelSheetGroup((current) => (current.length ? current : group))
    } else if (discovery.sheets.length > 1) {
      setExcelSheetName((current) => current || first.name)
    }
  }, [
    discovery,
    discoveryIsCsv,
    datasetsQuery.data,
    workflowsQuery.data,
    selectedDatasetId,
    manualSheet,
  ])

  const checkMutation = useMutation({
    mutationFn: async ({
      file,
      domain,
      datasetId,
      options,
      parserOptions,
    }: {
      file: File
      domain: UploadDomain
      datasetId: number
      options: StaffImportOptions
      parserOptions?: Record<string, unknown>
    }): Promise<CheckedUpload> => {
      const sourceType = isExcelFilename(file.name) ? 'EXCEL' : 'CSV'
      const layout = await API_ReadUploadFileLayout(file, domain, parserOptions, {
        options,
        datasetId,
      })
      const analysis =
        layout.columns.length > 0
          ? await API_AnalyzeStaffImport(
              domain,
              layout.columns,
              options,
              datasetId,
              sourceType,
              layout.column_kinds
            )
          : null
      return {
        file,
        datasetId,
        layout,
        analysis,
        parserKey: JSON.stringify(parserOptions ?? {}),
        optionsKey: JSON.stringify(options),
      }
    },
    onSuccess: (result) => {
      setUploadValidationIssues([])
      setCheckedUpload(result)
    },
  })

  const profileMutation = useMutation({
    mutationFn: confirmImportProfileForLayout,
    onSuccess: ({ revision }) => {
      setCheckedUpload((previous) =>
        previous?.analysis
          ? {
              ...previous,
              analysis: { ...previous.analysis, mapping_revision: revision },
            }
          : previous
      )
      toast.success('Đã lưu ánh xạ cho lần nạp sau.')
      void queryClient.invalidateQueries({ queryKey: ['import-workbook-plan'] })
    },
    onError: (error) => {
      setCheckedUpload(null)
      toast.error(getApiErrorMessage(error, 'Không lưu được ánh xạ. Hãy kiểm tra lại tệp.'))
    },
  })

  const headerAliasMutation = useMutation({
    mutationFn: ({ path, column, field }: { path: string; column: string; field: string }) =>
      API_ProposeValueMapping(path, {
        source_value: column,
        target_value: field,
        field,
        kind: 'HEADER',
      }),
    onSuccess: () => toast.success('Đã gửi đề xuất tên cột cho quản trị dữ liệu.'),
    onError: (error) => toast.error(getApiErrorMessage(error, 'Không gửi được đề xuất tên cột.')),
  })

  const uploadMutation = useMutation({
    mutationFn: API_UploadIngestion,
    onSuccess: (job) => {
      setSubmittedJob(job)
      setSelectedFile(null)
      setManualSheet('')
      setCheckedUpload(null)
      setColumnChoices({})
      setUploadValidationIssues([])
      setExcelSheetName('')
      setExcelSheetGroup([])
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      setCustomizeParser(false)
      setUploadProgress(null)
      toast.success(`Đã tiếp nhận tệp vào hàng đợi nạp dữ liệu (Job #${job.ingestion_job_id}).`)
      void queryClient.invalidateQueries({ queryKey: ['ingestion-jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['datasets'] })
    },
    onError: (error) => {
      setUploadProgress(null)
      if (
        isAxiosError<{ error?: { details?: { issues?: StaffImportIssue[] } } }>(error) &&
        ['IMPORT_REFERENCE_VALIDATION_FAILED', 'IMPORT_VALUE_VALIDATION_FAILED'].includes(
          getApiErrorCode(error) ?? ''
        )
      ) {
        setUploadValidationIssues(error.response?.data.error?.details?.issues ?? [])
      }
      if (getApiErrorCode(error) === 'IMPORT_CONFIGURATION_STALE') {
        setCheckedUpload(null)
        setValidationError('Cấu hình ánh xạ đã thay đổi. Hãy kiểm tra lại tệp.')
      }
    },
  })

  const isCsv = selectedFile ? isCsvFilename(selectedFile.name) : false
  const isExcel = selectedFile ? isExcelFilename(selectedFile.name) : false

  function validateFile(file: File | null): string | null {
    if (!file) {
      return 'Vui lòng chọn tệp dữ liệu (.csv, .xlsx hoặc .xlsm) để tải lên.'
    }
    const ext = getFileExtension(file.name)
    const allowed = context.accepted_extensions.map((item) => item.toLowerCase())
    if (!allowed.includes(ext)) {
      return `Định dạng tệp "${ext || 'không rõ'}" không được hỗ trợ. Chỉ chấp nhận: ${context.accepted_extensions.join(', ')}.`
    }
    if (!isValidUploadFilename(file.name)) {
      return 'Tên tệp chỉ được chứa chữ cái không dấu, số, dấu gạch ngang (-), gạch dưới (_) và dấu chấm (.), tối đa 200 ký tự.'
    }
    if (file.size === 0) {
      return 'Tệp đã chọn không có nội dung (0 byte).'
    }
    if (file.size > context.max_file_bytes) {
      return `Dung lượng tệp (${formatBytes(file.size)}) vượt quá giới hạn tối đa ${formatBytes(context.max_file_bytes)}.`
    }
    return null
  }

  function buildParserOptions(): { options?: Record<string, unknown>; error?: string } {
    if (!selectedFile) return {}
    const sheet = excelSheetGroup.length
      ? { sheet_names: excelSheetGroup }
      : excelSheetName
        ? { sheet_name: excelSheetName }
        : {}
    if (!customizeParser) return isExcel && Object.keys(sheet).length ? { options: sheet } : {}
    const parsedSkip = Number(skipRows)
    if (!Number.isInteger(parsedSkip) || parsedSkip < 0) {
      return { error: 'Số dòng bỏ qua (skip_rows) phải là số nguyên lớn hơn hoặc bằng 0.' }
    }

    if (isCsv) {
      if (!csvEncoding.trim()) {
        return { error: 'Vui lòng chọn hoặc nhập bảng mã (encoding) cho tệp CSV.' }
      }
      if (csvDelimiter.length !== 1) {
        return { error: 'Ký tự phân cách CSV phải gồm đúng 1 ký tự.' }
      }
      if (csvQuoteChar.length !== 1 || csvQuoteChar === csvDelimiter) {
        return { error: 'Ký tự trích dẫn CSV phải gồm 1 ký tự và khác ký tự phân cách.' }
      }
      return {
        options: {
          encoding: csvEncoding.trim(),
          delimiter: csvDelimiter,
          quote_char: csvQuoteChar,
          skip_rows: parsedSkip,
        },
      }
    }

    if (isExcel) {
      const parsedHeaderRow = Number(excelHeaderRow)
      if (!Number.isInteger(parsedHeaderRow) || parsedHeaderRow < 1) {
        return { error: 'Dòng tiêu đề Excel (header_row) phải lớn hơn hoặc bằng 1.' }
      }
      const options: Record<string, unknown> = {
        header_row: parsedHeaderRow,
        skip_rows: parsedSkip,
      }
      return { options: { ...options, ...sheet } }
    }

    return {}
  }

  const datasets = datasetsQuery.data ?? []
  const selectedDataset = datasets.find(
    (dataset) => String(dataset.dataset_id) === selectedDatasetId
  )
  const allowedWorkflows = selectedDataset?.upload_import_types
  const registry = workflowsQuery.data ?? []
  const workflows = selectedDataset
    ? registry.filter((item) => datasetAllowsWorkflow(selectedDataset, item))
    : []
  const proposedWorkflows = new Set(discovery?.sheets.flatMap((sheet) => sheet.candidates))
  const suggestions =
    selectedFile && !selectedDatasetId && !isMixedWorkbook
      ? datasets.filter((dataset) =>
          registry.some(
            (item) =>
              proposedWorkflows.has(item.import_type) && datasetAllowsWorkflow(dataset, item)
          )
        )
      : []
  const explicitSuggestions = suggestions.filter((dataset) => dataset.upload_import_types != null)
  const suggestedIds = new Set(
    (explicitSuggestions.length ? explicitSuggestions : suggestions).map(
      (dataset) => dataset.dataset_id
    )
  )
  const uploadUnavailable =
    Boolean(selectedDataset) &&
    (allowedWorkflows?.length === 0 || (workflowsQuery.isSuccess && workflows.length === 0))
  const isSingleWorkflow = workflows.length === 1
  const workflow = isSingleWorkflow
    ? workflows[0]
    : workflows.find((item) => item.import_type === selectedWorkflow)
  const admissionsUpdate =
    workflow?.import_type === 'admissions_results'
      ? 'results'
      : workflow?.import_type === 'admissions_enrollment'
        ? 'enrollment'
        : null
  const { options: parserOptions, error: parserError } = buildParserOptions()
  const importOptions: StaffImportOptions | undefined = workflow && {
    import_type: workflow.import_type,
    version: workflow.version,
    field_mapping: Object.fromEntries(
      Object.entries(columnChoices)
        .filter(([, value]) => value && value !== ignoreSourceColumn)
        .map(([column, field]) => [field, column])
    ),
    ignored_columns: Object.keys(columnChoices).filter(
      (column) => columnChoices[column] === ignoreSourceColumn
    ),
    date_format: dateFormat,
    unmapped_policy: 'bronze',
  }
  const verifiedLayout =
    checkedUpload?.file === selectedFile && checkedUpload?.datasetId === selectedDataset?.dataset_id
      ? checkedUpload.layout
      : undefined
  const fileLayout = discovery
    ? {
        sheet_name: verifiedLayout?.sheet_name ?? null,
        sheet_names: discovery.sheets.map((item) => item.name),
        sheet_groups:
          verifiedLayout?.sheet_groups ??
          discovery.groups.filter((group) =>
            group.every((name) =>
              discovery.sheets.some(
                (sheet) => sheet.name === name && sheet.candidates[0] === workflow?.import_type
              )
            )
          ),
      }
    : verifiedLayout
  const currentCheck =
    !parserError &&
    checkedUpload?.file === selectedFile &&
    checkedUpload?.datasetId === selectedDataset?.dataset_id &&
    checkedUpload?.parserKey === JSON.stringify(parserOptions ?? {})
      ? checkedUpload
      : undefined
  const isValueIssue = (item: StaffImportIssue) =>
    [
      'IMPORT_VALUE_INVALID',
      'IMPORT_VALUE_REQUIRED',
      'IMPORT_CONTEXT_MISMATCH',
      'IMPORT_FIXED_VALUE_CONFLICT',
      'IMPORT_FACULTY_SYSTEM_CODE',
    ].includes(item.code)
  const referenceIssues = uploadValidationIssues.length
    ? uploadValidationIssues.filter((item) => !isValueIssue(item))
    : (currentCheck?.layout.reference_issues ?? [])
  const valueIssues = uploadValidationIssues.length
    ? uploadValidationIssues.filter(isValueIssue)
    : (currentCheck?.layout.value_issues ?? [])
  // Dòng trùng mã được hiển thị ở bảng riêng, tách khỏi bảng tra cứu danh mục.
  const duplicateKeyIssues = referenceIssues.filter((item) => item.code === DUPLICATE_KEY_ISSUE)
  const catalogReferenceIssues = referenceIssues.filter((item) => item.code !== DUPLICATE_KEY_ISSUE)
  // Bronze chỉ chặn lỗi định dạng và cấu trúc. Lỗi gắn với một dòng (giá trị, tham chiếu, trùng
  // mã) không chặn tải lên: Silver sẽ cách ly các dòng đó và trả lại người nạp để sửa.
  const isRowIssue = (item: StaffImportIssue) => Boolean(item.locator || item.row_number)
  const blockingIssues = [...referenceIssues, ...valueIssues].filter((item) => !isRowIssue(item))
  const rowIssueCount = new Set(
    [...referenceIssues, ...valueIssues]
      .filter(isRowIssue)
      .map((item) => item.locator ?? `${item.sheet ?? ''}:${item.row_number}`)
  ).size
  const mappingConfirmed =
    currentCheck?.analysis?.status === 'MAPPED' &&
    currentCheck.optionsKey === JSON.stringify(importOptions)
  const canSubmit = Boolean(mappingConfirmed && blockingIssues.length === 0)
  const qualityAvailability = useQuery({
    queryKey: ['quality-review-availability', selectedDatasetId, workflow?.import_type],
    queryFn: () =>
      API_GetQualityReviewAvailability(Number(selectedDatasetId), workflow?.import_type ?? ''),
    enabled:
      context.can_upload &&
      Boolean(selectedDatasetId) &&
      Boolean(workflow?.import_type) &&
      mappingConfirmed,
    retry: false,
  })
  if (!context.can_upload) {
    return context.departments.length === 0 ? (
      <EmptyState
        title="Chưa có phân công phòng ban"
        description="Cần phân công phòng ban đang hiệu lực để nạp dữ liệu Bronze."
      />
    ) : (
      <StaffAccessDeniedState />
    )
  }
  const collapsePickers =
    simpleDiscovery === 'recognized' &&
    Boolean(selectedDataset) &&
    Boolean(workflow) &&
    !showPickers
  // Tệp khớp công việc của bộ khác: tìm bộ dữ liệu nhận công việc đó để gợi ý "Nạp vào bộ …".
  const mismatchTarget = (() => {
    if (simpleDiscovery !== 'mismatch') return null
    for (const sheet of discovery?.sheets ?? []) {
      for (const id of sheet.matching_workflows ?? []) {
        const contract = workflowsQuery.data?.find(
          (item) => item.enabled && item.import_type === id
        )
        if (!contract) continue
        const targets = datasets.filter((dataset) => datasetAllowsWorkflow(dataset, contract))
        const explicit = targets.filter((dataset) => dataset.upload_import_types?.includes(id))
        const dataset = (explicit.length ? explicit : targets)[0]
        if (dataset) return { label: contract.label, workflow: id, dataset }
      }
    }
    return null
  })()

  const canReviewQuality =
    qualityAvailability.data?.eligible === true &&
    mappingConfirmed &&
    referenceIssues.length === 0 &&
    valueIssues.every(
      (item) =>
        ['IMPORT_VALUE_INVALID', 'IMPORT_VALUE_OUT_OF_RANGE', 'IMPORT_VALUE_REQUIRED'].includes(
          item.code
        ) && qualityAvailability.data?.isolatable_fields?.includes(item.field ?? '')
    )
  const pending =
    uploadMutation.isPending ||
    checkMutation.isPending ||
    profileMutation.isPending ||
    workbookRunning

  function confirmImportProfileForLayout() {
    if (!selectedDataset || !currentCheck || !importOptions || !canSubmit) {
      throw new Error('Hãy xác nhận ánh xạ của tệp trước khi lưu.')
    }
    return API_ConfirmImportProfile(
      selectedDataset.dataset_id,
      isExcel ? 'EXCEL' : 'CSV',
      currentCheck.layout.columns,
      importOptions,
      currentCheck.analysis?.mapping_revision ?? 0
    )
  }

  function clearMapping() {
    setColumnChoices({})
    setUploadValidationIssues([])
    setValidationError(null)
    checkMutation.reset()
    uploadMutation.reset()
  }

  function handleUploadSubmit(event: FormEvent) {
    event.preventDefault()
    if (isMixedWorkbook || discovery?.legacy_relational) return
    submitFile()
  }

  function submitFile(mode: 'business' | 'bronze_only' | 'quality_review' = 'business') {
    if (pending || uploadUnavailable || foreignOnly || discovery?.kind === 'none') return

    setValidationError(null)
    uploadMutation.reset()

    if (!selectedDataset) {
      setValidationError('Vui lòng chọn bộ dữ liệu tiếp nhận trước khi tải lên.')
      return
    }
    if (!workflow || !importOptions) {
      setValidationError('Vui lòng chọn công việc cần thực hiện.')
      return
    }

    const fileErr = validateFile(selectedFile)
    if (fileErr) {
      setValidationError(fileErr)
      return
    }
    const file = selectedFile!

    if (parserError) {
      setValidationError(parserError)
      return
    }
    if (
      isExcel &&
      (fileLayout?.sheet_names.length ?? 0) > 1 &&
      !excelSheetName &&
      !excelSheetGroup.length
    ) {
      setValidationError('Vui lòng chọn sheet cần nạp.')
      return
    }
    if (mode === 'quality_review' && !canReviewQuality) return
    if (!canSubmit && mode === 'business') {
      checkMutation.mutate({
        file,
        domain: workflow.domain,
        datasetId: selectedDataset.dataset_id,
        options: importOptions,
        parserOptions,
      })
      return
    }

    setUploadProgress(0)
    uploadMutation.mutate({
      mode: 'existing',
      file,
      datasetId: selectedDataset.dataset_id,
      parserOptions,
      importOptions: {
        ...importOptions,
        ...(mode !== 'business' ? { processing_mode: mode } : {}),
        ...(currentCheck?.analysis && Object.hasOwn(currentCheck.analysis, 'mapping_revision')
          ? { mapping_revision: currentCheck.analysis.mapping_revision ?? 0 }
          : {}),
      },
      onUploadProgress: (percent) => setUploadProgress(percent),
    })
  }

  const chooseFile = (file: File | null) => {
    setShowPickers(false)
    setSelectedFile(file)
    setManualSheet('')
    setFileSelection((value) => value + 1)
    setCheckedUpload(null)
    setExcelSheetName('')
    setExcelSheetGroup([])
    clearMapping()
    setValidationError(file ? validateFile(file) : null)
    setUploadProgress(null)
  }
  const extensions = context.accepted_extensions.map((ext) => ext.replace(/^\./, '').toUpperCase())

  return (
    <div className="space-y-4">
      <form
        aria-label="Tải tệp dữ liệu"
        className="grid grid-cols-1 gap-3"
        onSubmit={handleUploadSubmit}
        noValidate
      >
        <div className="min-w-0 space-y-1.5">
          <p id="upload-file-label" className="text-xs font-semibold text-slate-700">
            Tệp dữ liệu *
          </p>
          {/* Vùng kéo thả: bấm hoặc thả tệp vào. Khi đã có tệp, thu gọn thành một dòng tên tệp. */}
          <div
            role="group"
            aria-label="Vùng thả tệp"
            data-testid="upload-dropzone"
            onDragOver={(event) => {
              if (pending) return
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              if (pending) return
              const file = event.dataTransfer.files?.[0]
              if (file) chooseFile(file)
            }}
            className={`rounded-xl border-2 border-dashed transition-colors ${
              dragging
                ? 'border-[#BE123C] bg-rose-50'
                : selectedFile
                  ? 'border-slate-200 bg-white'
                  : 'border-slate-300 bg-white hover:border-[#BE123C]/50'
            } ${selectedFile ? 'px-3 py-2' : 'px-4 py-6 text-center'}`}
          >
            {!selectedFile ? (
              <div className="flex flex-col items-center gap-2">
                <FileUp className="size-7 text-slate-400" aria-hidden="true" />
                <p className="text-sm text-slate-700">
                  Kéo tệp vào đây hoặc{' '}
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() => fileInputRef.current?.click()}
                    aria-describedby="upload-file-label"
                    className="ml-1 h-8 hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                  >
                    Chọn tệp
                  </Button>
                </p>
                <p className="text-xs text-slate-500">
                  {extensions.join(', ')} · tối đa{' '}
                  {Math.round(context.max_file_bytes / 1024 / 1024)} MB
                </p>
              </div>
            ) : (
              <div className="flex min-h-9 items-center gap-2">
                <FileUp className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
                <span
                  aria-live="polite"
                  title={selectedFile.name}
                  className="min-w-0 flex-1 text-sm font-medium text-slate-800 [overflow-wrap:anywhere]"
                >
                  {selectedFile.name}
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    {formatBytes(selectedFile.size)}
                  </span>
                </span>
                {!pending && (
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 shrink-0 text-xs"
                  >
                    Đổi tệp
                  </Button>
                )}
                {!pending && (
                  <Button
                    variant="ghost"
                    aria-label="Bỏ chọn tệp"
                    title="Bỏ chọn tệp"
                    onClick={() => {
                      setSelectedFile(null)
                      setManualSheet('')
                      setCheckedUpload(null)
                      setExcelSheetName('')
                      setExcelSheetGroup([])
                      clearMapping()
                      if (fileInputRef.current) {
                        fileInputRef.current.value = ''
                      }
                    }}
                    className="size-9 shrink-0 p-0 hover:text-rose-600"
                    icon={<X className="size-4" aria-hidden="true" />}
                  />
                )}
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            aria-labelledby="upload-file-label"
            accept={context.accepted_extensions.join(',')}
            disabled={pending}
            onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
          />
        </div>

        {!isMixedWorkbook && !discovery?.legacy_relational && !collapsePickers && (
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="upload-dataset" className="block text-xs font-semibold text-slate-700">
              Bộ dữ liệu tiếp nhận *
            </label>
            <select
              id="upload-dataset"
              className={inputClass}
              disabled={datasets.length === 0 || pending}
              required
              value={selectedDataset ? selectedDatasetId : ''}
              onChange={(event) => {
                // Người dùng tự chọn: giữ hai ô mở, không thu gọn dưới tay họ.
                setShowPickers(true)
                setSelectedDatasetId(event.target.value)
                setSelectedWorkflow('')
                setExcelSheetName(manualSheet)
                setExcelSheetGroup([])
                setCheckedUpload(null)
                setDateFormat('%Y-%m-%d')
                clearMapping()
              }}
            >
              <option value="">
                {datasetsQuery.isPending
                  ? 'Đang tải bộ dữ liệu…'
                  : datasetsQuery.isError && datasets.length === 0
                    ? 'Không tải được bộ dữ liệu'
                    : datasets.length === 0
                      ? 'Chưa có bộ dữ liệu tiếp nhận'
                      : 'Chọn bộ dữ liệu hoặc để hệ thống đề xuất'}
              </option>
              {[...datasets]
                .sort(
                  (a, b) =>
                    Number(suggestedIds.has(b.dataset_id)) - Number(suggestedIds.has(a.dataset_id))
                )
                .map((dataset) => (
                  <option key={dataset.dataset_id} value={dataset.dataset_id}>
                    {hasMultipleDomains
                      ? `${dataset.dataset_name} · ${domainLabel(dataset.domain, context.domains)}`
                      : dataset.dataset_name}
                    {suggestedIds.has(dataset.dataset_id) ? ' · Đề xuất' : ''}
                  </option>
                ))}
            </select>
          </div>
        )}

        {!isMixedWorkbook && !discovery?.legacy_relational && selectedDataset && (
          <div className="min-w-0 space-y-1.5">
            {workflows.length > 1 && !collapsePickers && (
              <>
                <label
                  htmlFor="upload-workflow"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Công việc cần thực hiện *
                </label>
                <select
                  id="upload-workflow"
                  className={inputClass}
                  disabled={workflows.length === 0 || pending}
                  value={workflow?.import_type ?? ''}
                  onChange={(event) => {
                    setShowPickers(true)
                    setSelectedWorkflow(event.target.value)
                    setExcelSheetGroup([])
                    setCheckedUpload(null)
                    setDateFormat('%Y-%m-%d')
                    setCheckedUpload(null)
                    clearMapping()
                  }}
                >
                  <option value="" disabled>
                    {workflowsQuery.isPending
                      ? 'Đang tải danh sách công việc…'
                      : uploadUnavailable
                        ? 'Chưa có quy trình nạp tệp'
                        : 'Chọn công việc'}
                  </option>
                  {workflows.map((item) => (
                    <option key={item.import_type} value={item.import_type}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </>
            )}
            {workflowsQuery.isPending && <p role="status">Đang tải danh sách công việc…</p>}
            {workflowsQuery.isError && (
              <ErrorState
                message={getApiErrorMessage(
                  workflowsQuery.error,
                  'Không tải được danh sách công việc.'
                )}
                retrying={workflowsQuery.isFetching}
                onRetry={() => void workflowsQuery.refetch()}
              />
            )}
            {uploadUnavailable && (
              <p
                role="status"
                className="rounded-md border border-slate-200 p-3 text-sm text-slate-700"
              >
                {selectedDataset.dataset_name} hiện chưa hỗ trợ nạp tệp trực tiếp.
              </p>
            )}
            {admissionsUpdate && (
              <AdmissionsUpdateDownload
                key={`${selectedDataset.dataset_id}-${admissionsUpdate}`}
                datasetId={selectedDataset.dataset_id}
                workflow={admissionsUpdate}
              />
            )}
          </div>
        )}

        {discoveryQuery.isFetching && <p role="status">Đang nhận diện tệp…</p>}
        {selectedFile && discoveryQuery.isError && (
          <p role="alert">
            {getApiErrorMessage(
              discoveryQuery.error,
              'Chưa nhận diện được tệp. Bạn có thể chọn bộ dữ liệu và kiểm tra lại.'
            )}
          </p>
        )}
        {discovery && simpleDiscovery === 'recognized' && recognizedSheet && (
          <p
            role="status"
            data-testid="discovery-line"
            className="flex items-start gap-2 text-sm text-slate-700"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              Hệ thống nhận ra: <strong className="text-slate-900">{recognizedLabel}</strong>
              {selectedDataset && (
                <>
                  {' '}
                  · nạp vào bộ{' '}
                  <strong className="text-slate-900">{selectedDataset.dataset_name}</strong>
                </>
              )}
              {!discoveryIsCsv && (
                <span className="text-slate-500"> · sheet {recognizedSheet.name}</span>
              )}
            </span>
            {collapsePickers && !pending && (
              <button
                type="button"
                className="shrink-0 text-xs font-semibold text-[#BE123C] hover:underline"
                onClick={() => setShowPickers(true)}
              >
                Đổi
              </button>
            )}
          </p>
        )}
        {discovery && simpleDiscovery === 'mismatch' && (
          <div
            role="alert"
            data-testid="discovery-line"
            className="flex flex-wrap items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-[#9F1239]"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              {mismatchTarget ? (
                <>
                  Tệp này là <strong>{mismatchTarget.label}</strong>, thuộc bộ{' '}
                  <strong>{mismatchTarget.dataset.dataset_name}</strong>, không phải bộ{' '}
                  <strong>{selectedDataset?.dataset_name ?? 'đã chọn'}</strong>.
                </>
              ) : (
                <>
                  Tệp này không khớp bộ dữ liệu{' '}
                  <strong>{selectedDataset?.dataset_name ?? 'đã chọn'}</strong>.
                </>
              )}
            </span>
            <Button
              variant="outline"
              className="h-8 text-xs"
              onClick={() => {
                if (mismatchTarget) {
                  setSelectedDatasetId(String(mismatchTarget.dataset.dataset_id))
                  setSelectedWorkflow(mismatchTarget.workflow)
                } else {
                  setSelectedDatasetId('')
                  setSelectedWorkflow('')
                }
                lastDefaultDiscovery.current = null
              }}
            >
              {mismatchTarget
                ? `Nạp vào bộ ${mismatchTarget.dataset.dataset_name}`
                : 'Để hệ thống tự chọn bộ dữ liệu'}
            </Button>
          </div>
        )}
        {discovery && !simpleDiscovery && (
          <section aria-label="Nhận diện tệp" className="space-y-2 rounded-md border p-3 text-sm">
            <p className="font-semibold">
              {discoveryIsCsv
                ? 'Nhận diện tệp CSV'
                : discovery.kind === 'single'
                  ? 'Workbook một sheet'
                  : discovery.kind === 'same'
                    ? 'Nhiều sheet cùng công việc'
                    : discovery.kind === 'mixed'
                      ? 'Nhiều sheet khác công việc'
                      : discovery.kind === 'none'
                        ? 'Workbook không có sheet nghiệp vụ'
                        : 'Workbook cần xác nhận công việc'}
            </p>
            {discovery.summary && !discoveryIsCsv && (
              <p className="text-slate-600">
                {discovery.summary.recognized} sheet nghiệp vụ · {discovery.summary.skipped} bỏ qua
                · {discovery.summary.requires_confirmation} cần xác nhận
              </p>
            )}
            {manualSheet && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setManualSheet('')
                  setExcelSheetName('')
                  clearMapping()
                }}
              >
                Quay lại kế hoạch workbook
              </Button>
            )}
            <ul className="space-y-1">
              {discovery.sheets.map((item) => (
                <li key={item.name}>
                  {item.name} · {workbookSheetStatus(item)}
                  {(item.candidates.length > 0 || item.unsupported_workflows.length > 0) && (
                    <>
                      {' '}
                      ·{' '}
                      {[...item.candidates, ...item.unsupported_workflows]
                        .map(
                          (id) =>
                            workflowsQuery.data?.find((entry) => entry.import_type === id)?.label ??
                            id
                        )
                        .join(', ')}
                    </>
                  )}
                  {sheetAdvice(item, context.domains) && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      {sheetAdvice(item, context.domains)}
                    </p>
                  )}
                  {item.reason === 'needs_mapping' && selectedDataset && (
                    <>
                      {item.candidates.map((id) => {
                        const contract = workflows.find((entry) => entry.import_type === id)
                        if (!contract) return null
                        return (
                          <div key={id} className="mt-2 space-y-1">
                            <ul className="list-disc pl-5">
                              {item.mapping_issues?.[id]?.map((issue, index) => (
                                <li key={index}>
                                  {(() => {
                                    const name =
                                      contract.fields.find((field) => field.name === issue.field)
                                        ?.aliases[0] ?? issue.field
                                    return issue.columns?.length
                                      ? `Các cột ${issue.columns.join(', ')} đều có thể là “${name}”. Bấm xác nhận để chọn cột đúng.`
                                      : `Thiếu cột “${name}”. Thêm cột này vào tệp rồi chọn lại tệp.`
                                  })()}
                                </li>
                              ))}
                            </ul>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={pending}
                              onClick={() => {
                                setManualSheet(item.name)
                                setSelectedWorkflow(id)
                                setExcelSheetName(item.name)
                                setExcelSheetGroup([])
                                setCheckedUpload(null)
                                clearMapping()
                              }}
                            >
                              Xác nhận ánh xạ cho {item.name}
                            </Button>
                          </div>
                        )
                      })}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {isExcel &&
          !isMixedWorkbook &&
          !discovery?.legacy_relational &&
          (fileLayout?.sheet_names.length ?? 0) > 1 &&
          (() => {
            const verifiedGroupNames = new Set(fileLayout?.sheet_groups?.flat() ?? [])
            const eligible = discovery
              ? discovery.sheets.filter(
                  (sheet) =>
                    sheet.status === 'manual' ||
                    (['recognized', 'confirm'].includes(sheet.status) &&
                      (!workflow || sheet.candidates.includes(workflow.import_type)))
                )
              : (fileLayout?.sheet_names ?? []).map((name) => ({
                  name,
                  status: verifiedGroupNames.has(name) ? 'recognized' : 'manual',
                }))
            const allSheets = eligible.map(({ name }) => name)
            const selectedSheets = excelSheetGroup.length
              ? excelSheetGroup
              : excelSheetName
                ? [excelSheetName]
                : []
            const recognized = eligible
              .filter(({ status }) => status === 'recognized')
              .map(({ name }) => name)
            const groups = (fileLayout?.sheet_groups ?? [])
              .map((group) => group.filter((name) => recognized.includes(name)))
              .filter((group) => group.length > 1)
            const compatible = groups.find((group) => group.includes(selectedSheets[0] ?? ''))
            const selectedBusiness = recognized.find((name) => selectedSheets.includes(name))
            const allCompatible =
              compatible ??
              (selectedBusiness ? [selectedBusiness] : groups[0]) ??
              recognized.slice(0, 1)
            const allSelected =
              allCompatible.length > 0 && allCompatible.every((s) => selectedSheets.includes(s))

            const applySelection = (next: string[]) => {
              if (next.length > 1) {
                setExcelSheetGroup(next)
                setExcelSheetName('')
              } else if (next.length === 1) {
                setExcelSheetGroup([])
                setExcelSheetName(next[0] ?? '')
              } else {
                setExcelSheetGroup([])
                setExcelSheetName('')
              }
              clearMapping()
            }

            if (!allSheets.length) return null
            return (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    Sheet cần nạp * ({selectedSheets.length}/{allSheets.length} sheet)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-primary">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      disabled={pending || !allCompatible.length}
                      onChange={(e) => applySelection(e.target.checked ? allCompatible : [])}
                      className="size-3.5 rounded border-slate-300"
                    />
                    Chọn tất cả
                  </label>
                </div>
                <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-auto sm:grid-cols-2">
                  {allSheets.map((sheet) => {
                    const checked = selectedSheets.includes(sheet)
                    return (
                      <label
                        key={sheet}
                        className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-1.5 ${
                          checked
                            ? 'border-primary/30 bg-white text-slate-900'
                            : 'border-slate-200 bg-white/60 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={pending}
                          onChange={(e) => {
                            const canGroup = groups.some(
                              (group) =>
                                group.includes(sheet) &&
                                selectedSheets.every((name) => group.includes(name))
                            )
                            const next = e.target.checked
                              ? canGroup
                                ? [...selectedSheets, sheet]
                                : [sheet]
                              : selectedSheets.filter((s) => s !== sheet)
                            applySelection(next)
                          }}
                          className="size-3.5 shrink-0 rounded border-slate-300"
                        />
                        <span className="truncate font-medium" title={sheet}>
                          {sheet}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )
          })()}

        {workflow && currentCheck?.analysis && (
          <ImportLayoutReview
            workflow={workflow}
            columns={currentCheck.layout.columns}
            analysis={currentCheck.analysis}
            choices={columnChoices}
            disabled={pending}
            onChoose={(column, field) => {
              setUploadValidationIssues([])
              setColumnChoices((previous) => ({ ...previous, [column]: field }))
            }}
          />
        )}

        {currentCheck && duplicateKeyIssues.length > 0 && (
          <ImportDuplicateKeyReview issues={duplicateKeyIssues} />
        )}

        {workflow && selectedDataset && currentCheck && catalogReferenceIssues.length > 0 && (
          <ImportReferenceReview
            workflow={workflow}
            datasetId={selectedDataset.dataset_id}
            datasetName={selectedDataset.dataset_name}
            sourceType={isExcel ? 'EXCEL' : 'CSV'}
            issues={catalogReferenceIssues}
          />
        )}

        {currentCheck &&
        !uploadValidationIssues.length &&
        workflow &&
        selectedDataset &&
        !!currentCheck.layout.value_issue_groups?.length
          ? null
          : currentCheck &&
            valueIssues.length > 0 && (
              <section
                aria-label="Lỗi giá trị"
                className="space-y-2 rounded-md border border-rose-200 p-3 text-sm"
              >
                <p role="alert" className="font-semibold">
                  Cần kiểm tra các giá trị sau
                </p>
                <ul className="max-h-48 list-disc space-y-1 overflow-auto pl-4">
                  {valueIssues.map((item, index) => (
                    <li key={index}>
                      <span>
                        {item.sheet ? `Sheet ${item.sheet} · ` : ''}Dòng {item.row_number ?? '—'}
                      </span>
                      <p>
                        <strong>{item.column || item.field_label || 'Dữ liệu trong tệp'}</strong>
                        {item.value !== undefined && <> “{item.value}”</>}
                        {' · '}
                        {formatIssueMessage(item.code, item.message)}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

        {currentCheck &&
          !uploadValidationIssues.length &&
          (currentCheck.layout.value_issue_groups?.length ?? 0) > 0 && (
            <CorrectionWorkspaceTable
              filename={selectedFile?.name ?? 'Tệp dữ liệu'}
              datasetName={selectedDataset?.dataset_name}
              rows={(currentCheck.layout.value_issue_groups ?? []).flatMap<CorrectionRow>(
                (grp, gIdx) => {
                  const enumVi: Record<string, string> = {
                    Draft: 'Bản nháp',
                    DRAFT: 'Bản nháp',
                    Active: 'Đang hoạt động',
                    ACTIVE: 'Đang hoạt động',
                    Retired: 'Ngừng hoạt động',
                    RETIRED: 'Ngừng hoạt động',
                    Inactive: 'Ngừng hoạt động',
                    INACTIVE: 'Ngừng hoạt động',
                  }
                  const viLabel = (c: { value: string; label: string }) =>
                    enumVi[c.value] ?? enumVi[c.label] ?? c.label
                  const rawNorm = (grp.value ?? '').trim().toLowerCase()
                  const matched = grp.choices?.find(
                    (c) => viLabel(c).trim().toLowerCase() === rawNorm
                  )
                  const bestChoice = matched ?? grp.choices?.[0]
                  return grp.locations.map((loc, lIdx) => ({
                    id: `vg-${gIdx}-${lIdx}`,
                    rowNumber: loc.row_number,
                    sheet: loc.sheet,
                    columnLabel: grp.label || grp.field,
                    currentValue: grp.value ?? null,
                    issueReason: formatIssueMessage(grp.code),
                    suggestedValue: bestChoice ? viLabel(bestChoice) : null,
                    suggestionReason: grp.choices?.length
                      ? `Giá trị hợp lệ: ${grp.choices.map(viLabel).join(', ')}`
                      : 'Đối chiếu danh mục nghiệp vụ hoặc gửi đề xuất cho Data Admin.',
                    level: grp.choices?.length ? 'REQUIRE_CONFIRMATION' : 'MANUAL_CORRECTION',
                    statusLabel: 'Cần xác nhận',
                    statusTone: 'amber',
                  }))
                }
              )}
            />
          )}

        <QualityEvidence evidence={currentCheck?.layout.quality_evidence} preview />

        {canReviewQuality && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => submitFile('quality_review')}
          >
            Gửi kiểm tra chất lượng
          </Button>
        )}

        {currentCheck?.analysis && !canSubmit && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => submitFile('bronze_only')}
          >
            Chỉ lưu Bronze
          </Button>
        )}

        {canSubmit && Object.values(columnChoices).some(Boolean) && (
          <Button type="button" disabled={pending} onClick={() => profileMutation.mutate()}>
            Lưu ánh xạ cho các lần nạp sau
          </Button>
        )}

        {mappingConfirmed &&
          selectedDataset &&
          workflow &&
          Object.entries(columnChoices)
            .filter(([column, field]) => currentCheck?.analysis?.field_mapping[field] === column)
            .map(([column, field]) => (
              <Button
                key={column}
                type="button"
                variant="outline"
                disabled={pending || headerAliasMutation.isPending}
                onClick={() =>
                  headerAliasMutation.mutate({
                    path: importMappingPath(
                      selectedDataset.dataset_id,
                      isExcel ? 'EXCEL' : 'CSV',
                      workflow.import_type
                    ),
                    column,
                    field,
                  })
                }
              >
                Đề xuất bí danh “{column}”
              </Button>
            ))}

        {datasetsQuery.isError && (
          <ErrorState
            message={getApiErrorMessage(
              datasetsQuery.error,
              'Không tải được danh sách bộ dữ liệu.'
            )}
            retrying={datasetsQuery.isFetching}
            onRetry={() => void datasetsQuery.refetch()}
          />
        )}

        {/* "Nâng cao" chỉ cần cho CSV (bảng mã, dấu phân cách); Excel đọc được trực tiếp. */}
        {selectedFile && discoveryIsCsv && (
          <details className="rounded-md border bg-slate-50 px-3" inert={pending}>
            <summary className="py-2.5 text-sm font-medium">
              Nâng cao{customizeParser ? ' · Đang dùng cấu hình tùy chỉnh' : ''}
            </summary>
            <div className="space-y-3 pb-3" onChange={clearMapping}>
              {workflow?.fields.some(({ kind }) => kind === 'date') && (
                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Định dạng ngày trong tệp
                  <select
                    className={inputClass}
                    value={dateFormat}
                    onChange={(event) => {
                      event.stopPropagation()
                      setDateFormat(event.target.value as StaffImportDateFormat)
                    }}
                  >
                    <option value="%Y-%m-%d">YYYY-MM-DD</option>
                    <option value="%d/%m/%Y">DD/MM/YYYY</option>
                    <option value="%m/%d/%Y">MM/DD/YYYY</option>
                  </select>
                </label>
              )}
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={customizeParser}
                  onChange={(e) => setCustomizeParser(e.target.checked)}
                  className="size-4 accent-primary"
                />
                Tùy chỉnh cấu hình đọc tệp (Parser options)
              </label>

              {customizeParser && isCsv && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="csv-encoding"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Bảng mã (Encoding)
                    </label>
                    <select
                      id="csv-encoding"
                      value={csvEncoding}
                      onChange={(e) => setCsvEncoding(e.target.value)}
                      className={inputClass}
                    >
                      {CSV_ENCODING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="csv-delimiter"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Dấu phân cách (Delimiter)
                    </label>
                    <select
                      id="csv-delimiter"
                      value={csvDelimiter}
                      onChange={(e) => setCsvDelimiter(e.target.value)}
                      className={inputClass}
                    >
                      {CSV_DELIMITER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="csv-quote-char"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Ký tự trích dẫn (Quote char)
                    </label>
                    <select
                      id="csv-quote-char"
                      value={csvQuoteChar}
                      onChange={(e) => setCsvQuoteChar(e.target.value)}
                      className={inputClass}
                    >
                      {CSV_QUOTE_CHAR_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="csv-skip-rows"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Số dòng bỏ qua (Skip rows)
                    </label>
                    <input
                      id="csv-skip-rows"
                      type="number"
                      min={0}
                      value={skipRows}
                      onChange={(e) => setSkipRows(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {customizeParser && isExcel && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="excel-header-row"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Dòng tiêu đề (Header row)
                    </label>
                    <input
                      id="excel-header-row"
                      type="number"
                      min={1}
                      value={excelHeaderRow}
                      onChange={(e) => setExcelHeaderRow(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="excel-skip-rows"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Số dòng bỏ qua (Skip rows)
                    </label>
                    <input
                      id="excel-skip-rows"
                      type="number"
                      min={0}
                      value={skipRows}
                      onChange={(e) => setSkipRows(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}
            </div>
          </details>
        )}

        {(validationError || checkMutation.isError || uploadMutation.isError) && (
          <div
            role="alert"
            className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
          >
            {validationError ??
              getApiErrorMessage(
                checkMutation.error ?? uploadMutation.error,
                checkMutation.isError &&
                  checkMutation.error instanceof Error &&
                  !('isAxiosError' in checkMutation.error)
                  ? checkMutation.error.message
                  : checkMutation.isError
                    ? 'Không kiểm tra được tiêu đề tệp.'
                    : 'Không thể tải tệp lên.'
              )}
          </div>
        )}

        {uploadMutation.isPending && (
          <div className="space-y-1.5" role="status" aria-label="Đang tải tệp lên">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Đang tải tệp lên máy chủ…</span>
              <span className="font-mono">{uploadProgress ?? 0}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${uploadProgress ?? 0}%` }}
              />
            </div>
          </div>
        )}

        {canSubmit && !pending && rowIssueCount === 0 && (
          <p role="status" className="text-xs text-emerald-800">
            Đã kiểm tra tiêu đề
            {fileLayout?.sheet_name ? ` của sheet ${fileLayout.sheet_name}` : ''}. Có thể tải lên.
          </p>
        )}

        {canSubmit && !pending && rowIssueCount > 0 && (
          <p role="status" className="text-xs text-amber-800">
            Tệp đúng định dạng nên vẫn được lưu vào Bronze. {rowIssueCount} dòng có lỗi nghiệp vụ sẽ
            bị giữ lại ở bước kiểm tra Silver, và hệ thống gửi yêu cầu sửa lỗi về cho bạn. Có thể
            sửa ngay ở trên trước khi tải lên.
          </p>
        )}

        {!isMixedWorkbook && !discovery?.legacy_relational && (
          <Button
            disabled={
              !selectedFile || uploadUnavailable || foreignOnly || discovery?.kind === 'none'
            }
            loading={pending}
            type="submit"
            variant={canSubmit || uploadMutation.isPending ? 'positive' : 'primary'}
            className="h-10 justify-self-end"
            icon={<Upload className="size-3.5" aria-hidden="true" />}
          >
            {uploadMutation.isPending
              ? 'Đang tải lên…'
              : checkMutation.isPending
                ? 'Đang kiểm tra tệp…'
                : canSubmit
                  ? 'Tải lên'
                  : referenceIssues.length
                    ? 'Kiểm tra lại tham chiếu'
                    : valueIssues.length
                      ? 'Kiểm tra lại giá trị'
                      : 'Kiểm tra tệp'}
          </Button>
        )}
      </form>
      {selectedFile &&
        discovery &&
        (discovery.legacy_relational ? (
          <StaffAcademicWorkbook
            key={fileSelection}
            originalFile={selectedFile}
            datasets={datasets.filter((item) => item.domain === 'academic')}
            onRunningChange={(value) => {
              setWorkbookRunning(value)
              onRunningChange(value)
            }}
          />
        ) : isMixedWorkbook ? (
          <StaffWorkbookPlan
            key={`${fileSelection}:${JSON.stringify(workbookParser)}`}
            file={selectedFile}
            discovery={discovery}
            datasets={datasets}
            workflows={workflowsQuery.data ?? []}
            parser={workbookParser}
            onManualSheet={(name) => {
              setManualSheet(name)
              setExcelSheetName(name)
              setExcelSheetGroup([])
              clearMapping()
            }}
            onRunningChange={(value) => {
              setWorkbookRunning(value)
              onRunningChange(value)
            }}
          />
        ) : null)}
      {submittedJob && (
        <JobTrackerCard
          jobId={submittedJob.ingestion_job_id}
          initialJob={submittedJob}
          dataAdmin={dataAdmin}
        />
      )}
    </div>
  )
}

function normalizeName(value: string) {
  return value.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ')
}

export function StaffUploadDialog() {
  const [open, setOpen] = useState(false)
  const workbookRunning = useRef(false)
  const pathname = usePathname()
  if (
    pathname === ASK_AI_PATHS.STAFF ||
    pathname === '/staff' ||
    pathname === '/staff/upload' ||
    pathname === '/staff/academic/teaching' ||
    // Trang Sinh viên có nút Nạp dữ liệu màu đỏ trên tiêu đề, chọn sẵn bộ Sinh viên.
    pathname === '/staff/academic/structure' ||
    pathname === '/staff/academic/grades' ||
    pathname === '/staff/academic/curriculum' ||
    // Hồ sơ cá nhân không phải nơi nạp dữ liệu; nút nổi còn che nút "Thu hồi".
    pathname === '/staff/profile' ||
    // Chi tiết tệp có nút "Nạp lại tệp này"; nút nổi che dòng cuối trang.
    pathname?.startsWith('/staff/files/')
  )
    return null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next || !workbookRunning.current) setOpen(next)
      }}
    >
      <div className="h-14">
        <DialogTrigger asChild>
          <Button
            variant="positive"
            className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-30 sm:right-6"
            icon={<Upload className="size-3.5" aria-hidden="true" />}
          >
            Nạp dữ liệu
          </Button>
        </DialogTrigger>
      </div>
      <DialogContent
        aria-describedby={undefined}
        className={`max-h-[90dvh] max-w-2xl overflow-y-auto ${uploadDialogTiming}`}
        overlayClassName={uploadDialogTiming}
      >
        <DialogTitle className="pr-8">Nạp dữ liệu</DialogTitle>
        <StaffContextGate showAssignmentBanner={false}>
          {(context) => (
            <UploadContent
              context={context}
              onRunningChange={(value) => {
                workbookRunning.current = value
              }}
            />
          )}
        </StaffContextGate>
      </DialogContent>
    </Dialog>
  )
}

export function StaffUploadPage({ dataAdmin = false }: { dataAdmin?: boolean } = {}) {
  // "Nạp lại" trong danh sách việc mở lại trang với ?dataset_id=…; key mới để form chọn sẵn bộ đó.
  const datasetParam = useSearchParams()?.get('dataset_id') ?? ''
  return (
    <div className="space-y-5">
      <PageHeader
        title="Nạp dữ liệu"
        description="Tải tệp Excel hoặc CSV lên. Hệ thống nhận ra loại dữ liệu, kiểm tra từng dòng rồi mới lưu."
        icon={<Upload />}
      />
      <StaffContextGate showAssignmentBanner={false}>
        {(context) => (
          <>
            {!dataAdmin && <UploadTodoList domain={context.default_domain ?? null} />}
            <section className="rounded-2xl border bg-card p-4 sm:p-5" aria-label="Tải tệp lên">
              <UploadContent
                key={datasetParam}
                context={context}
                onRunningChange={() => undefined}
                dataAdmin={dataAdmin}
              />
            </section>
            <RecentUploads dataAdmin={dataAdmin} />
          </>
        )}
      </StaffContextGate>
    </div>
  )
}
