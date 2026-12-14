'use client'

/**
 * Thanh lọc dùng chung cho các trang Đào tạo lấy bộ lọc từ dashboard (Quy mô, Tổ chức giảng dạy).
 *
 * Nguyên tắc: chỉ đưa ra lựa chọn mà chọn vào có dữ liệu.
 * - Học kỳ đã chứa năm học ("HK1 · 2026-2027") nên ẩn ô "Năm học" khi có ô Học kỳ.
 * - Chỉ có một học kỳ/năm học thì hiện thành chữ (không cần chọn), không hiện ô chọn một lựa chọn.
 * - Khoa, Ngành, Khóa chỉ hiện lựa chọn có sinh viên (`mode="students"`), hoặc khoa có lớp học
 *   phần (`mode="classes"`). Còn một lựa chọn hoặc không còn thì ẩn ô đó.
 * - Đã chọn Khoa thì ô Ngành chỉ còn ngành của khoa đó; đổi khoa thì bỏ ngành không thuộc khoa.
 * - Mỗi lựa chọn ghi kèm số lượng để biết trước chọn vào được bao nhiêu.
 */

import Link from 'next/link'

import type { FilterGroup, FilterOption } from '@/api/manager/analytics'
import { filterControlClassName } from '@/components/page/filter-bar'
import { Button } from '@/components/page/page-parts'

export type FilterMode = 'students' | 'classes'

const PERIOD_KEYS = new Set(['academic_year', 'semester_code'])

function usable(group: FilterGroup, mode: FilterMode, values: Record<string, string>) {
  return group.options.filter((o) => {
    if (group.key === 'faculty_code') {
      const n = mode === 'classes' ? o.class_count : o.count
      return n == null || n > 0
    }
    if (group.key === 'major_code') {
      if (o.count != null && o.count === 0) return false
      return !values.faculty_code || o.parent == null || o.parent === values.faculty_code
    }
    if (group.key === 'year_label') return o.count == null || o.count > 0
    return true
  })
}

function optionText(group: FilterGroup, o: FilterOption, mode: FilterMode): string {
  const label = o.label || o.value
  const n = group.key === 'faculty_code' && mode === 'classes' ? o.class_count : o.count
  if (n == null) return label
  const unit = group.key === 'semester_code' || mode === 'classes' ? 'lớp' : 'SV'
  return `${label} (${n.toLocaleString('vi-VN')} ${unit})`
}

/** Các ô sẽ hiện và lựa chọn của từng ô, theo nguyên tắc ở đầu file. */
export function visibleGroups(
  groups: FilterGroup[],
  keys: string[],
  mode: FilterMode,
  values: Record<string, string>
): { group: FilterGroup; options: FilterOption[]; fixed: boolean }[] {
  const picked = keys
    .map((k) => groups.find((g) => g.key === k))
    .filter((g): g is FilterGroup => Boolean(g))
  const hasSemester = picked.some((g) => g.key === 'semester_code')
  return picked
    .filter((g) => !(g.key === 'academic_year' && hasSemester))
    .map((group) => {
      const options = usable(group, mode, values)
      // Học kỳ / năm học chỉ có một: vẫn hiện để người xem biết số liệu thuộc kỳ nào.
      const fixed = PERIOD_KEYS.has(group.key) && options.length === 1
      return { group, options, fixed }
    })
    .filter(
      ({ options, fixed, group }) => fixed || options.length > 1 || Boolean(values[group.key])
    )
}

export function AcademicFilterBar({
  groups,
  keys,
  mode,
  values,
  onChange,
  onClear,
  note,
}: {
  groups: FilterGroup[]
  keys: string[]
  mode: FilterMode
  values: Record<string, string>
  onChange: (next: Record<string, string>) => void
  onClear: () => void
  note?: string
}) {
  const shown = visibleGroups(groups, keys, mode, values)
  const faculty = groups.find((g) => g.key === 'faculty_code')
  // Trang theo lớp mà không khoa nào xác định được lớp: nói rõ lý do thay vì để ô lọc ra 0 lớp.
  const noClassFaculty =
    mode === 'classes' &&
    keys.includes('faculty_code') &&
    faculty != null &&
    faculty.options.length > 0 &&
    faculty.options.every((o) => o.class_count === 0)
  const hasValues = Object.keys(values).length > 0

  function change(key: string, value: string) {
    const next = { ...values }
    if (value) next[key] = value
    else delete next[key]
    if (key === 'faculty_code' && next.major_code) {
      const major = groups
        .find((g) => g.key === 'major_code')
        ?.options.find((o) => o.value === next.major_code)
      if (value && major?.parent && major.parent !== value) delete next.major_code
    }
    onChange(next)
  }

  if (shown.length === 0 && !noClassFaculty) return null
  return (
    <div
      className="space-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3"
      data-testid="academic-filter-bar"
    >
      <div className="flex flex-wrap items-center gap-2">
        {shown.map(({ group, options, fixed }) =>
          fixed ? (
            <span
              key={group.key}
              className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm text-slate-700"
              data-testid={`filter-fixed-${group.key}`}
            >
              {group.label}:{' '}
              <span className="font-medium">{options[0]!.label || options[0]!.value}</span>
            </span>
          ) : (
            <select
              key={group.key}
              aria-label={group.label}
              className={filterControlClassName}
              value={values[group.key] ?? ''}
              onChange={(e) => change(group.key, e.target.value)}
            >
              <option value="">Tất cả {group.label.toLowerCase()}</option>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {optionText(group, o, mode)}
                </option>
              ))}
            </select>
          )
        )}
        {hasValues && (
          <Button variant="outline" onClick={onClear}>
            Xóa bộ lọc
          </Button>
        )}
      </div>
      {noClassFaculty && (
        <p className="text-xs text-slate-500" data-testid="filter-faculty-unavailable">
          Chưa lọc lớp theo khoa được vì học phần chưa được gắn vào khung chương trình.{' '}
          <Link
            href="/manager/supervision?tab=checks"
            className="font-medium text-[#BE123C] hover:underline"
          >
            Xem chỗ thiếu
          </Link>
        </p>
      )}
      {note && <p className="text-[11px] text-slate-500">{note}</p>}
    </div>
  )
}
