import { describe, expect, it } from 'vitest'

import { chartValue, orderedPeriods, periodOrder } from './chart-format'

describe('dashboard chart values', () => {
  it('preserves zero and formats Vietnamese values separately from unavailable data', () => {
    expect(chartValue(0, 'bản ghi')).toBe('0 bản ghi')
    expect(chartValue(1250.5, 'bản ghi')).toBe('1.250,5 bản ghi')
    expect(chartValue(12.5, '%')).toBe('12,5%')
    expect(chartValue(null, '%')).toBe('—')
    expect(chartValue(Infinity, 'bản ghi')).toBe('—')
  })

  it('orders dated rows without creating or changing observations', () => {
    const rows = [
      { period: '02/01/2026', value: 0 },
      { period: '2025-12-31', value: 18 },
      { period: '2026-01-01', value: null },
    ]

    expect(orderedPeriods(rows, (row) => row.period)).toEqual([rows[1], rows[2], rows[0]])
    expect(rows[0]?.value).toBe(0)
    expect(orderedPeriods(['2026-W02', '2026-W01'], (period) => period)).toEqual([
      '2026-W01',
      '2026-W02',
    ])
  })

  it('rejects unknown, impossible and duplicate periods for table fallback', () => {
    expect(periodOrder('2026-02-29')).toBeNull()
    expect(periodOrder('2025-W53')).toBeNull()
    expect(orderedPeriods(['Chờ xử lý', '2026-01'], (period) => period)).toBeNull()
    expect(orderedPeriods(['2026-01-01', '01/01/2026'], (period) => period)).toBeNull()
  })
})
