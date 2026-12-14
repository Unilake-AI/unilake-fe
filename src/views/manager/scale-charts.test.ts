import { expect, it } from 'vitest'

import { buildCohortChart, buildFacultyChart } from './academic-scale-analytics-view'

it('so sánh khóa mới nhất với khóa trước', () => {
  const chart = buildCohortChart([
    { key: '2025', label: '2025', value: 120 },
    { key: '2026', label: '2026', value: 90 },
  ])!
  expect(chart.takeaway).toBe('Khóa 2026 có 90 sinh viên, giảm 30 (25%) so với khóa 2025.')
  expect(chart.bars.at(-1)?.tone).toBe('warning')
  expect(buildCohortChart([])).toBeNull()
})

it('nêu khoa đông nhất và tỷ trọng', () => {
  const chart = buildFacultyChart([
    { key: 'KT', label: 'Khoa Kinh tế', value: 20 },
    { key: 'CNTT', label: 'Khoa CNTT', value: 80 },
  ])!
  expect(chart.takeaway).toContain('Khoa CNTT đông nhất với 80 sinh viên (80%)')
  expect(chart.bars[0]?.label).toBe('Khoa CNTT')
})
