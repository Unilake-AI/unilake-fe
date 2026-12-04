'use client'

import { useEffect, useRef, useState } from 'react'

import Link from 'next/link'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ConfirmAcademicWorkbook,
  API_GetStaffImportReport,
  AcademicCatalogConflict,
  API_PreviewAcademicWorkbook,
  API_UploadIngestion,
} from '@/api/staff/upload'
import { Button } from '@/components/page/page-parts'
import type { DatasetItem } from '@/types/datasets'
import type { StaffImportReport } from '@/types/staff-upload'

const failedStages = new Set([
  'FAILED',
  'REJECTED',
  'QUARANTINED',
  'CANCELED',
  'EMPTY',
  'BLOCKED',
  'SUPERSEDED',
])

type Progress = {
  job?: number
  status: 'waiting' | 'uploading' | 'syncing' | 'synced' | 'stopped'
  error?: string
}

function failedReport(report: StaffImportReport) {
  return [
    report.bronze_status,
    report.silver_status,
    report.gold_status,
    report.database_status,
  ].some((status) => status && failedStages.has(status))
}

export async function waitForCommit(job: number, signal: AbortSignal) {
  const deadline = Date.now() + 5 * 60 * 1000
  while (!signal.aborted && Date.now() < deadline) {
    const report = await API_GetStaffImportReport(job)
    if (report.database_committed && report.database_status === 'SYNCED') return
    if (failedReport(report)) {
      const issue = report.error_report?.issues?.[0]
      const code = issue?.code ?? report.error_report?.code ?? report.database_error
      throw new Error(
        code ? `Không thể ghi dữ liệu (${code}).` : 'Lượt nạp không thể ghi vào cơ sở dữ liệu.'
      )
    }
    await new Promise<void>((resolve) => window.setTimeout(resolve, 2000))
  }
  if (signal.aborted) return
  throw new Error(
    'Chưa xác nhận được dữ liệu đã ghi sau 5 phút. Kiểm tra trạng thái lượt nạp bên dưới.'
  )
}

const statuses: Record<Progress['status'], string> = {
  waiting: 'Chưa nạp',
  uploading: 'Đang gửi tệp',
  syncing: 'Chờ ghi vào cơ sở dữ liệu',
  synced: 'Đã ghi vào cơ sở dữ liệu',
  stopped: 'Đã dừng',
}

