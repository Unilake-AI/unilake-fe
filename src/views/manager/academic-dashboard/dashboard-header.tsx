'use client'

import { useState } from 'react'

import Link from 'next/link'

import { Download, Filter, RefreshCw, SlidersHorizontal } from 'lucide-react'

import type { FilterGroup } from '@/api/manager/analytics'
import { filterControlClassName } from '@/components/page/filter-bar'
import { Button } from '@/components/page/page-parts'

const PRIMARY_FILTER_ORDER = ['academic_year', 'semester_code', 'faculty_code', 'major_code']

export function DashboardHeader({
  onRefresh,
  isRefreshing,
}: {
  onRefresh: () => void
  isRefreshing: boolean
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[24px] font-bold leading-tight tracking-tight text-[#172033]">
          Tổng quan đào tạo
        </h1>
        <p className="mt-0.5 text-[13px] text-[#64748B]">
          Toàn cảnh hoạt động đào tạo và các chỉ số quản lý trọng tâm.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="h-9 gap-1.5 border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw
            className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Làm mới
        </Button>
        <Link
          href="/manager/reports"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#BE123C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239]"
        >
          <Download className="size-3.5" aria-hidden="true" />
          Xuất báo cáo
        </Link>
      </div>
    </div>
  )
}

export function DashboardFilters({
  filterGroups,
  filters,
  onChangeFilter,
  onResetFilters,
}: {
  filterGroups: FilterGroup[]
  filters: Record<string, string>
  onChangeFilter: (key: string, value: string) => void
  onResetFilters: () => void
}) {
  const [showAdvanced, setShowAdvanced] = useState(false)

  if (filterGroups.length === 0) return null

  const primaryGroups = PRIMARY_FILTER_ORDER.map((key) =>
    filterGroups.find((g) => g.key === key)
  ).filter((g): g is FilterGroup => Boolean(g))

  const advancedGroups = filterGroups.filter((g) => !PRIMARY_FILTER_ORDER.includes(g.key))
  const hasActiveFilters = Object.keys(filters).length > 0

  return (
    <section
      aria-label="Bộ lọc đào tạo"
      className="shadow-xs space-y-2.5 rounded-[12px] border border-slate-200 bg-white px-4 py-3"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Filter className="size-3.5 text-[#64748B]" aria-hidden="true" />
          Bộ lọc:
        </span>

        {primaryGroups.map((group) => (
          <select
            key={group.key}
            aria-label={group.label}
            className={filterControlClassName}
            value={filters[group.key] ?? ''}
            onChange={(e) => onChangeFilter(group.key, e.target.value)}
          >
            <option value="">Tất cả {group.label.toLowerCase()}</option>
            {group.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label || opt.value}
              </option>
            ))}
          </select>
        ))}

        {advancedGroups.length > 0 && (
          <Button
            variant="outline"
            onClick={() => setShowAdvanced((v) => !v)}
            className="h-9 gap-1.5 text-xs"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Bộ lọc nâng cao
          </Button>
        )}

        {hasActiveFilters && (
          <Button variant="outline" onClick={onResetFilters} className="h-9 text-xs">
            Xóa lọc
          </Button>
        )}
      </div>

      {showAdvanced && advancedGroups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-2.5">
          {advancedGroups.map((group) => (
            <label key={group.key} className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-medium">{group.label}:</span>
              <select
                aria-label={group.label}
                className={filterControlClassName}
                value={filters[group.key] ?? ''}
                onChange={(e) => onChangeFilter(group.key, e.target.value)}
              >
                <option value="">Tất cả</option>
                {group.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label || opt.value}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
    </section>
  )
}
