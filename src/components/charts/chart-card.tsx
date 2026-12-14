import type { ComponentProps } from 'react'

import { Card, EmptyState, ErrorState } from '@/components/page/page-parts'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export function ChartCard({
  className,
  loading,
  onRetry,
  retrying,
  empty,
  children,
  ...props
}: Omit<ComponentProps<typeof Card>, 'children'> & {
  children?: React.ReactNode
  loading?: boolean
  onRetry?: () => void
  retrying?: boolean
  empty?: string
}) {
  return (
    <Card {...props} className={cn('h-full shadow-sm', className)}>
      {loading ? (
        <div role="status" className="flex h-44 items-end gap-3 border-b px-4 pb-3">
          <span className="sr-only">Đang tải số liệu biểu đồ…</span>
          {['h-1/3', 'h-3/5', 'h-2/5', 'h-3/4', 'h-2/3', 'h-4/5'].map((height) => (
            <Skeleton key={height} className={cn('flex-1 motion-reduce:animate-none', height)} />
          ))}
        </div>
      ) : onRetry ? (
        <ErrorState
          message="Không thể tải số liệu biểu đồ."
          onRetry={onRetry}
          retrying={retrying}
        />
      ) : empty ? (
        <EmptyState title={empty} />
      ) : (
        children
      )}
    </Card>
  )
}
