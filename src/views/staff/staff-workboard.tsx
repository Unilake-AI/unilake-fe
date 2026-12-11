'use client'

/**
 * Trang "Tổng quan" của nhân viên nhập liệu, trả lời câu hỏi "Hôm nay tôi cần làm gì?".
 *
 * Thứ tự trên trang:
 *   1. Kết luận (backend dựng từ số liệu, xem app/modules/staff/workboard.py).
 *   2. Bốn thẻ chỉ số, bấm vào để tới nơi xử lý.
 *   3. "Việc cần làm": lần nạp lỗi CHƯA được sửa (mỗi bộ dữ liệu một dòng), phiếu lỗi được giao,
 *      chỗ thiếu dữ liệu. Tối đa 10 dòng, còn lại báo "và N việc khác".
 *   4. "Bộ dữ liệu tôi phụ trách": lần cập nhật gần nhất của từng bộ, nút Nạp mới.
 *
 * Màu: đỏ thương hiệu (#BE123C) cho biểu tượng, nút, link; nền đỏ chỉ dành cho việc đang lỗi;
 * trạng thái "Ổn" để xám để màu đỏ chỉ nổi lên ở chỗ có vấn đề.
 */

import type { ReactNode } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Database,
  LayoutDashboard,
  SearchCheck,
  Upload,
  Wrench,
} from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_GetStaffWorkboard } from '@/api/staff/dashboard'
import type { StaffWorkboard, WorkboardDataset } from '@/api/staff/dashboard'
import {
  Card,
  ErrorState,
  LoadingState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

const TOP_N = 10
const RED = 'text-[#BE123C]'
const RED_LINK = 'font-semibold text-[#BE123C] hover:underline'

/** "Hôm nay", "Hôm qua", "5 ngày trước". */
function agoText(days: number | null | undefined): string {
  if (days == null) return 'Chưa từng nạp thành công'
  if (days === 0) return 'Hôm nay'
  if (days === 1) return 'Hôm qua'
  return `${days} ngày trước`
}

/** Tình trạng một bộ dữ liệu; `bad` mới tô đỏ. */
export function workboardDatasetState(row: WorkboardDataset): { label: string; bad: boolean } {
  if (row.has_open_failure) return { label: 'Lần nạp mới nhất bị lỗi', bad: true }
  if (row.last_success_at == null) return { label: 'Chưa có dữ liệu', bad: true }
  if (row.is_stale) return { label: `Quá mốc ${row.stale_after_days} ngày`, bad: true }
  return { label: 'Ổn', bad: false }
}

export function uploadHref(datasetId?: number) {
  return datasetId ? `/staff/upload?dataset_id=${datasetId}` : '/staff/upload'
}

export function StaffWorkboardView({ domain, name }: { domain: string; name: string }) {
  const board = useQuery({
    queryKey: ['staff-workboard', domain],
    queryFn: () => API_GetStaffWorkboard(domain),
  })
  return (
    <div className="space-y-4">
      <PageHeader
        icon={<LayoutDashboard />}
        title={`Tổng quan ${name.toLocaleLowerCase('vi-VN')}`}
        description="Việc cần làm hôm nay và tình trạng các bộ dữ liệu bạn phụ trách."
        actions={
          <Link
            className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
            href="/staff/upload"
          >
            <Upload className="size-4" aria-hidden="true" />
            Nạp dữ liệu
          </Link>
        }
      />
      {board.isPending ? (
        <LoadingState label="Đang tổng hợp việc cần làm…" />
      ) : board.isError ? (
        <ErrorState
          message={getApiErrorMessage(board.error, 'Không tải được việc cần làm.')}
          onRetry={() => void board.refetch()}
        />
      ) : (
        <>
          <Conclusion data={board.data} />
          <Kpis data={board.data} />
          <Tasks data={board.data} />
          <Datasets rows={board.data.datasets} />
        </>
      )}
    </div>
  )
}

function Conclusion({ data }: { data: StaffWorkboard }) {
  const hasWork =
    data.open_failures.length > 0 ||
    data.issues_assigned > 0 ||
    data.gaps.length > 0 ||
    data.stale_datasets > 0
  return (
    <div
      data-testid="workboard-conclusion"
      className={cn(
        'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
        hasWork
          ? 'border-rose-200 bg-rose-50 text-[#881337]'
          : 'border-slate-200 bg-white text-slate-700'
      )}
    >
      {hasWork ? (
        <AlertCircle className={cn('mt-0.5 size-4 shrink-0', RED)} aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
      )}
      <div className="space-y-1">
        {data.conclusion.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  )
}

/** Thẻ chỉ số dạng link, biểu tượng đỏ thương hiệu; dòng phụ chỉ đỏ khi có vấn đề. */
function LinkKpi({
  label,
  value,
  context,
  icon,
  href,
  bad,
}: {
  label: string
  value: number
  context: string
  icon: ReactNode
  href: string
  bad: boolean
}) {
  return (
    <Link
      href={href}
      aria-label={`${label}: ${value}`}
      className="group flex min-w-0 flex-col rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm transition hover:border-rose-200 hover:shadow"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm text-slate-600">{label}</span>
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#BE123C]"
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <span
        className={cn(
          'mt-1 text-3xl font-bold tabular-nums tracking-tight',
          bad ? RED : 'text-[#172033]'
        )}
      >
        {formatNumber(value)}
      </span>
      <span className={cn('mt-2 text-xs leading-snug', bad ? RED : 'text-slate-500')}>
        {context}
      </span>
    </Link>
  )
}

function Kpis({ data }: { data: StaffWorkboard }) {
  const failures = data.open_failures.length
  return (
    <section aria-label="Chỉ số công việc" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <LinkKpi
        label="Lần nạp lỗi chưa khắc phục"
        value={failures}
        context={
          failures ? `trên ${data.datasets.length} bộ dữ liệu, cần nạp lại` : 'không có bộ nào lỗi'
        }
        icon={<Wrench className="size-4" />}
        href="#viec-can-lam"
        bad={failures > 0}
      />
      <LinkKpi
        label="Phiếu lỗi giao cho tôi"
        value={data.issues_assigned}
        context={
          data.issues_waiting
            ? `${formatNumber(data.issues_waiting)} phiếu đã sửa, chờ xác minh`
            : 'không có phiếu chờ xác minh'
        }
        icon={<ClipboardList className="size-4" />}
        href="/staff/quality-issues"
        bad={data.issues_assigned > 0}
      />
      <LinkKpi
        label="Chỗ thiếu hoặc không khớp"
        value={data.gaps.length}
        context={
          data.checks_total
            ? `${formatNumber(data.gaps.length)}/${formatNumber(data.checks_total)} phép kiểm tra còn thiếu`
            : 'chưa có phép kiểm tra cho mảng này'
        }
        icon={<SearchCheck className="size-4" />}
        href="#viec-can-lam"
        bad={data.gaps.length > 0}
      />
      <LinkKpi
        label="Bộ dữ liệu lâu chưa cập nhật"
        value={data.stale_datasets}
        context={data.stale_datasets ? 'đã quá mốc cập nhật' : 'đều trong mốc cập nhật'}
        icon={<Clock className="size-4" />}
        href="#bo-du-lieu"
        bad={data.stale_datasets > 0}
      />
    </section>
  )
}

type Task = {
  id: string
  kind: 'Nạp lỗi' | 'Phiếu lỗi' | 'Chờ xác minh' | 'Thiếu dữ liệu'
  title: string
  detail: string
  action: string
  links: { label: string; href: string }[]
  bad: boolean
}

/** Gom việc theo thứ tự ưu tiên: nạp lỗi → phiếu cần sửa → thiếu dữ liệu → phiếu chờ xác minh. */
export function buildTasks(data: StaffWorkboard): Task[] {
  const tasks: Task[] = []
  for (const f of data.open_failures) {
    tasks.push({
      id: `failure-${f.job_id}`,
      kind: 'Nạp lỗi',
      title: `${f.dataset_name} · ${f.file_name}`,
      detail: `${f.error_text} Nạp lúc ${formatDateTime(f.uploaded_at)}${f.uploaded_by ? ` bởi ${f.uploaded_by}` : ''}. ${
        f.fallback_at
          ? `Hệ thống vẫn dùng dữ liệu nạp lúc ${formatDateTime(f.fallback_at)}.`
          : 'Bộ này chưa có dữ liệu nào trong hệ thống.'
      }`,
      action: f.action,
      links: [
        { label: 'Nạp lại', href: uploadHref(f.dataset_id) },
        { label: 'Xem lỗi', href: `/staff/files/${f.job_id}?tab=errors` },
      ],
      bad: true,
    })
  }
  const assigned = data.issues.filter((i) => i.status === 'ASSIGNED')
  const waiting = data.issues.filter((i) => i.status === 'PENDING_VERIFICATION')
  for (const i of assigned) {
    tasks.push({
      id: `issue-${i.issue_id}`,
      kind: 'Phiếu lỗi',
      title: i.title,
      detail: i.dataset_name ? `Bộ dữ liệu: ${i.dataset_name}.` : '',
      action: 'Sửa dữ liệu theo phiếu rồi báo đã sửa.',
      links: [{ label: 'Xử lý', href: `/staff/quality-issues/${i.issue_id}` }],
      bad: true,
    })
  }
  for (const g of data.gaps) {
    tasks.push({
      id: `gap-${g.check_id}`,
      kind: 'Thiếu dữ liệu',
      title: `${formatNumber(g.affected)}/${formatNumber(g.total)} ${g.problem_label}`,
      detail: g.impact.length ? `Ảnh hưởng tới: ${g.impact.join('; ')}.` : '',
      action: g.fix_hint,
      links: [{ label: 'Nạp dữ liệu', href: uploadHref() }],
      bad: false,
    })
  }
  for (const i of waiting) {
    tasks.push({
      id: `issue-${i.issue_id}`,
      kind: 'Chờ xác minh',
      title: i.title,
      detail: 'Bạn đã báo sửa xong; trưởng phòng đang xác minh.',
      action: '',
      links: [{ label: 'Xem', href: `/staff/quality-issues/${i.issue_id}` }],
      bad: false,
    })
  }
  return tasks
}

function Tasks({ data }: { data: StaffWorkboard }) {
  const tasks = buildTasks(data)
  // Phiếu chỉ trả về tối đa 10; số thật lấy từ bộ đếm.
  const total = tasks.length - data.issues.length + data.issues_assigned + data.issues_waiting
  const shown = tasks.slice(0, TOP_N)
  return (
    <Card
      title="Việc cần làm"
      subtitle="Lỗi đã được sửa bằng lần nạp sau sẽ không hiện ở đây."
      right={
        <Link className={cn('text-xs', RED_LINK)} href="/staff/quality-issues">
          Tất cả phiếu lỗi
        </Link>
      }
    >
      <div id="viec-can-lam" className="p-3.5" data-testid="workboard-tasks">
        {shown.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
            <CheckCircle2 className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
            Không có việc cần xử lý.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {shown.map((task) => (
              <li
                key={task.id}
                data-testid={`task-${task.id}`}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-0.5 text-[11px] font-semibold',
                        task.bad ? 'bg-[#BE123C] text-white' : 'bg-rose-50 text-[#BE123C]'
                      )}
                    >
                      {task.kind}
                    </span>
                    <p className="text-sm font-semibold text-[#172033]">{task.title}</p>
                  </div>
                  {task.detail && <p className="text-xs text-slate-600">{task.detail}</p>}
                  {task.action && (
                    <p className="text-xs text-slate-800">
                      <span className="font-semibold">Việc cần làm:</span> {task.action}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-3 text-xs">
                  {task.links.map((link, index) =>
                    index === 0 && task.bad ? (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#BE123C] px-2.5 py-1.5 font-semibold text-white hover:bg-[#9F1239]"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <Link
                        key={link.href}
                        href={link.href}
                        className={cn('inline-flex items-center gap-1 py-1.5', RED_LINK)}
                      >
                        {link.label}
                        <ArrowRight className="size-3" aria-hidden="true" />
                      </Link>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {total > shown.length && (
          <p className="mt-3 text-xs text-slate-500">
            và {formatNumber(total - shown.length)} việc khác ·{' '}
            <Link className={RED_LINK} href="/staff/quality-issues">
              Xem tất cả
            </Link>
          </p>
        )}
      </div>
    </Card>
  )
}

function Datasets({ rows }: { rows: WorkboardDataset[] }) {
  return (
    <Card
      title="Bộ dữ liệu tôi phụ trách"
      subtitle="Lần nạp thành công gần nhất của từng bộ. Bộ có vấn đề xếp lên đầu."
    >
      <div id="bo-du-lieu" className="overflow-x-auto" data-testid="workboard-datasets">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-100 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Bộ dữ liệu</th>
              <th className="px-3 py-2 font-medium">Cập nhật thành công</th>
              <th className="px-3 py-2 text-right font-medium">Bản ghi</th>
              <th className="px-3 py-2 font-medium">Người nạp</th>
              <th className="px-3 py-2 font-medium">Tình trạng</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const state = workboardDatasetState(row)
              return (
                <tr key={row.dataset_id} className={state.bad ? 'bg-rose-50/50' : undefined}>
                  <td className="px-4 py-2.5 font-medium text-[#172033]">
                    <span className="inline-flex items-center gap-2">
                      <Database className="size-3.5 text-[#BE123C]" aria-hidden="true" />
                      {row.dataset_name}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="text-slate-800">{agoText(row.days_since_success)}</p>
                    {row.last_success_at && (
                      <p className="text-xs text-slate-500">
                        {formatDateTime(row.last_success_at)}
                        {row.last_success_file ? ` · ${row.last_success_file}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                    {row.last_success_rows != null ? formatNumber(row.last_success_rows) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{row.last_success_by ?? '—'}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-0.5 text-xs font-medium',
                        state.bad ? 'bg-[#BE123C] text-white' : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      {state.label}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      href={uploadHref(row.dataset_id)}
                      className={cn('inline-flex items-center gap-1 text-xs', RED_LINK)}
                    >
                      <Upload className="size-3" aria-hidden="true" />
                      Nạp mới
                    </Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
