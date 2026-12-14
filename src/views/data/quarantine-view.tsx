'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { FileWarning, ChevronLeft, ChevronRight, Eye } from 'lucide-react'

import { API_ListDatasets } from '@/api/admindata/datasets'
import { API_ListIssueDepartments } from '@/api/admindata/quality-issues'
import {
  API_GetQuarantineRecord,
  API_GetQuarantineSource,
  API_GetQuarantineSummary,
  API_ListQuarantineRecords,
} from '@/api/admindata/quarantine'
import { getApiErrorMessage } from '@/api/http'
import { FilterForm, filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import type { QualityIssueDetail } from '@/types/quality-issues'
import type { QuarantineRecord } from '@/types/quarantine'
import { formatIssueMessage } from '@/views/staff/staff-business-import'

import { CreateIssuePanel } from './create-quality-issue-panel'
import { domainLabel, formatCellValue } from './data-helpers'

const severityLabels: Record<string, string> = {
  CRITICAL: 'Nghiêm trọng',
  ERROR: 'Lỗi',
  WARNING: 'Cảnh báo',
  INFO: 'Thông tin',
}
const actionLabels: Record<string, string> = {
  BLOCK: 'Chặn công bố',
  QUARANTINE: 'Cách ly dòng dữ liệu',
  NORMALIZE: 'Chuẩn hóa giá trị',
  REVIEW: 'Cần kiểm tra',
}
function issueText(issue: Record<string, unknown>, key: string) {
  return typeof issue[key] === 'string' ? issue[key] : undefined
}

// Lỗi trùng mã (từ Silver hoặc bước đồng bộ) chỉ ra dòng còn lại của cặp trùng.
function relatedRows(issue: Record<string, unknown>) {
  const related = issue.related_locators ?? issue.related_locator
  const locators = (Array.isArray(related) ? related : [related]).filter(
    (item): item is string => typeof item === 'string' && item.length > 0
  )
  return locators
    .map((item) => item.replace(/^sheet:(.+):row:(\d+)$/, 'sheet $1, dòng $2'))
    .join('; ')
}

const PAGE_SIZE = 20

export function QuarantineView() {
  const [cleaningRunId, setCleaningRunId] = useState('')
  const [ingestionJobId, setIngestionJobId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [appliedFilters, setAppliedFilters] = useState<{
    cleaning_run_id?: string
    ingestion_job_id?: number
    dataset_id?: number
    owner_department_id?: number
    error_code?: string
  }>({})
  const [offset, setOffset] = useState(0)
  const [selectedRecords, setSelectedRecords] = useState<QuarantineRecord[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [createdIssue, setCreatedIssue] = useState<QualityIssueDetail | null>(null)
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [loadSourceForId, setLoadSourceForId] = useState<string | null>(null)

  const datasetsQuery = useQuery({
    queryKey: ['datasets', { limit: 100, offset: 0 }],
    queryFn: () => API_ListDatasets({ limit: 100, offset: 0 }),
  })
  const departmentsQuery = useQuery({
    queryKey: ['quality-issues', 'departments'],
    queryFn: API_ListIssueDepartments,
  })

  const summaryQuery = useQuery({
    queryKey: ['quarantine-records', 'summary', appliedFilters],
    queryFn: () => API_GetQuarantineSummary(appliedFilters),
  })

  const listQuery = useQuery({
    queryKey: ['quarantine-records', 'list', { ...appliedFilters, limit: PAGE_SIZE, offset }],
    queryFn: () =>
      API_ListQuarantineRecords({
        ...appliedFilters,
        limit: PAGE_SIZE,
        offset,
      }),
  })

  const detailQuery = useQuery({
    queryKey: ['quarantine-records', 'detail', selectedRecordId],
    queryFn: () => API_GetQuarantineRecord(selectedRecordId!),
    enabled: selectedRecordId !== null,
  })

  const sourceQuery = useQuery({
    queryKey: ['quarantine-records', 'source', loadSourceForId],
    queryFn: () => API_GetQuarantineSource(loadSourceForId!),
    enabled: loadSourceForId !== null,
    retry: false,
  })

  function applyFilters(event: FormEvent) {
    event.preventDefault()
    setOffset(0)
    setSelectedRecords([])
    setShowCreate(false)
    const parsedJob = Number(ingestionJobId)
    setAppliedFilters({
      cleaning_run_id: cleaningRunId.trim() || undefined,
      ingestion_job_id:
        ingestionJobId.trim() && Number.isInteger(parsedJob) && parsedJob > 0
          ? parsedJob
          : undefined,
      dataset_id: datasetId ? Number(datasetId) : undefined,
      owner_department_id: departmentId ? Number(departmentId) : undefined,
      error_code: errorCode.trim() || undefined,
    })
  }

  const records = listQuery.data ?? []
  const summary = summaryQuery.data
  // Một yêu cầu chỉ lấy hồ sơ cùng lượt làm sạch để phòng ban nhận đúng file cần sửa.
  function canSelect(record: QuarantineRecord) {
    const first = selectedRecords[0]
    if (
      selectedRecords.length >= 100 &&
      !selectedRecords.some((item) => item.record_id === record.record_id)
    )
      return false
    return (
      !first ||
      (record.cleaning_run_id === first.cleaning_run_id &&
        record.ingestion_job_id === first.ingestion_job_id &&
        record.dataset_id === first.dataset_id &&
        record.domain === first.domain &&
        record.entity === first.entity)
    )
  }
  function toggleRecord(record: QuarantineRecord) {
    if (!canSelect(record)) return
    setSelectedRecords((previous) =>
      previous.some((item) => item.record_id === record.record_id)
        ? previous.filter((item) => item.record_id !== record.record_id)
        : [...previous, record]
    )
    setCreatedIssue(null)
  }
  const pageAnchor = selectedRecords[0] ?? records[0]
  const selectablePage = records.filter(
    (record) =>
      pageAnchor &&
      record.cleaning_run_id === pageAnchor.cleaning_run_id &&
      record.ingestion_job_id === pageAnchor.ingestion_job_id &&
      record.dataset_id === pageAnchor.dataset_id &&
      record.domain === pageAnchor.domain &&
      record.entity === pageAnchor.entity
  )
  const pageSelected =
    selectablePage.length > 0 &&
    selectablePage.every((record) =>
      selectedRecords.some((selected) => selected.record_id === record.record_id)
    )
  const pageLimitReached =
    !pageSelected &&
    selectedRecords.length +
      selectablePage.filter(
        (record) => !selectedRecords.some((selected) => selected.record_id === record.record_id)
      ).length >
      100
  function togglePage() {
    if (pageLimitReached) return
    const pageIds = new Set(selectablePage.map((record) => record.record_id))
    setSelectedRecords((previous) =>
      pageSelected
        ? previous.filter((record) => !pageIds.has(record.record_id))
        : [...previous.filter((record) => !pageIds.has(record.record_id)), ...selectablePage]
    )
    setCreatedIssue(null)
  }
  const sourcePayload = sourceQuery.data as
    | {
        data?: Record<string, unknown>
        invalid_fields?: string[]
        source?: Record<string, unknown>
      }
    | undefined

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<FileWarning />}
        breadcrumb={['Quản trị dữ liệu', 'Hồ sơ cách ly (Quarantine)']}
        title="Dữ liệu cần sửa"
        description="Tra cứu các bản ghi bị loại trong quá trình Cleaning, xem vị trí dòng nguồn và dữ liệu gốc trong phạm vi cột cho phép."
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Tổng hồ sơ cách ly"
          value={summary ? formatNumber(summary.total_records) : '—'}
          tone={summary && summary.total_records > 0 ? 'amber' : 'slate'}
        />
        <KpiCard
          label="Số bộ dữ liệu có lỗi"
          value={summary ? formatNumber(summary.by_dataset.length) : '—'}
        />
        <KpiCard
          label="Số đơn vị liên quan"
          value={summary ? formatNumber(summary.by_owner_department.length) : '—'}
        />
        <KpiCard
          label="Số mã lỗi khác nhau"
          value={summary ? formatNumber(summary.by_error_code.length) : '—'}
        />
      </div>

      {/* Bộ lọc */}
      <FilterForm onSubmit={applyFilters}>
        <label className="min-w-0 max-w-full">
          <span className="sr-only">Cleaning Run ID</span>
          <input
            className={`${filterControlClassName} w-52 font-mono`}
            value={cleaningRunId}
            onChange={(e) => setCleaningRunId(e.target.value)}
            placeholder="ID lượt Cleaning"
          />
        </label>
        <label className="min-w-0 max-w-full">
          <span className="sr-only">Job ID</span>
          <input
            className={`${filterControlClassName} w-28 font-mono`}
            inputMode="numeric"
            value={ingestionJobId}
            onChange={(e) => setIngestionJobId(e.target.value)}
            placeholder="ID lần nạp"
          />
        </label>
        <label className="min-w-0 max-w-full">
          <span className="sr-only">Bộ dữ liệu</span>
          <select
            className={filterControlClassName}
            value={datasetId}
            onChange={(e) => setDatasetId(e.target.value)}
          >
            <option value="">Tất cả bộ dữ liệu</option>
            {(datasetsQuery.data ?? []).map((ds) => (
              <option key={ds.dataset_id} value={String(ds.dataset_id)}>
                {ds.dataset_name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 max-w-full">
          <span className="sr-only">Đơn vị</span>
          <select
            className={filterControlClassName}
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">Tất cả đơn vị</option>
            {(departmentsQuery.data ?? []).map((dept) => (
              <option key={dept.department_id} value={String(dept.department_id)}>
                {dept.department_name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 max-w-full">
          <span className="sr-only">Mã lỗi (error_code)</span>
          <input
            className={`${filterControlClassName} w-44 font-mono`}
            value={errorCode}
            onChange={(e) => setErrorCode(e.target.value)}
            placeholder="Mã lỗi"
          />
        </label>
      </FilterForm>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-semibold" aria-live="polite">
              Đã chọn {selectedRecords.length} hồ sơ cách ly
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Chọn các hồ sơ cùng một lượt làm sạch để giao về phòng ban sửa dữ liệu nguồn. Lựa chọn
              được giữ khi chuyển trang và được xóa khi áp dụng bộ lọc mới.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              disabled={selectedRecords.length === 0 || showCreate}
              onClick={() => setSelectedRecords([])}
            >
              Bỏ chọn
            </Button>
            <Button
              variant="primary"
              disabled={selectedRecords.length === 0 || showCreate}
              onClick={() => setShowCreate(true)}
            >
              Gửi yêu cầu sửa về phòng ban
            </Button>
          </div>
        </div>
      </Card>
      {showCreate && (
        <CreateIssuePanel
          initialRecords={selectedRecords}
          onClose={() => setShowCreate(false)}
          onCreated={(issue) => {
            setCreatedIssue(issue)
            setSelectedRecords([])
          }}
        />
      )}
      {createdIssue && (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <p>
            {createdIssue.assignment_mode === 'SOURCE_UPLOADER'
              ? `Đã duyệt trả yêu cầu “${createdIssue.title}” về người nạp file.`
              : `Đã tạo yêu cầu “${createdIssue.title}” và giao cho phòng ban phụ trách.`}
          </p>
          <Link href="/data/quality" className="mt-2 inline-block font-semibold underline">
            Theo dõi và phân công yêu cầu
          </Link>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <Card title="Danh sách hồ sơ cách ly" bodyClassName="p-0">
          {listQuery.isPending ? (
            <TableSkeleton columns={6} />
          ) : listQuery.isError ? (
            <div className="p-4">
              <ErrorState
                message={getApiErrorMessage(listQuery.error, 'Không tải được hồ sơ cách ly.')}
                retrying={listQuery.isFetching}
                onRetry={() => void listQuery.refetch()}
              />
            </div>
          ) : records.length === 0 ? (
            <EmptyState title="Không có hồ sơ cách ly phù hợp" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-slate-50 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th scope="col" className="px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label="Chọn hồ sơ cùng lượt trên trang này"
                          checked={pageSelected}
                          disabled={showCreate || selectablePage.length === 0 || pageLimitReached}
                          onChange={togglePage}
                        />
                      </th>
                      {['Vị trí', 'Dataset / Entity', 'Job', 'Mã lỗi', 'Phiên bản Bronze'].map(
                        (h) => (
                          <th key={h} scope="col" className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((rec) => {
                      const active = selectedRecordId === rec.record_id
                      return (
                        <tr
                          key={rec.record_id}
                          className={active ? 'bg-[#fff3f5]/60' : 'hover:bg-slate-50'}
                        >
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              aria-label={`Chọn hồ sơ dòng ${rec.record_position}, lần nạp ${rec.ingestion_job_id}`}
                              checked={selectedRecords.some(
                                (selected) => selected.record_id === rec.record_id
                              )}
                              disabled={showCreate || !canSelect(rec)}
                              title={
                                !canSelect(rec)
                                  ? 'Hãy bỏ lựa chọn hiện tại để chọn hồ sơ của lượt làm sạch khác.'
                                  : undefined
                              }
                              onChange={() => toggleRecord(rec)}
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRecordId(rec.record_id)
                                setLoadSourceForId(null)
                              }}
                              className="text-left font-mono font-semibold text-[#b91830] hover:underline"
                            >
                              Dòng {formatNumber(rec.record_position)}
                            </button>
                            <p className="font-mono text-[10px] text-slate-400">{rec.locator}</p>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-900">
                              Dataset #{rec.dataset_id} · {domainLabel(rec.domain)}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">{rec.entity}</p>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-700">
                            #{rec.ingestion_job_id}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {rec.error_codes.map((c) => (
                                <Tag key={c} tone="rose">
                                  {c}
                                </Tag>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-500">
                            {rec.bronze_version}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
                <span>Hiển thị {records.length} hồ sơ</span>
                <div className="flex gap-1.5">
                  <Button
                    disabled={offset === 0}
                    onClick={() => setOffset((p) => Math.max(0, p - PAGE_SIZE))}
                    icon={<ChevronLeft className="size-3.5" aria-hidden="true" />}
                  >
                    Trước
                  </Button>
                  <Button
                    disabled={records.length < PAGE_SIZE}
                    onClick={() => setOffset((p) => p + PAGE_SIZE)}
                    icon={<ChevronRight className="size-3.5" aria-hidden="true" />}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>

        {/* Chi tiết & Xem dòng nguồn */}
        <Card
          title="Chi tiết hồ sơ cách ly"
          right={
            selectedRecordId && (
              <Button
                variant="outline"
                onClick={() => setLoadSourceForId(selectedRecordId)}
                icon={<Eye className="size-3.5" aria-hidden="true" />}
              >
                Xem dòng dữ liệu nguồn
              </Button>
            )
          }
        >
          {!selectedRecordId ? (
            <EmptyState
              title="Chọn một hồ sơ để xem chi tiết"
              description="Xem thông tin lỗi chi tiết và kiểm tra dữ liệu gốc trong giới hạn cột được cấp phép."
            />
          ) : detailQuery.isPending ? (
            <LoadingState />
          ) : detailQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(detailQuery.error, 'Không tải được chi tiết hồ sơ.')}
            />
          ) : (
            <div className="space-y-4 text-xs">
              <dl className="space-y-2">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Tệp nguồn</dt>
                  <dd className="font-mono text-slate-900">
                    {typeof detailQuery.data.source.file_name === 'string'
                      ? detailQuery.data.source.file_name
                      : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Dòng nguồn</dt>
                  <dd className="font-mono text-slate-900">
                    Dòng {formatNumber(detailQuery.data.record_position)}
                  </dd>
                </div>
                {typeof detailQuery.data.source.sheet_name === 'string' && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Trang tính và vị trí vật lý</dt>
                    <dd className="font-mono text-slate-900">
                      {detailQuery.data.source.sheet_name} · Dòng{' '}
                      {formatCellValue(detailQuery.data.source.excel_row_number)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="space-y-1.5">
                <p className="font-semibold text-slate-800">Chi tiết lỗi kiểm tra</p>
                {detailQuery.data.issues.length ? (
                  <ul className="space-y-2">
                    {detailQuery.data.issues.map((issue, index) => {
                      const severity =
                        severityLabels[(issueText(issue, 'severity') ?? '').toUpperCase()]
                      const action = actionLabels[(issueText(issue, 'action') ?? '').toUpperCase()]
                      const field = issueText(issue, 'column') ?? issueText(issue, 'field')
                      return (
                        <li className="space-y-1 rounded-md border p-2" key={index}>
                          <p className="font-medium">
                            {formatIssueMessage(
                              issueText(issue, 'code'),
                              issueText(issue, 'reason') ?? issueText(issue, 'message')
                            )}
                          </p>
                          <p className="text-muted-foreground">
                            {[field, severity, action].filter(Boolean).join(' · ')}
                          </p>
                          {relatedRows(issue) && (
                            <p className="text-muted-foreground">
                              Trùng mã với {relatedRows(issue)}
                            </p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p>Chưa ghi nhận chi tiết quy tắc.</p>
                )}
                <details className="rounded border p-2">
                  <summary className="cursor-pointer">Bằng chứng kỹ thuật</summary>
                  <p className="break-all font-mono">
                    {detailQuery.data.record_id} · {detailQuery.data.locator}
                  </p>
                </details>
              </div>

              {loadSourceForId === selectedRecordId && (
                <div className="space-y-2 border-t border-slate-200 pt-3">
                  <p className="font-semibold text-slate-800">Giá trị nguồn được phép xem</p>
                  {sourceQuery.isPending ? (
                    <TableSkeleton columns={2} label="Đang đọc dòng nguồn…" />
                  ) : sourceQuery.isError ? (
                    <ErrorState
                      message={getApiErrorMessage(
                        sourceQuery.error,
                        'Không được phép hoặc không thể đọc dòng dữ liệu nguồn.'
                      )}
                      retrying={sourceQuery.isFetching}
                      onRetry={() => void sourceQuery.refetch()}
                    />
                  ) : sourcePayload?.data ? (
                    <div className="overflow-x-auto rounded-md border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 font-mono text-[10px] uppercase text-slate-500">
                          <tr>
                            <th scope="col" className="px-2.5 py-1.5 font-medium">
                              Cột
                            </th>
                            <th scope="col" className="px-2.5 py-1.5 font-medium">
                              Giá trị
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {Object.entries(sourcePayload.data).map(([col, val]) => {
                            const isInvalid = sourcePayload.invalid_fields?.includes(col)
                            return (
                              <tr key={col} className={isInvalid ? 'bg-rose-50' : undefined}>
                                <td className="px-2.5 py-1.5 font-mono font-semibold text-slate-800">
                                  {col}
                                  {isInvalid && (
                                    <span className="ml-1.5 text-[10px] text-rose-600">(Lỗi)</span>
                                  )}
                                </td>
                                <td className="break-all px-2.5 py-1.5 font-mono text-slate-700">
                                  {formatCellValue(val)}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState title="Không có dữ liệu dòng nguồn trả về" />
                  )}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