export function StaffAcademicWorkbook({
  datasets,
  onRunningChange,
  originalFile,
}: {
  datasets: DatasetItem[]
  originalFile?: File
  onRunningChange: (running: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [selectedFile, setFile] = useState<File>()
  const file = originalFile ?? selectedFile
  const [choices, setChoices] = useState<Record<string, number>>({})
  const [progress, setProgress] = useState<Progress[]>()
  const [catalogErrors, setCatalogErrors] = useState<string[]>([])
  const [catalogCommitted, setCatalogCommitted] = useState<{ created: number; unchanged: number }>()
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])
  const preview = useMutation({ mutationFn: API_PreviewAcademicWorkbook })
  const plan = preview.data
  const choicesFor = (workflow: string) =>
    datasets.filter((dataset) => dataset.upload_import_types?.includes(workflow))
  const destinations = Object.fromEntries(
    (plan?.steps ?? []).map((step) => {
      const options = choicesFor(step.import_type)
      const selected = choices[step.import_type]
      const id =
        options.find((dataset) => dataset.dataset_id === selected)?.dataset_id ??
        options[0]?.dataset_id
      return [step.import_type, id]
    })
  )
  const ready =
    !!plan &&
    plan.steps.every((step) => destinations[step.import_type] !== undefined) &&
    new Set(Object.values(destinations)).size === plan.steps.length

  async function submit() {
    if (
      running.current ||
      progress ||
      !file ||
      !plan ||
      plan.catalog.conflicts.length ||
      catalogErrors.length ||
      !ready
    )
      return
    const controller = new AbortController()
    running.current = controller
    onRunningChange(true)
    setProgress(plan.steps.map(() => ({ status: 'waiting' })))
    function update(index: number, state: Progress) {
      setProgress((current) => current?.map((step, n) => (n === index ? state : step)))
    }
    try {
      const confirmed = await API_ConfirmAcademicWorkbook(
        file,
        Object.fromEntries(
          plan.steps.map((step) => [step.import_type, destinations[step.import_type]!])
        )
      )
      if (controller.signal.aborted) return
      setCatalogCommitted({
        created: confirmed.catalog.created.length,
        unchanged: confirmed.catalog.unchanged.length,
      })
      for (const [index, step] of confirmed.steps.entries()) {
        if (controller.signal.aborted) break
        let job: number | undefined
        update(index, { status: 'uploading' })
        try {
          const sourceName = file.name.replace(/\.[^.]+$/, '').slice(0, 120)
          const result = await API_UploadIngestion({
            mode: 'existing',
            datasetId: step.dataset_id,
            file: new File([step.csv], `${sourceName}-${step.import_type}.csv`, {
              type: 'text/csv',
            }),
            importOptions: { import_type: step.import_type, version: '1', date_format: '%Y-%m-%d' },
          })
          job = result.ingestion_job_id
          update(index, { status: 'syncing', job })
          void queryClient.invalidateQueries({ queryKey: ['ingestion-jobs'] })
          await waitForCommit(job, controller.signal)
          if (controller.signal.aborted) break
          update(index, { status: 'synced', job })
        } catch (error) {
          if (controller.signal.aborted) break
          update(index, {
            status: 'stopped',
            job,
            error: getApiErrorMessage(
              error,
              error instanceof Error ? error.message : 'Không thể nạp dữ liệu.'
            ),
          })
          break
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setCatalogErrors(
          error instanceof AcademicCatalogConflict
            ? error.issues
            : [
                getApiErrorMessage(
                  error,
                  error instanceof Error ? error.message : 'Không xác nhận được danh mục.'
                ),
              ]
        )
        setProgress(undefined)
      }
    } finally {
      running.current = null
      onRunningChange(false)
    }
  }

  return (
    <div className="space-y-4">
      {!originalFile && (
        <label className="block space-y-1 text-sm font-medium">
          <span>Workbook Đào tạo</span>
          <input
            type="file"
            accept=".xlsx,.xlsm"
            className="block w-full text-sm"
            disabled={!!running.current || preview.isPending}
            onChange={(event) => {
              setFile(event.target.files?.[0])
              preview.reset()
              setProgress(undefined)
              setChoices({})
              setCatalogErrors([])
              setCatalogCommitted(undefined)
            }}
          />
        </label>
      )}
      <Button
        type="button"
        disabled={!file || preview.isPending || !!running.current || !!progress}
        onClick={() => {
          if (file) {
            setCatalogErrors([])
            preview.mutate(file)
          }
        }}
      >
        {preview.isPending ? 'Đang kiểm tra…' : 'Xem trước workbook'}
      </Button>
      {preview.isError && (
        <p role="alert" className="text-sm text-rose-700">
          {getApiErrorMessage(
            preview.error,
            preview.error instanceof Error ? preview.error.message : 'Không thể kiểm tra workbook.'
          )}
        </p>
      )}
      {plan && (
        <>
          <ol aria-label="Thứ tự nạp workbook" className="space-y-2 text-sm">
            {plan.steps.map((step, index) => {
              const result = progress?.[index]
              return (
                <li key={step.import_type} className="rounded-md border p-2">
                  <p className="font-medium">
                    {index + 1}. {step.label}
                  </p>
                  <p>
                    Sheet {step.sheet} · {step.rows} dòng
                  </p>
                  <label className="mt-2 block text-sm font-medium">
                    Bộ tiếp nhận cho {step.label}
                    <select
                      className="mt-1 block h-10 w-full rounded-md border bg-white px-2"
                      value={destinations[step.import_type] ?? ''}
                      disabled={!!progress}
                      onChange={(event) => {
                        const id = Number(event.target.value)
                        setChoices((current) => ({ ...current, [step.import_type]: id }))
                      }}
                    >
                      {choicesFor(step.import_type).length === 0 && (
                        <option value="">Chưa có bộ tiếp nhận phù hợp</option>
                      )}
                      {choicesFor(step.import_type).map((dataset) => (
                        <option key={dataset.dataset_id} value={dataset.dataset_id}>
                          {dataset.dataset_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {result && <p role="status">{statuses[result.status]}</p>}
                  {result?.job && (
                    <Link
                      className="text-indigo-700 underline"
                      href={`/staff/ingestion?jobId=${result.job}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Xem lượt nạp #{result.job}
                    </Link>
                  )}
                  {result?.error && (
                    <p role="alert" className="text-rose-700">
                      {result.error} Các bước sau chưa được gửi.
                    </p>
                  )}
                </li>
              )
            })}
          </ol>
          <section
            aria-label="Đối chiếu danh mục"
            className="space-y-2 rounded-md border p-3 text-sm"
          >
            <p className="font-medium">Danh mục cần đối chiếu</p>
            <p>
              {catalogCommitted
                ? `Đã tạo ${catalogCommitted.created} mã. Đã dùng lại ${catalogCommitted.unchanged} mã.`
                : `${plan.catalog.to_create.length} mã dự kiến tạo · ${plan.catalog.unchanged.length} mã đã khớp`}
            </p>
            {!catalogCommitted && plan.catalog.to_create.length > 0 && (
              <details>
                <summary className="cursor-pointer text-indigo-700">Xem mã dự kiến tạo</summary>
                <ul className="list-disc space-y-1 pl-5">
                  {plan.catalog.to_create.map((row) => (
                    <li key={row.location}>
                      {row.label} {row.code} · {row.location}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {!catalogCommitted && running.current && (
              <p role="status">Đang xác nhận và ghi danh mục…</p>
            )}
            {(plan.catalog.conflicts.length > 0 || catalogErrors.length > 0) && (
              <ul role="alert" className="list-disc space-y-1 pl-5 text-rose-700">
                {[...plan.catalog.conflicts, ...catalogErrors].map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            )}
          </section>
          {!progress && !ready && (
            <p className="text-sm">Cần có bộ dữ liệu tiếp nhận phù hợp và riêng cho từng bước.</p>
          )}
          {!progress && (
            <Button
              variant="positive"
              type="button"
              disabled={!ready || !!(plan.catalog.conflicts.length || catalogErrors.length)}
              onClick={() => void submit()}
            >
              Xác nhận nạp workbook
            </Button>
          )}
          {running.current && (
            <p className="text-sm">Giữ cửa sổ này mở đến khi hoàn tất các bước nạp.</p>
          )}
        </>
      )}
    </div>
  )
}
