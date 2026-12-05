'use client'

import { useEffect, useRef, useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ConfirmWorkbook,
  API_GetWorkbookBatch,
  API_PrepareWorkbook,
  importMappingPath,
} from '@/api/staff/upload'
import { Button, ErrorState, LoadingState } from '@/components/page/page-parts'
import type { DatasetItem } from '@/types/datasets'
import type {
  StaffImportType,
  WorkbookBatch,
  WorkbookDiscovery,
  WorkbookStep,
  WorkbookWriteMode,
} from '@/types/staff-upload'

import { catalogLabels, formatIssueMessage } from './staff-business-import'
import { datasetAllowsWorkflow } from './staff-helpers'
import { StaffValueIssues } from './staff-value-issues'

const skipSheet = '__skip__'
const missingReference = 'IMPORT_REFERENCE_SAMPLE_MISSING'

const modes: Record<WorkbookWriteMode, string> = {
  INSERT: 'Chỉ tạo mới',
  UPDATE: 'Chỉ cập nhật',
  UPSERT: 'Tạo mới hoặc cập nhật',
}

const statuses: Record<WorkbookBatch['steps'][number]['status'], string> = {
  QUEUED: 'Đang chờ worker',
  PROCESSING: 'Đang xử lý',
  WAITING: 'Chờ bước tiền nhiệm đồng bộ',
  BLOCKED: 'Tạm dừng vì bước tiền nhiệm gặp lỗi',
  FAILED: 'Cần xử lý lỗi',
  SYNCED: 'Đã đồng bộ',
}

