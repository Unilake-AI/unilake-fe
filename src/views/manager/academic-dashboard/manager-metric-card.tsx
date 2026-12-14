'use client'

import type { ReactNode } from 'react'

import { Info } from 'lucide-react'

import type { ManagerMetricValue, MetricDefinitionRead } from '@/api/manager/analytics'
import { formatNumber } from '@/components/page/page-parts'

import { MetricAvailabilityState } from './metric-availability-state'

export function ManagerMetricCard({
  label,
  unitFallback,
  metric,
  definitionMeta,
  icon,
  supportingText,
}: {
  label: string
  unitFallback: string
  metric?: ManagerMetricValue
  definitionMeta?: MetricDefinitionRead
  icon: ReactNode
  supportingText?: string
}) {
  const status = metric?.availability_status ?? definitionMeta?.availability_status ?? 'UNSUPPORTED_API'
  const definition =
    metric?.business_definition || definitionMeta?.business_definition || metric?.note || definitionMeta?.note
  const unit = metric?.unit_label || definitionMeta?.unit_label || unitFallback
  const hasValue = status === 'AVAILABLE' && metric?.value != null

  return (
    <div
      className="shadow-xs flex h-full flex-col justify-between gap-2.5 rounded-[12px] border border-slate-200 bg-white p-4"
      title={definition ?? undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-semibold leading-snug text-slate-700">{label}</span>
        <span className="flex shrink-0 items-center gap-1.5 text-slate-400">
          {definition && (
            <span title={definition} aria-label={`Định nghĩa: ${definition}`}>
              <Info className="size-3.5 text-slate-400" aria-hidden="true" />
            </span>
          )}
          {icon}
        </span>
      </div>

      <div>
        {hasValue && metric ? (
          <div className="flex items-baseline gap-1.5">
            <strong className="text-[28px] font-bold tabular-nums leading-none text-[#172033]">
              {formatNumber(metric.value)}
            </strong>
            <span className="text-xs font-medium text-[#64748B]">{unit}</span>
          </div>
        ) : (
          <MetricAvailabilityState
            status={metric ? (metric.availability_status === 'AVAILABLE' ? 'NO_DATA' : metric.availability_status) : status}
            reason={definition}
            compact
          />
        )}
      </div>

      {supportingText && (
        <p className="text-[12px] leading-tight text-[#64748B]">{supportingText}</p>
      )}
    </div>
  )
}
