'use client'

import Link from 'next/link'

import { AlertTriangle, ArrowRight } from 'lucide-react'

import { chartValue } from '@/components/charts/chart-format'
import { formatNumber } from '@/components/page/page-parts'

export interface AlertBannerProps {
  failedCount: number
  failureRatePercent?: number | null
  latestFailedJobId?: number | null
  latestFailedLabel?: string | null
}

export function AlertBanner({
  failedCount,
  failureRatePercent,
  latestFailedJobId,
  latestFailedLabel,
}: AlertBannerProps) {
  if (failedCount <= 0) return null

  const errorHref = latestFailedJobId
    ? `/data/ingestion?jobId=${latestFailedJobId}`
    : '/data/ingestion'

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 sm:mt-0" aria-hidden="true" />
        <p className="min-w-0 leading-snug">
          <span className="font-semibold">{formatNumber(failedCount)} lượt nạp thất bại</span>
          {failureRatePercent != null && (
            <span>
              {' '}
              · Tỷ lệ lỗi <strong>{chartValue(failureRatePercent, '%')}</strong>
            </span>
          )}
          {latestFailedLabel && (
            <span className="text-destructive/90"> · Mới nhất: {latestFailedLabel}</span>
          )}
        </p>
      </div>
      <Link
        href={errorHref}
        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-destructive underline-offset-4 hover:underline"
      >
        Xem lỗi
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  )
}
