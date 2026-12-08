'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Clock, Database, Download, FileSpreadsheet } from 'lucide-react'

import { http } from '@/api/http'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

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

function FileDetailWorkspace({ domain, jobId }: { domain: string; jobId: string }) {
  const [tab, setTab] = useState<'source' | 'processed' | 'issues' | 'history'>('source')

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
                    {file.dataset} · Người nạp: {file.uploader} · {displayUploadedAt(file.uploaded_at)}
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
                ['issues', 'Lỗi và hiệu chỉnh'],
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
                <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  Lưu ý: API xem trước trực tiếp từng sheet và từng dòng Excel gốc cho Staff hiện chưa được Backend cung cấp. Bạn có thể tải tệp gốc để kiểm tra chi tiết.
                </p>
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
                <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  Lưu ý: API xem trước danh sách bản ghi đã chuẩn hóa theo từng lần nạp hiện chưa được Backend hỗ trợ. Vui lòng nhấn &ldquo;Xem dữ liệu nghiệp vụ&rdquo; để tra cứu bản ghi đã đồng bộ.
                </p>
              </div>
            </Card>
          )}

          {tab === 'issues' && (
            <div className="space-y-4">
              <Card title="Tổng hợp chất lượng bản ghi">
                <div className="grid gap-3 p-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Hợp lệ</p>
                    <p className="mt-1 text-lg font-bold text-[#15803D]">
                      {file.valid_rows ?? 'Chưa đánh giá'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Đã chuẩn hóa / Gộp</p>
                    <p className="mt-1 text-lg font-bold text-[#172033]">
                      {file.merged_rows ?? 'Chưa đánh giá'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Cần sửa</p>
                    <p className="mt-1 text-lg font-bold text-[#DC2626]">
                      {file.rows_to_fix ?? 'Chưa đánh giá'}
                    </p>
                  </div>
                </div>
              </Card>
              <Card
                title="Hiệu chỉnh dữ liệu lỗi"
                right={
                  <Link
                    href="/staff/quality-issues"
                    className="text-xs font-semibold text-[#BE123C] hover:underline"
                  >
                    Mở Yêu cầu sửa lỗi
                  </Link>
                }
              >
                <div className="p-4 text-xs text-slate-600">
                  {file.rows_to_fix && file.rows_to_fix > 0
                    ? `Có ${file.rows_to_fix} dòng cần sửa. Vui lòng mở mục Yêu cầu sửa lỗi để xử lý và gửi lại tệp đã hiệu chỉnh.`
                    : 'Không ghi nhận dòng lỗi cần sửa ở lần nạp này.'}
                </div>
              </Card>
            </div>
          )}

          {tab === 'history' && (
            <Card title="Tiến trình xử lý dữ liệu">
              <ul className="divide-y divide-slate-100">
                {[
                  { label: 'Tiếp nhận tệp (Bronze)', status: file.status },
                  { label: 'Kiểm tra chất lượng', status: file.review_status },
                  { label: 'Tổng hợp dữ liệu', status: file.summary_status },
                  { label: 'Đồng bộ nghiệp vụ', status: file.update_status },
                ].map((stage) => {
                  const s = (stage.status ?? '').toUpperCase()
                  const isSuccess = ['SUCCEEDED', 'SUCCESS', 'CURRENT', 'PUBLISHED', 'SYNCED', 'COMPLETED'].includes(s)
                  const stageLabels: Record<string, string> = {
                    SUCCESS: 'Đã tiếp nhận tệp',
                    SUCCEEDED: 'Đã hoàn tất',
                    PUBLISHED: 'Đã xuất bản',
                    SYNCED: 'Cập nhật thành công',
                    COMPLETED: 'Hoàn tất',
                    CURRENT: 'Đã đồng bộ',
                    FAILED: 'Thất bại',
                  }
                  return (
                    <li key={stage.label} className="flex items-center justify-between p-4 text-sm">
                      <span className="flex items-center gap-2 font-medium text-[#172033]">
                        {isSuccess ? (
                          <CheckCircle2 className="size-4 text-[#15803D]" />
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
