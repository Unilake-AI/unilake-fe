'use client'

import { Skeleton } from '@/components/ui/skeleton'

export type StatCardTone = 'default' | 'success' | 'danger' | 'warning'

export interface StatCardProps {
  label: string
  value: string | number
  subtitle?: string
  tone?: StatCardTone
  loading?: boolean
}

const toneClasses: Record<StatCardTone, { container: string; label: string; value: string; sub: string }> = {
  default: {
    container: 'border-border bg-card',
    label: 'text-muted-foreground',
    value: 'text-foreground',
    sub: 'text-muted-foreground',
  },
  success: {
    container: 'border-border bg-card',
    label: 'text-muted-foreground',
    value: 'text-emerald-600 dark:text-emerald-400',
    sub: 'text-muted-foreground',
  },
  warning: {
    container: 'border-border bg-card',
    label: 'text-muted-foreground',
    value: 'text-amber-600 dark:text-amber-400',
    sub: 'text-muted-foreground',
  },
  danger: {
    container: 'border-destructive/30 bg-destructive/10',
    label: 'text-destructive',
    value: 'text-destructive',
    sub: 'text-destructive/85',
  },
}

export function StatCard({
  label,
  value,
  subtitle,
  tone = 'default',
  loading = false,
}: StatCardProps) {
  const styles = toneClasses[tone]

  return (
    <div className={`rounded-lg border p-4 ${styles.container}`}>
      <p className={`text-xs font-medium ${styles.label}`}>{label}</p>
      {loading ? (
        <div className="mt-2 space-y-2">
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      ) : (
        <>
          <p className={`mt-1.5 text-2xl font-semibold tabular-nums tracking-tight ${styles.value}`}>
            {value}
          </p>
          {subtitle && <p className={`mt-1 text-xs ${styles.sub}`}>{subtitle}</p>}
        </>
      )}
    </div>
  )
}
