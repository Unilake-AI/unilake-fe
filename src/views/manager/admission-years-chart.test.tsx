import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import {
  AdmissionYearsCard,
  calendarDay,
  chartAxis,
  dayLabel,
  monthLabel,
  sameDateComparison,
  seasonRows,
  yearStyles,
} from './admission-years-chart'

const years = [
  {
    year_label: '2024-2025',
    first_application: '2024-04-15',
    applications: 140,
    decided: 140,
    admitted: 82,
    confirmed: 64,
    declined: 18,
  },
  {
    year_label: '2025-2026',
    first_application: '2025-04-20',
    applications: 175,
    decided: 175,
    admitted: 104,
    confirmed: 83,
    declined: 21,
  },
  {
    year_label: '2026-2027',
    first_application: '2026-06-15',
    applications: 20,
    decided: 0,
    admitted: 0,
    confirmed: 0,
  },
]
const season = [
  {
    year_label: '2025-2026',
    points: [
      { day: 0, applied_on: '2025-04-20', cumulative: 10 },
      { day: 50, applied_on: '2025-06-09', cumulative: 80 },
      { day: 60, applied_on: '2025-06-19', cumulative: 120 },
    ],
  },
  { year_label: '2026-2027', points: [{ day: 0, applied_on: '2026-06-15', cumulative: 20 }] },
]

it('đặt các năm chung lịch ngày/tháng', () => {
  expect(dayLabel(calendarDay('2026-06-15'))).toBe('15/06')
  expect(calendarDay('2025-06-15')).toBe(calendarDay('2026-06-15'))
  const rows = seasonRows(season)
  expect(rows.map((r) => r.label)).toEqual(['20/04', '09/06', '15/06', '19/06'])
  // 15/06 năm trước: giữ giá trị cộng dồn gần nhất (80); năm nay chỉ có một điểm.
  expect(rows[2]).toMatchObject({ '2025-2026': 80, '2026-2027': 20 })
  expect(rows[0]).toMatchObject({ '2026-2027': null })
})

it('so năm đang xem với cùng ngày năm trước', () => {
  expect(sameDateComparison(season, years, '2026-2027')).toBe(
    'Đến 15/06, năm 2026-2027 có 20 hồ sơ; cùng ngày năm 2025-2026 đã có 80 hồ sơ, kém 75% (cả mùa năm đó: 175).'
  )
  expect(sameDateComparison(season, years, '2024-2025')).toBeNull()
  expect(yearStyles(['2024-2025', '2025-2026', '2026-2027'], '2026-2027')).toEqual({
    '2026-2027': { color: '#BE123C' },
    '2025-2026': { color: '#0F766E', dash: '6 3' },
    '2024-2025': { color: '#A16207', dash: '2 3' },
  })
})

it('trục đứng làm tròn, trục ngang theo tháng', () => {
  const rows = seasonRows(season)
  const axis = chartAxis(rows, 175)
  expect(axis.yTicks).toEqual([0, 50, 100, 150, 200])
  expect(axis.monthTicks.map(monthLabel)).toEqual(['Th 5', 'Th 6'])
})

it('hiện thẻ kết quả từng năm, năm mới nhất trước', () => {
  render(<AdmissionYearsCard years={years} series={season} selected="2026-2027" />)
  const cards = screen.getAllByTestId('year-summary')
  expect(cards.map((card) => card.textContent)).toEqual([
    'Năm 2026-202720hồ sơTrúng tuyển0—Nhập học0—Từ chối0',
    'Năm 2025-2026175hồ sơTrúng tuyển10459,4%Nhập học8379,8%Từ chối21',
    'Năm 2024-2025140hồ sơTrúng tuyển8258,6%Nhập học6478%Từ chối18',
  ])
  expect(screen.getByText('đang xem')).toBeInTheDocument()
})
