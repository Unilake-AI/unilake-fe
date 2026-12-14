import type { ReactNode } from 'react'

import Link from 'next/link'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

type KpiTone = 'default' | 'success' | 'danger' | 'warning'

const valueColors: Record<KpiTone, string> = {
  default: 'text-foreground',
  success: 'text-emerald-700 dark:text-emerald-400',
  danger: 'text-destructive',
  warning: 'text-amber-700 dark:text-amber-400',
}

const columnClasses = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
}

export function KpiStrip({
  children,
  columns = 4,
  label,
}: {
  children: ReactNode
  columns?: keyof typeof columnClasses
  label?: string
}) {
  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      className={cn(
        'grid gap-px overflow-hidden rounded-lg border bg-border',
        columnClasses[columns]
      )}
    >
      {children}
    </div>
  )
}

export function KpiItem({
  label,
  value,
  subtitle,
  tone = 'default',
  loading = false,
  icon,
  title,
  href,
  linkLabel,
}: {
  label: string
  value?: ReactNode
  subtitle?: ReactNode
  tone?: KpiTone
  loading?: boolean
  icon?: ReactNode
  title?: string
  href?: string
  linkLabel?: string
}) {
  const className = 'min-w-0 bg-card px-3 py-2 sm:px-4 sm:py-2.5'
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {icon && (
          <span className="hidden shrink-0 text-muted-foreground sm:inline-flex">{icon}</span>
        )}
      </div>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
        {loading ? (
          <Skeleton className="my-1 h-4 w-10" />
        ) : (
          <>
            <span
              className={cn('text-xl font-semibold tabular-nums tracking-tight', valueColors[tone])}
            >
              {value}
            </span>
            {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
          </>
        )}
      </div>
    </>
  )
  return href ? (
    <Link
      href={href}
      title={title}
      aria-label={linkLabel}
      className={cn(
        className,
        'transition-colors hover:bg-accent focus-visible:z-10 focus-visible:outline-offset-[-2px]'
      )}
    >
      {content}
    </Link>
  ) : (
    <div title={title} className={className}>
      {content}
    </div>
  )
}

export function KpiStripSkeleton({ label }: { label: string }) {
  return (
    <KpiStrip label={label}>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="space-y-1.5 bg-card p-3 sm:px-4">
          <Skeleton className="h-3 w-20 max-w-full" />
          <Skeleton className="h-5 w-10" />
        </div>
      ))}
    </KpiStrip>
  )
}
