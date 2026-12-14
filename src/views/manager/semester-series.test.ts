import { describe, expect, it } from 'vitest'

import { semesterSeries } from './semester-series'

describe('semesterSeries', () => {
  it('orders semesters within and across academic years and retains the count', () => {
    const result = semesterSeries([
      { key: 'HK1-2526', label: 'HK1', value: 12, extra: { academic_year: '2025-2026' } },
      { key: 'HKHE-2425', label: 'HK Hè', value: 0, extra: { academic_year: '2024-2025' } },
      { key: 'HK2-2425', label: 'HK2', value: 3, extra: { academic_year: '2024-2025' } },
    ])

    expect(result.chronological).toBe(true)
    expect(result.points.map(({ label, value }) => [label, value])).toEqual([
      ['HK2 · 2024-2025', 3],
      ['HK Hè · 2024-2025', 0],
      ['HK1 · 2025-2026', 12],
    ])
  })

  it('leaves ambiguous or repeated periods available for categorical comparison', () => {
    const first = { key: 'HK1', label: 'HK1', value: 4, extra: { academic_year: '2025-2026' } }
    expect(semesterSeries([first, { key: 'KHAC', label: 'Khác', value: 7 }]).chronological).toBe(
      false
    )
    expect(semesterSeries([first, { ...first, value: 7 }]).chronological).toBe(false)
  })
})
