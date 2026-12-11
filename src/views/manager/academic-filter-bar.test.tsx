import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { FilterGroup } from '@/api/manager/analytics'

import { AcademicFilterBar, visibleGroups } from './academic-filter-bar'

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

const GROUPS: FilterGroup[] = [
  { key: 'academic_year', label: 'Năm học', options: [{ value: '2026-2027', label: '2026-2027' }] },
  {
    key: 'semester_code',
    label: 'Học kỳ',
    options: [{ value: 'HK1-2026-2027', label: 'HK1 · 2026-2027', count: 24 }],
  },
  {
    key: 'faculty_code',
    label: 'Khoa',
    options: [
      { value: 'CNTT', label: 'Khoa CNTT', count: 80, class_count: 0 },
      { value: 'KTQT', label: 'Khoa Kinh tế', count: 20, class_count: 0 },
      { value: 'KHSK', label: 'Khoa Sức khỏe', count: 0, class_count: 0 },
    ],
  },
  {
    key: 'major_code',
    label: 'Ngành',
    options: [
      { value: 'KTPM', label: 'Kỹ thuật phần mềm', count: 10, parent: 'CNTT' },
      { value: 'HTTT', label: 'Hệ thống thông tin', count: 10, parent: 'CNTT' },
      { value: 'MKT', label: 'Marketing', count: 10, parent: 'KTQT' },
      { value: 'YK', label: 'Y khoa', count: 0, parent: null },
    ],
  },
  {
    key: 'year_label',
    label: 'Khóa tuyển sinh',
    options: [{ value: '2026', label: '2026', count: 100 }],
  },
]
const KEYS = ['academic_year', 'semester_code', 'faculty_code', 'major_code', 'year_label']

describe('AcademicFilterBar', () => {
  it('ẩn lựa chọn không có dữ liệu, ô chỉ một lựa chọn, và năm học trùng học kỳ', () => {
    const shown = visibleGroups(GROUPS, KEYS, 'students', {})
    expect(shown.map((g) => g.group.key)).toEqual(['semester_code', 'faculty_code', 'major_code'])
    expect(shown[0]!.fixed).toBe(true)
    expect(shown[1]!.options.map((o) => o.value)).toEqual(['CNTT', 'KTQT'])
    expect(shown[2]!.options.map((o) => o.value)).toEqual(['KTPM', 'HTTT', 'MKT'])
  })

  it('chọn khoa thì chỉ còn ngành của khoa đó, đổi khoa thì bỏ ngành không thuộc khoa', () => {
    const onChange = vi.fn()
    render(
      <AcademicFilterBar
        groups={GROUPS}
        keys={KEYS}
        mode="students"
        values={{ faculty_code: 'CNTT', major_code: 'KTPM' }}
        onChange={onChange}
        onClear={vi.fn()}
      />
    )
    expect(screen.getByTestId('filter-fixed-semester_code')).toHaveTextContent('HK1 · 2026-2027')
    const major = screen.getByLabelText('Ngành')
    expect(major).toHaveTextContent('Kỹ thuật phần mềm (10 SV)')
    expect(major).not.toHaveTextContent('Marketing')
    expect(screen.getByLabelText('Khoa')).toHaveTextContent('Khoa CNTT (80 SV)')

    fireEvent.change(screen.getByLabelText('Khoa'), { target: { value: 'KTQT' } })
    expect(onChange).toHaveBeenCalledWith({ faculty_code: 'KTQT' })
  })

  it('trang theo lớp: khoa chưa xác định được lớp thì không cho lọc, nói rõ lý do', () => {
    render(
      <AcademicFilterBar
        groups={GROUPS}
        keys={['academic_year', 'semester_code', 'faculty_code']}
        mode="classes"
        values={{}}
        onChange={vi.fn()}
        onClear={vi.fn()}
      />
    )
    expect(screen.queryByLabelText('Khoa')).not.toBeInTheDocument()
    expect(screen.getByTestId('filter-faculty-unavailable')).toHaveTextContent(
      'học phần chưa được gắn vào khung chương trình'
    )
  })
})
