import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export type KpiAccent = 'brand' | 'brand-dark' | 'green' | 'amber' | 'rose'

const ACCENTS: Record<KpiAccent, string> = {
  brand: 'bg-accent text-accent-foreground',
  'brand-dark': 'bg-rose-100 text-rose-800 dark:text-rose-300',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
}

/**
 * Thẻ chỉ số: tên + biểu tượng, con số lớn, một dòng so sánh bên dưới.
 * Dòng so sánh chỉ đổi màu khi có vấn đề (vàng: cần chú ý, đỏ: vượt mốc cảnh báo).
 */
export function KpiCard({
  label,
  value,
  context,
  icon,
  accent,
  tone = 'neutral',
  loading = false,
  title,
}: {
  label: string
  value: string
  context?: string
  icon: ReactNode
  accent: KpiAccent
  tone?: 'neutral' | 'warn' | 'bad'
  loading?: boolean
  /** Giải thích cách tính, hiện khi rê chuột. */
  title?: string
}) {
  return (
    <div
      className="flex min-w-0 flex-col rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm"
      title={title}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm text-slate-600">{label}</span>
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-xl',
            ACCENTS[accent]
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      {loading ? (
        <span className="mt-2 h-8 w-20 animate-pulse rounded bg-slate-100" />
      ) : (
        <span className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-[#172033]">
          {value}
        </span>
      )}
      {context && (
        <span
          className={cn(
            'mt-2 text-xs leading-snug',
            tone === 'bad' ? 'text-rose-600' : tone === 'warn' ? 'text-amber-700' : 'text-slate-500'
          )}
        >
          {context}
        </span>
      )}
    </div>
  )
}

export function KpiCardGrid({
  label,
  children,
  columns = 5,
}: {
  label: string
  children: ReactNode
  columns?: 4 | 5
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'grid gap-4 sm:grid-cols-2',
        columns === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
      )}
    >
      {children}
    </div>
  )
}
