'use client'

import type { ReactNode } from 'react'

import { findKpi } from '@/api/shared/hr-dashboard'
import type { HrDashboard } from '@/api/shared/hr-dashboard'
import { HrKpiItem } from '@/components/charts/hr-kpi-item'
import { KpiStrip } from '@/components/page/kpi-strip'
import {
  Button,
  EmptyState,
  PageHeader,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { ManagerGate } from './report-parts'

/** Chỉ manager phụ trách phòng Nhân sự mới mở được các màn phân tích nhân sự. */
export function HrManagerPage({ children }: { children: ReactNode }) {
  return (
    <ManagerGate>
      {(context) =>
        context.domains.some((domain) => domain.domain === 'hr') ? (
          <div className="space-y-4">{children}</div>
        ) : (
          <EmptyState title="Bạn không có quyền truy cập phân hệ phòng ban này" />
        )
      }
    </ManagerGate>
  )
}

export function HrPageHeader({
  icon,
  title,
  description,
  dashboard,
  extra,
}: {
  icon: ReactNode
  title: string
  description: string
  dashboard?: HrDashboard
  extra?: ReactNode
}) {
  const freshness = dashboard?.meta.data_freshness
  return (
    <PageHeader
      icon={icon}
      title={title}
      description={
        <>
          {description}
          {dashboard?.meta.scope_note && (
            <span className="mt-1 block text-xs">{dashboard.meta.scope_note}</span>
          )}
        </>
      }
      actions={
        freshness || extra ? (
          <div className="flex flex-col items-end gap-1 text-xs text-muted-foreground">
            {extra}
            {freshness && <span>Cập nhật gần nhất: {formatDateTime(freshness)}</span>}
          </div>
        ) : undefined
      }
    />
  )
}

export function HrPagination({
  total,
  limit,
  offset,
  unit,
  onChange,
}: {
  total: number
  limit: number
  offset: number
  unit: string
  onChange: (offset: number) => void
}) {
  if (!total) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
      <span>
        {formatNumber(total)} {unit}
      </span>
      <div className="flex items-center gap-3">
        <span>
          {offset + 1}–{Math.min(offset + limit, total)} trên {formatNumber(total)}
        </span>
        {total > limit && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={!offset}
              onClick={() => onChange(Math.max(0, offset - limit))}
            >
              Trang trước
            </Button>
            <Button
              variant="outline"
              disabled={offset + limit >= total}
              onClick={() => onChange(offset + limit)}
            >
              Trang sau
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Trạng thái bắt đầu/lỗi dùng chung cho các truy vấn biểu đồ. */
export function chartState(query: {
  isPending: boolean
  isError: boolean
  isFetching: boolean
  refetch: () => unknown
}) {
  return {
    loading: query.isPending,
    onRetry: query.isError ? () => void query.refetch() : undefined,
    retrying: query.isFetching,
  }
}

/**
 * Tab "Tổng quan" và các tab phân tích chi tiết; tab chưa mở thì chưa gọi API
 * (nội dung tab ẩn không được dựng).
 */
export function HrTabs({ tabs }: { tabs: { value: string; label: string; content: ReactNode }[] }) {
  return (
    <Tabs defaultValue={tabs[0]?.value}>
      <TabsList className="h-10 w-full justify-start overflow-x-auto rounded-lg border bg-slate-100/70 p-1">
        {tabs.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value} className="text-xs font-semibold">
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((tab) => (
        <TabsContent key={tab.value} value={tab.value} className="space-y-4 pt-2">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  )
}

/** Một hàng KPI lấy theo `key` từ một phản hồi dashboard. */
export function KpiRow({
  keys,
  data,
  loading,
  label,
}: {
  keys: string[]
  data: HrDashboard | undefined
  loading: boolean
  label: string
}) {
  return (
    <KpiStrip columns={Math.min(Math.max(keys.length, 2), 5) as 2 | 3 | 4 | 5} label={label}>
      {keys.map((key) => (
        <HrKpiItem key={key} kpi={findKpi(data, key)} loading={loading} />
      ))}
    </KpiStrip>
  )
}