export function WorkbookBatchTracker({
  batchId,
  initial,
}: {
  batchId: string
  initial?: WorkbookBatch
}) {
  const queryClient = useQueryClient()
  const result = useQuery({
    queryKey: ['workbook-batch', batchId],
    queryFn: () => API_GetWorkbookBatch(batchId),
    initialData: initial,
    refetchInterval: ({ state }) =>
      state.data?.status === 'SYNCED' || state.data?.status === 'BLOCKED' ? false : 3000,
  })
  const stepSignature = result.data?.steps.map((step) => `${step.step_id}:${step.status}`).join('|')
  const prevSignature = useRef(stepSignature)
  useEffect(() => {
    if (stepSignature && stepSignature !== prevSignature.current) {
      prevSignature.current = stepSignature
      void queryClient.invalidateQueries({ queryKey: ['ingestion-jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['datasets'] })
    }
  }, [stepSignature, queryClient])
  if (result.isPending) return <LoadingState label="Đang tải tiến độ workbook…" />
  if (result.isError)
    return (
      <ErrorState
        message={getApiErrorMessage(result.error, 'Không tải được tiến độ workbook.')}
        onRetry={() => void result.refetch()}
      />
    )

  const steps = result.data.steps
  const totalSteps = steps.length
  const syncedSteps = steps.filter((step) => step.status === 'SYNCED').length
  const hasError = steps.some((step) => step.status === 'FAILED' || step.status === 'BLOCKED')
  const isRunning = steps.some(
    (step) => step.status === 'QUEUED' || step.status === 'PROCESSING' || step.status === 'WAITING'
  )
  const overallPercent = totalSteps > 0 ? Math.round((syncedSteps / totalSteps) * 100) : 0

  return (
    <section
      aria-label="Tiến độ workbook"
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isRunning && <Loader2 className="text-primary size-4 animate-spin" aria-hidden="true" />}
          {!isRunning && totalSteps > 0 && syncedSteps === totalSteps && (
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          )}
          {!isRunning && hasError && (
            <AlertCircle className="size-4 text-rose-600" aria-hidden="true" />
          )}
          <h3 className="font-semibold text-slate-900">{result.data.source_filename}</h3>
        </div>
        <Link
          className="text-primary text-xs font-medium hover:underline"
          href={`/staff/ingestion/workbooks/${batchId}`}
        >
          Xem tiến độ chi tiết
        </Link>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            {syncedSteps}/{totalSteps} bước đã đồng bộ
          </span>
          <span className="font-mono font-medium">{overallPercent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Tiến độ đồng bộ workbook"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={overallPercent}
          className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              hasError
                ? 'bg-rose-500'
                : syncedSteps === totalSteps && totalSteps > 0
                  ? 'bg-emerald-500'
                  : 'bg-primary animate-pulse'
            }`}
            style={{ width: `${Math.max(overallPercent, isRunning ? 12 : 0)}%` }}
          />
        </div>
      </div>

      <ol className="space-y-2">
        {steps.map((step, index) => {
          const stepBarClass =
            step.status === 'SYNCED'
              ? 'w-full bg-emerald-500'
              : step.status === 'FAILED'
                ? 'w-full bg-rose-500'
                : step.status === 'BLOCKED'
                  ? 'w-full bg-amber-500'
                  : step.status === 'PROCESSING'
                    ? 'w-2/3 animate-pulse bg-primary'
                    : 'w-1/4 animate-pulse bg-slate-300'

          return (
            <li
              key={step.step_id}
              className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">
                    {index + 1}. {step.sheets.join(', ')}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    {step.status === 'PROCESSING' && (
                      <Loader2 className="text-primary size-3 animate-spin" aria-hidden="true" />
                    )}
                    {statuses[step.status]}
                  </p>
                  {step.error_code && (
                    <p className="mt-1 text-xs text-rose-700">
                      {formatIssueMessage(step.error_code)}
                    </p>
                  )}
                </div>
                <Link
                  className="text-primary shrink-0 text-xs font-medium hover:underline"
                  href={`/staff/ingestion?jobId=${step.job_id}`}
                >
                  Xem chi tiết
                </Link>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${stepBarClass}`}
                />
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function ReferenceIssues({ step }: { step: WorkbookStep }) {
  const catalogs = new Map<string, NonNullable<WorkbookStep['reference_problems']>>()
  for (const group of step.reference_problems ?? []) {
    const groups = catalogs.get(group.catalog) ?? []
    groups.push(group)
    catalogs.set(group.catalog, groups)
  }
  const reported = new Set(
    (step.reference_problems ?? []).map((group) => `${group.catalog}:${group.code}`)
  )
  const valueErrors = new Set(
    (step.value_issue_groups ?? []).map((group) => `${group.field}:${group.code}`)
  )
  const otherIssues = step.issues.filter(
    (item) =>
      !reported.has(`${item.catalog}:${item.code}`) &&
      !valueErrors.has(`${item.field}:${item.code}`)
  )
  const missingCodes = (step.reference_problems ?? []).reduce(
    (count, group) => count + (group.code === missingReference ? group.unique_values : 0),
    0
  )

  if (!catalogs.size && !otherIssues.length) return null

  return (
    <div className="mt-3 space-y-2 rounded-md border border-rose-200 bg-rose-50/50 p-3 text-sm">
      {step.missing_reference_rows !== undefined && step.reference_counts.missing > 0 && (
        <p className="font-medium text-rose-900">
          {missingCodes} mã còn thiếu · {step.reference_counts.missing} lượt tham chiếu thiếu ·{' '}
          {step.missing_reference_rows} dòng bị ảnh hưởng
        </p>
      )}
      {Array.from(catalogs, ([catalog, groups]) => (
        <details key={catalog} className="rounded border border-rose-200 bg-white p-2.5">
          <summary className="cursor-pointer font-medium text-slate-900">
            {catalogLabels[catalog] ?? catalog}
            {groups.map((group) => (
              <span key={group.code} className="text-slate-600">
                {' · '}
                {group.unique_values}{' '}
                {group.code === missingReference ? 'mã thiếu' : 'mã cần xác nhận'}
              </span>
            ))}
          </summary>
          {groups.map((group) => (
            <div key={group.code} className="mt-2 space-y-2 pl-3">
              <p className="text-slate-600">
                {group.occurrences} lượt · {group.affected_rows} dòng
              </p>
              {group.values.map((entry) => (
                <details key={entry.value} className="rounded border border-slate-200 p-2">
                  <summary className="cursor-pointer break-words">
                    {entry.value} · {entry.occurrences} lượt · {entry.affected_rows} dòng
                  </summary>
                  <ul className="mt-2 space-y-1 pl-4 text-slate-600">
                    {entry.locations.map((location) => (
                      <li key={location.locator}>
                        {location.row_number
                          ? `${location.sheet ?? ''} · Dòng ${location.row_number}`
                          : location.locator}
                      </li>
                    ))}
                  </ul>
                  {entry.affected_rows > entry.locations.length && (
                    <p>Còn {entry.affected_rows - entry.locations.length} dòng.</p>
                  )}
                </details>
              ))}
              {group.unique_values > group.values.length && (
                <p>
                  Đang hiển thị {group.values.length} trên {group.unique_values} mã.
                </p>
              )}
            </div>
          ))}
        </details>
      ))}
      {otherIssues.length > 0 && (
        <details className="rounded border border-rose-200 bg-white p-2.5">
          <summary className="cursor-pointer font-medium">Ánh xạ và giá trị cần kiểm tra</summary>
          <ul className="mt-2 space-y-1 pl-4">
            {otherIssues.map((issue, index) => (
              <li key={`${issue.code}:${index}`}>
                {[
                  issue.sheet,
                  issue.row_number && `Dòng ${issue.row_number}`,
                  issue.column ?? issue.field_label ?? issue.field,
                  issue.value,
                  formatIssueMessage(issue.code, issue.message),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

export function StaffWorkbookPlan({
  file,
  discovery,
  datasets,
  workflows,
  parser,
  onManualSheet,
  onRunningChange,
}: {
  file: File
  discovery: WorkbookDiscovery
  datasets: DatasetItem[]
  workflows: StaffImportType[]
  parser: Record<string, unknown>
  onManualSheet: (name: string) => void
  onRunningChange: (running: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [writeModes, setWriteModes] = useState<Record<string, WorkbookWriteMode>>({})
  const batchId = useRef<string | null>(null)
  const entries = discovery.sheets.map((sheet) => {
    const options = sheet.candidates.flatMap((id) => {
      const workflow = workflows.find((item) => item.import_type === id && item.enabled)
      if (!workflow) return []
      return datasets
        .filter((dataset) => datasetAllowsWorkflow(dataset, workflow))
        .map((dataset) => ({
          key: JSON.stringify([id, dataset.dataset_id]),
          label:
            workflow.label.trim().toLowerCase() === dataset.dataset_name.trim().toLowerCase()
              ? workflow.label
              : `${workflow.label} · ${dataset.dataset_name}`,
          selection: { sheet: sheet.name, dataset_id: dataset.dataset_id, import_type: id },
          workflow,
        }))
    })
    const value =
      choices[sheet.name] ??
      (sheet.status === 'recognized' && options.length === 1 ? (options[0]?.key ?? '') : '')
    const selected = options.find((item) => item.key === value)
    return { sheet, value, options, selected }
  })
  const undecided = entries.filter(
    ({ sheet, options, value }) => sheet.status === 'recognized' && options.length > 0 && !value
  )
  const selections = entries.flatMap(({ sheet, selected }) =>
    selected ? [{ ...selected.selection, write_mode: writeModes[sheet.name] }] : []
  )
  const prepare = useMutation({ mutationFn: () => API_PrepareWorkbook(file, parser, selections) })
  const confirm = useMutation({
    mutationFn: ({ id, digest }: { id: string; digest: string }) =>
      API_ConfirmWorkbook(file, parser, selections, id, digest),
    onMutate: () => onRunningChange(true),
    onSettled: () => onRunningChange(false),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ingestion-jobs'] })
    },
  })
  if (confirm.data)
    return <WorkbookBatchTracker batchId={confirm.data.batch_id} initial={confirm.data} />

  const busy = prepare.isPending || confirm.isPending
  function reset() {
    prepare.reset()
    confirm.reset()
    batchId.current = null
  }
  return (
    <section
      aria-label="Kế hoạch nạp workbook"
      className="flex flex-col rounded-xl border border-slate-200 bg-white text-sm shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <h3 className="font-semibold text-slate-900">Kế hoạch nạp tệp nhiều sheet</h3>
          <p className="text-xs text-slate-500">
            Tệp: <span className="font-medium text-slate-700">{file.name}</span> ·{' '}
            {discovery.sheets.length} sheet · Đã chọn {selections.length} sheet
            {prepare.data ? ` · ${prepare.data.steps.length} bước thực hiện` : ''}
          </p>
          {prepare.data?.kind && (
            <p className="text-xs text-slate-600">
              {prepare.data.kind === 'single'
                ? 'Một sheet nghiệp vụ'
                : prepare.data.kind === 'same'
                  ? 'Các sheet đã chọn cùng công việc'
                  : 'Các sheet đã chọn thuộc nhiều công việc'}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="space-y-2.5">
          {entries.map(({ sheet, options, value, selected }) =>
            sheet.status === 'manual' ? (
              <Button
                key={sheet.name}
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => onManualSheet(sheet.name)}
              >
                Ánh xạ riêng sheet {sheet.name}
              </Button>
            ) : options.length ? (
              <div
                key={sheet.name}
                className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-2"
              >
                <label className="grid min-w-0 gap-1 text-xs font-medium text-slate-700">
                  Sheet: {sheet.name}
                  <select
                    className="w-full min-w-0 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                    value={value}
                    disabled={busy}
                    onChange={(event) => {
                      const next = event.target.value
                      setChoices((old) => ({ ...old, [sheet.name]: next }))
                      setWriteModes((old) =>
                        Object.fromEntries(
                          Object.entries(old).filter(([name]) => name !== sheet.name)
                        )
                      )
                      reset()
                    }}
                  >
                    <option value="" disabled>
                      Chọn công việc và bộ tiếp nhận
                    </option>
                    <option value={skipSheet}>Không nạp sheet này</option>
                    {options.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                {selected && (
                  <label className="grid min-w-0 gap-1 text-xs font-medium text-slate-700">
                    Cách ghi dữ liệu
                    <select
                      className="w-full min-w-0 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                      value={
                        writeModes[sheet.name] ?? selected.workflow.default_write_mode ?? 'UPSERT'
                      }
                      disabled={busy}
                      onChange={(event) => {
                        const mode = event.target.value as WorkbookWriteMode
                        setWriteModes((old) => ({ ...old, [sheet.name]: mode }))
                        reset()
                      }}
                    >
                      {(selected.workflow.allowed_write_modes ?? (['UPSERT'] as const)).map(
                        (mode) => (
                          <option key={mode} value={mode}>
                            {modes[mode]}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                )}
              </div>
            ) : (
              <p
                key={sheet.name}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"
              >
                {sheet.name} ·{' '}
                {sheet.status === 'forbidden_domain'
                  ? 'Dữ liệu thuộc lĩnh vực khác. Tài khoản của bạn không có quyền nạp.'
                  : 'Chưa có công việc hoặc bộ tiếp nhận phù hợp'}
              </p>
            )
          )}
        </div>

        {prepare.isError && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {getApiErrorMessage(prepare.error, 'Kế hoạch chưa hợp lệ.')}
          </p>
        )}

        {prepare.data && (
          <ol className="space-y-3">
            {prepare.data.steps.map((step) => {
              const waiting = step.depends_on.length > 0
              const blocked = step.blocked_by?.length ? step.blocked_by : []
              return (
                <li key={step.step_id} className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">
                      Bước {step.step_id} · {step.sheets.join(', ')}
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs font-medium">
                      {waiting && <span className="text-amber-800">Chờ bước trước</span>}
                      {step.reference_counts.missing > 0 && (
                        <span className="text-rose-700">Thiếu tham chiếu</span>
                      )}
                      {step.issue_count > step.reference_counts.missing && (
                        <span className="text-amber-800">Cần xác nhận</span>
                      )}
                      {!waiting && !step.issue_count && (
                        <span className="text-emerald-700">Sẵn sàng</span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {modes[step.write_mode]} · Phiên bản ánh xạ {step.mapping_revision}
                  </p>
                  {waiting && (
                    <p className="mt-1 text-sm text-slate-700">
                      Chờ bước {step.depends_on.join(', ')} đồng bộ
                    </p>
                  )}
                  {blocked.length > 0 && (
                    <p className="mt-1 text-sm text-amber-800">
                      Bước {blocked.join(', ')} còn vấn đề cần xử lý
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>Tham chiếu có sẵn {step.reference_counts.existing}</span>
                    <span>Tạo từ workbook {step.reference_counts.planned}</span>
                    <span>Lượt còn thiếu {step.reference_counts.missing}</span>
                    <span>Lượt chưa phân biệt được {step.reference_counts.ambiguous}</span>
                  </div>
                  {!!step.value_issue_groups?.length && (
                    <StaffValueIssues
                      groups={step.value_issue_groups}
                      truncated={step.value_issue_groups_truncated}
                      path={importMappingPath(step.dataset_id, 'EXCEL', step.import_type)}
                    />
                  )}
                  {step.issue_count > 0 && <ReferenceIssues step={step} />}
                </li>
              )
            })}
          </ol>
        )}

        {prepare.data && !prepare.data.can_confirm && (
          <p
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            Chưa thể xác nhận nạp: vẫn còn bước có vấn đề cần xử lý ở trên. Sau khi bổ sung danh mục
            hoặc sửa tệp, bấm Kiểm tra kế hoạch.
          </p>
        )}

        {confirm.isError && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {getApiErrorMessage(confirm.error, 'Không xác nhận được batch.')}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3">
        {undecided.length > 0 && (
          <p className="mr-auto text-sm text-amber-800">
            Cần xác nhận {undecided.length} sheet. Chọn bộ tiếp nhận hoặc chọn Không nạp sheet này.
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={!selections.length || undecided.length > 0 || busy}
          onClick={() => {
            reset()
            prepare.mutate()
          }}
        >
          Kiểm tra kế hoạch
        </Button>
        {prepare.data?.can_confirm && (
          <Button
            type="button"
            disabled={busy}
            onClick={() => {
              batchId.current ??= crypto.randomUUID()
              confirm.mutate({ id: batchId.current, digest: prepare.data.plan_digest })
            }}
          >
            Xác nhận và nạp theo kế hoạch
          </Button>
        )}
      </div>
    </section>
  )
}
