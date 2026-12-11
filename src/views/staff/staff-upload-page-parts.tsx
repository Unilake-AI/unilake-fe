'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { CircleAlert, Clock } from 'lucide-react'

import { API_ListIngestionJobs } from '@/api/shared/ingestion'
import { API_GetStaffWorkboard } from '@/api/staff/dashboard'
import type { StaffWorkboard } from '@/api/staff/dashboard'
import {
  Card,
  Tag,
  formatDateTime,
  formatNumber,
  statusLabel,
  statusTone,
} from '@/components/page/page-parts'

import { RED_LINK } from './staff-page-parts'

const MAX_TODO = 5

type Todo = {
  key: string
  tone: 'red' | 'amber'
  title: string
  detail: string
  actions: { label: string; href: string }[]
}

/** Việc cần nạp, lấy từ bảng việc của nhân viên: tệp nạp lỗi, bộ dữ liệu chưa nạp lần nào, dữ liệu cũ. */
export function uploadTodos(board: StaffWorkboard): Todo[] {
  const todos: Todo[] = board.open_failures.map((f) => ({
    key: `fail-${f.job_id}`,
    tone: 'red',
    title: `${f.file_name} nạp không thành công`,
    detail: `${f.dataset_name} · ${f.error_text}`,
    actions: [
      { label: 'Xem lỗi', href: `/staff/files/${f.job_id}?tab=errors` },
      { label: 'Nạp lại', href: `/staff/upload?dataset_id=${f.dataset_id}` },
    ],
  }))
  const failing = new Set(board.open_failures.map((f) => f.dataset_id))
  for (const d of board.datasets) {
    if (failing.has(d.dataset_id)) continue
    if (!d.last_success_at) {
      todos.push({
        key: `never-${d.dataset_id}`,
        tone: 'red',
        title: `${d.dataset_name} chưa có dữ liệu`,
        detail: 'Chưa nạp lần nào, các trang dùng bộ dữ liệu này sẽ trống.',
        actions: [{ label: 'Nạp ngay', href: `/staff/upload?dataset_id=${d.dataset_id}` }],
      })
    } else if (d.is_stale) {
      todos.push({
        key: `stale-${d.dataset_id}`,
        tone: 'amber',
        title: `${d.dataset_name} đã ${formatNumber(d.days_since_success)} ngày chưa cập nhật`,
        detail: `Nên nạp lại sau mỗi ${formatNumber(d.stale_after_days)} ngày.`,
        actions: [{ label: 'Nạp bản mới', href: `/staff/upload?dataset_id=${d.dataset_id}` }],
      })
    }
  }
  return todos
}

export function UploadTodoList({ domain }: { domain: string | null }) {
  const query = useQuery({
    queryKey: ['staff-workboard', domain],
    queryFn: () => API_GetStaffWorkboard(domain!),
    enabled: Boolean(domain),
  })
  if (!query.data) return null
  const todos = uploadTodos(query.data)
  if (!todos.length) return null
  const shown = todos.slice(0, MAX_TODO)
  return (
    <section
      aria-label="Việc cần nạp"
      className="rounded-xl border border-rose-200 bg-rose-50/60 p-4"
      data-testid="upload-todos"
    >
      <h2 className="text-sm font-semibold text-[#9F1239]">
        {formatNumber(todos.length)} việc cần nạp dữ liệu
      </h2>
      <ul className="mt-2 divide-y divide-rose-100">
        {shown.map((t) => (
          <li key={t.key} className="flex flex-wrap items-start justify-between gap-2 py-2">
            <div className="flex min-w-0 flex-1 items-start gap-2">
              {t.tone === 'red' ? (
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-[#BE123C]" aria-hidden="true" />
              ) : (
                <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p className="font-medium text-slate-900 [overflow-wrap:anywhere]">{t.title}</p>
                <p className="text-xs text-slate-600">{t.detail}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-3 text-xs font-semibold">
              {t.actions.map((a) => (
                <Link key={a.label} href={a.href} className={RED_LINK}>
                  {a.label}
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {todos.length > MAX_TODO && (
        <Link href="/staff" className={`mt-1 inline-block text-xs font-semibold ${RED_LINK}`}>
          và {formatNumber(todos.length - MAX_TODO)} việc khác
        </Link>
      )}
    </section>
  )
}

const RECENT = 5

export function RecentUploads({ dataAdmin = false }: { dataAdmin?: boolean }) {
  const base = dataAdmin ? '/data/ingestion' : '/staff/ingestion'
  const query = useQuery({
    queryKey: ['ingestion-jobs', { limit: RECENT, offset: 0 }],
    queryFn: () => API_ListIngestionJobs({ limit: RECENT, offset: 0 }),
  })
  const jobs = query.data ?? []
  return (
    <Card
      title="Lần nạp gần đây"
      right={
        <Link href={base} className={`text-xs font-semibold ${RED_LINK}`}>
          Xem tất cả
        </Link>
      }
    >
      {query.isPending ? (
        <p className="text-sm text-slate-500">Đang tải…</p>
      ) : jobs.length === 0 ? (
        <p className="text-sm text-slate-500">Chưa có lần nạp nào.</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm" data-testid="recent-uploads">
          {jobs.map((job) => {
            const rejected = job.rows_rejected ?? 0
            return (
              <li key={job.ingestion_job_id}>
                <Link
                  href={`${base}?jobId=${job.ingestion_job_id}`}
                  className="flex items-center gap-3 py-2 hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900 [overflow-wrap:anywhere]">
                      {job.source_table ?? '—'}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(job.created_at)}</p>
                  </div>
                  <span className="shrink-0 text-right text-xs tabular-nums text-slate-600">
                    {formatNumber(job.rows_written)}/{formatNumber(job.rows_read)} dòng
                    {rejected > 0 && (
                      <span className="block text-[#BE123C]">loại {formatNumber(rejected)}</span>
                    )}
                  </span>
                  <span className="shrink-0">
                    <Tag tone={statusTone(job.status)}>
                      {job.status === 'SUCCESS' ? 'Đã nhận tệp' : statusLabel(job.status)}
                    </Tag>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
