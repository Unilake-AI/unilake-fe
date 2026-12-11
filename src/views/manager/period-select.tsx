'use client'

import { filterControlClassName } from '@/components/page/filter-bar'

export interface PeriodOption {
  academic_year: string
  semester_code: string
  label: string
}

export const periodKey = (p: Pick<PeriodOption, 'academic_year' | 'semester_code'>) =>
  `${p.academic_year}|${p.semester_code}`

/**
 * Chọn học kỳ. Chỉ có một học kỳ thì hiện thành chữ "Học kỳ: HK1 · 2026-2027" (để người xem biết
 * số liệu thuộc kỳ nào) thay vì một ô chọn chỉ có một lựa chọn.
 */
export function PeriodSelect({
  periods,
  value,
  onChange,
  label = 'Học kỳ',
}: {
  periods: PeriodOption[]
  value: string
  onChange: (key: string) => void
  label?: string
}) {
  if (periods.length === 0) return null
  if (periods.length === 1)
    return (
      <span
        className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm text-slate-700"
        data-testid="period-fixed"
      >
        {label}: <span className="font-medium">{periods[0]!.label}</span>
      </span>
    )
  return (
    <select
      aria-label={label}
      className={filterControlClassName}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {periods.map((p) => (
        <option key={periodKey(p)} value={periodKey(p)}>
          {p.label}
        </option>
      ))}
    </select>
  )
}
