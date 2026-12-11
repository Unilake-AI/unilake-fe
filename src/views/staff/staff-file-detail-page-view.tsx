'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react'

import { http } from '@/api/http'
import { API_GetIngestionJob } from '@/api/shared/ingestion'
import { API_GetStaffWorkboard } from '@/api/staff/dashboard'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { StaffBusinessImportStatus } from './staff-business-import'
import { StaffContextGate } from './staff-context-gate'
import { displayUploadedAt, fileStatus } from './staff-file-details'

import type { StaffFileDetail } from './staff-file-details'

export function StaffFileDetailPageView({ jobId }: { jobId: string }) {
  return (
    <StaffContextGate>
      {(context) => {
        const domain = context.default_domain ?? context.domains[0]?.domain ?? 'academic'
        return <FileDetailWorkspace domain={domain} jobId={jobId} />
      }}
    </StaffContextGate>
  )
}

type DetailTab = 'source' | 'processed' | 'issues' | 'history'
const TABS: DetailTab[] = ['source', 'processed', 'issues', 'history']

function FileDetailWorkspace({ domain, jobId }: { domain: string; jobId: string }) {
  // ?tab=errors (từ nút "Xem lỗi") hoặc tệp nạp thất bại thì mở thẳng phần lỗi.
  const tabParam = useSearchParams()?.get('tab')
  const [chosenTab, setTab] = useState<DetailTab | null>(
    tabParam === 'errors'
      ? 'issues'
      : TABS.includes(tabParam as DetailTab)
        ? (tabParam as DetailTab)
        : null
  )
  const job = useQuery({
    queryKey: ['ingestion-jobs', Number(jobId)],
    queryFn: () => API_GetIngestionJob(Number(jobId)),
    enabled: Number.isFinite(Number(jobId)),
  })
  const board = useQuery({
    queryKey: ['staff-workboard', domain],
    queryFn: () => API_GetStaffWorkboard(domain),
  })

  const detail = useQuery({
    queryKey: ['staff-file-full-detail', domain, jobId],
    queryFn: async () =>
      (
        await http.get<{ file?: StaffFileDetail }>(
          `/staff/files/${domain}/${encodeURIComponent(jobId)}`
        )
      ).data,
  })

  const file = detail.data?.file
  const state = fileStatus(file?.processing_status)
  const failed = state?.tone === 'rose'
  const tab: DetailTab = chosenTab ?? (failed ? 'issues' : 'source')
  const jobData = job.data
  const businessImport = Boolean(jobData?.import_type) && jobData?.status === 'SUCCESS'
  const datasetInfo = board.data?.datasets.find((d) => d.dataset_id === jobData?.dataset_id)

  const handleDownload = async () => {
    if (!file) return
    const { data } = await http.get<Blob>(
      `/staff/files/${domain}/${encodeURIComponent(jobId)}/download`,
      { responseType: 'blob' }
    )
    const url = URL.createObjectURL(data)
    const a = document.createElement('a')
    a.href = url
    a.download = file.filename
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="space-y-5">
      <Link
        href="/staff/files"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#BE123C]"
      >
        <ArrowLeft className="size-3.5" />
        <span>Quản lý tệp / Chi tiết tệp</span>
      </Link>

      {detail.isPending ? (
        <LoadingState label="Đang tải thông tin tệp…" />
      ) : detail.isError ? (
        <ErrorState message="Không thể tải thông tin tệp." onRetry={() => void detail.refetch()} />
      ) : !file ? (
        <EmptyState title="Không tìm thấy tệp dữ liệu" />
      ) : (
        <>
          {/* Header Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-[#15803D]">
                  <FileSpreadsheet className="size-5" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-[#172033]">{file.filename}</h1>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {file.dataset} · Người nạp: {file.uploader} ·{' '}
                    {displayUploadedAt(file.uploaded_at)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {state && <Tag tone={state.tone}>{state.label}</Tag>}
                {file.can_download && (
                  <Button
                    variant="outline"
                    icon={<Download className="size-3.5" />}
                    onClick={() => void handleDownload()}
                  >
                    Tải tệp gốc
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200">
            {(
              [
                ['source', 'Dữ liệu trong tệp'],
                ['processed', 'Dữ liệu sau xử lý'],
                ['issues', failed ? 'Lỗi cần xử lý' : 'Lỗi và hiệu chỉnh'],
                ['history', 'Lịch sử xử lý'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  'border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors',
                  tab === key
                    ? 'border-[#BE123C] text-[#BE123C]'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'source' && (
            <Card title="Nội dung tệp nguồn">
              <div className="space-y-3 p-4 text-sm">
                <p className="text-slate-700">
                  Số dòng nguồn ghi nhận: <strong>{file.rows ?? 'Chưa đánh giá'}</strong>
                </p>
                {file.can_download && (
                  <p className="text-xs text-slate-600">
                    Muốn xem từng dòng, bấm “Tải tệp gốc” ở trên để mở tệp đã nạp.
                  </p>
                )}
              </div>
            </Card>
          )}

          {tab === 'processed' && (
            <Card
              title="Dữ liệu sau xử lý"
              right={
                <Link
                  href={`/staff/business?domain=${domain}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BE123C] hover:underline"
                >
                  <Database className="size-3.5" />
                  <span>Xem dữ liệu nghiệp vụ</span>
                </Link>
              }
            >
              <div className="space-y-3 p-4 text-sm">
                <p className="text-slate-700">
                  Trạng thái đồng bộ nghiệp vụ:{' '}
                  <strong>{file.update_status ?? 'Chưa đồng bộ'}</strong>
                </p>
                {file.synced_records != null && (
                  <p className="text-slate-700">
                    Số bản ghi đã đồng bộ: <strong>{file.synced_records}</strong>
                  </p>
                )}
                <p className="text-xs text-slate-600">
                  Bấm “Xem dữ liệu nghiệp vụ” để tra cứu các bản ghi đã lưu.
                </p>
              </div>
            </Card>
          )}

          {tab === 'issues' &&
            (businessImport && jobData ? (
              <div className="space-y-4" data-testid="file-issues">
                <Card title={failed ? 'Vì sao tệp chưa được lưu' : 'Kết quả xử lý'}>
                  <div className="space-y-4 p-4">
                    <StaffBusinessImportStatus
                      jobId={jobData.ingestion_job_id}
                      rows={{
                        read: jobData.rows_read ?? 0,
                        written: jobData.rows_written ?? 0,
                        rejected: jobData.rows_rejected ?? 0,
                      }}
                    />
                    {failed && (
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/staff/upload?dataset_id=${jobData.dataset_id}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#BE123C] px-3.5 text-sm font-semibold text-white hover:bg-[#9F1239]"
                        >
                          <Upload className="size-3.5" aria-hidden="true" />
                          Nạp lại tệp này
                        </Link>
                        {file.can_download && (
                          <Button
                            variant="outline"
                            icon={<Download className="size-3.5" />}
                            onClick={() => void handleDownload()}
                          >
                            Tải tệp gốc
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
                {failed && datasetInfo && (
                  <p className="text-sm text-slate-600" data-testid="file-impact">
                    {datasetInfo.last_success_at ? (
                      <>
                        Trong lúc chờ, bộ <strong>{datasetInfo.dataset_name}</strong> vẫn dùng bản
                        nạp lúc {displayUploadedAt(datasetInfo.last_success_at)}
                        {datasetInfo.last_success_file && ` (${datasetInfo.last_success_file})`}.
                      </>
                    ) : (
                      <>
                        Bộ <strong>{datasetInfo.dataset_name}</strong> chưa có lần nạp thành công
                        nào, các trang dùng bộ này đang trống.
                      </>
                    )}
                  </p>
                )}
              </div>
            ) : (
              <Card title="Lỗi và hiệu chỉnh">
                <div className="p-4 text-sm text-slate-600">
                  {file.processing_error
                    ? file.processing_error
                    : file.rows_to_fix && file.rows_to_fix > 0
                      ? `Có ${file.rows_to_fix} dòng cần sửa. Mở mục Yêu cầu sửa lỗi để xử lý và gửi lại tệp đã hiệu chỉnh.`
                      : 'Không ghi nhận dòng lỗi cần sửa ở lần nạp này.'}
                  {file.rows_to_fix ? (
                    <Link
                      href="/staff/quality-issues"
                      className="ml-2 text-xs font-semibold text-[#BE123C] hover:underline"
                    >
                      Mở yêu cầu sửa lỗi
                    </Link>
                  ) : null}
                </div>
              </Card>
            ))}

          {tab === 'history' && (
            <Card title="Tiến trình xử lý dữ liệu">
              <ul className="divide-y divide-slate-100">
                {[
                  { label: 'Nhận tệp', status: file.status },
                  { label: 'Kiểm tra dữ liệu', status: file.review_status },
                  { label: 'Tổng hợp dữ liệu', status: file.summary_status },
                  { label: 'Lưu vào hệ thống', status: file.update_status },
                ].map((stage) => {
                  const s = (stage.status ?? '').toUpperCase()
                  const isSuccess = [
                    'SUCCEEDED',
                    'SUCCESS',
                    'CURRENT',
                    'PUBLISHED',
                    'SYNCED',
                    'COMPLETED',
                  ].includes(s)
                  const stageLabels: Record<string, string> = {
                    SUCCESS: 'Xong',
                    SUCCEEDED: 'Xong',
                    PUBLISHED: 'Xong',
                    SYNCED: 'Xong',
                    COMPLETED: 'Xong',
                    CURRENT: 'Xong',
                    FAILED: 'Bị lỗi',
                  }
                  return (
                    <li key={stage.label} className="flex items-center justify-between p-4 text-sm">
                      <span className="flex items-center gap-2 font-medium text-[#172033]">
                        {isSuccess ? (
                          <CheckCircle2 className="size-4 text-[#15803D]" />
                        ) : s === 'FAILED' ? (
                          <CircleAlert className="size-4 text-[#BE123C]" />
                        ) : (
                          <Clock className="size-4 text-slate-400" />
                        )}
                        {stage.label}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {stageLabels[s] ?? stage.status ?? 'Chưa thực hiện'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
