'use client'

/**
 * Phần dùng chung cho các trang nghiệp vụ Đào tạo của nhân viên (Kết quả học tập, Chương trình đào
 * tạo, Tổ chức giảng dạy): nút đỏ "Nạp dữ liệu", khối cảnh báo, ô chỉ số.
 * Quy ước màu: đỏ thương hiệu cho nút/biểu tượng; số và chữ đỏ CHỈ khi có vấn đề, còn lại xám.
 */

import type { ReactNode } from 'react'

import Link from 'next/link'

import { AlertCircle, Upload } from 'lucide-react'

import { cn } from '@/lib/utils'

export const RED_TEXT = 'text-[#BE123C]'
export const RED_LINK = 'font-semibold text-[#BE123C] hover:underline'

export function UploadLink({ href, label = 'Nạp dữ liệu' }: { href: string; label?: string }) {
  return (
    <Link
      className="inline-flex items-center gap-2 rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#9F1239]"
      href={href}
    >
      <Upload className="size-4" aria-hidden="true" />
      {label}
    </Link>
  )
}

export type Alert = {
  key: string
  text: ReactNode
  action?: ReactNode
  buttons?: ReactNode
}

/** Khối cảnh báo nền đỏ nhạt; không hiện gì khi không có cảnh báo. */
export function AlertList({ items, testId }: { items: Alert[]; testId?: string }) {
  if (!items.length) return null
  return (
    <div
      data-testid={testId}
      className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-[#881337]"
    >
      {items.map((item) => (
        <div
          key={item.key}
          className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className={cn('mt-0.5 size-4 shrink-0', RED_TEXT)} aria-hidden="true" />
            <div>
              <p>{item.text}</p>
              {item.action && (
                <p className="text-xs">
                  <span className="font-semibold">Việc cần làm:</span> {item.action}
                </p>
              )}
            </div>
          </div>
          {item.buttons && (
            <div className="flex shrink-0 items-center gap-3 text-xs">{item.buttons}</div>
          )}
        </div>
      ))}
    </div>
  )
}

export function AlertButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-lg bg-[#BE123C] px-2.5 py-1.5 font-semibold text-white hover:bg-[#9F1239]"
    >
      {children}
    </Link>
  )
}

/** Ô chỉ số; có onClick thì là nút (bấm để lọc danh sách bên dưới). */
export function Kpi({
  label,
  value,
  context,
  icon,
  bad = false,
  active = false,
  onClick,
}: {
  label: string
  value: string
  context: string
  icon: ReactNode
  bad?: boolean
  active?: boolean
  onClick?: () => void
}) {
  const body = (
    <>
      <div className="flex w-full items-start justify-between gap-3">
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
          bad ? RED_TEXT : 'text-[#172033]'
        )}
      >
        {value}
      </span>
      <span className={cn('mt-2 text-xs leading-snug', bad ? RED_TEXT : 'text-slate-500')}>
        {context}
      </span>
    </>
  )
  const className = cn(
    'flex min-w-0 flex-col rounded-2xl border bg-white px-5 py-4 text-left shadow-sm',
    onClick && 'transition hover:border-rose-200 hover:shadow',
    active ? 'border-[#BE123C]' : 'border-slate-100'
  )
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}: ${value}`}
      className={className}
    >
      {body}
    </button>
  ) : (
    <div className={className} aria-label={`${label}: ${value}`}>
      {body}
    </div>
  )
}

export function KpiRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {children}
    </section>
  )
}

/** Câu kết luận dưới mỗi biểu đồ/bảng. */
export function Conclusion({ children, bad = false }: { children: ReactNode; bad?: boolean }) {
  return (
    <p
      data-testid="conclusion"
      className={cn('text-sm', bad ? 'font-medium text-[#881337]' : 'text-slate-600')}
    >
      {children}
    </p>
  )
}

export function percent(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : 0
}

/** Học kỳ "HK1-2026-2027" → "HK1 · 2026-2027". */
export function semesterLabel(code: string | null | undefined) {
  if (!code) return ''
  const match = /^(.*?)-(\d{4}-\d{4})$/.exec(code)
  return match ? `${match[1]} · ${match[2]}` : code
}
