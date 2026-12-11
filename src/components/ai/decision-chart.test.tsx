import type { ReactNode } from 'react'

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { DecisionChart } from '@/types/ai'

import { DecisionChartView } from './decision-chart'

vi.mock('recharts', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('recharts')
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 500, height: 200 }}>{children}</div>
    ),
  }
})

const CHART: DecisionChart = {
  title: 'Tỷ lệ sinh viên không đạt theo học phần (HK1 2025-2026)',
  takeaway: '1 học phần vượt ngưỡng cảnh báo 25% (cột đỏ) — đây là các học phần cần rà soát trước.',
  unit: '%',
  bars: [
    { label: 'CS101', value: 41.7, display: '41,7%', tone: 'danger' },
    { label: 'CS102', value: 12, display: '12%', tone: 'warning' },
    { label: 'CS201', value: 0, display: '0%', tone: 'normal' },
  ],
  references: [
    { label: 'Ngưỡng cảnh báo 25%', value: 25, tone: 'danger' },
    { label: 'Chung các học phần 26,9%', value: 26.9, tone: 'neutral' },
  ],
  legend: {
    danger: 'Vượt ngưỡng cảnh báo',
    warning: 'Có sinh viên không đạt, nên theo dõi',
    normal: 'Bình thường',
    focus: 'Không có cột nào',
  },
}

describe('DecisionChartView', () => {
  it('hiện tiêu đề, kết luận rút ra và chú thích màu, vạch ngưỡng', () => {
    render(<DecisionChartView chart={CHART} />)
    expect(screen.getByText(CHART.title)).toBeVisible()
    expect(screen.getByTestId('decision-chart-takeaway')).toHaveTextContent(
      'vượt ngưỡng cảnh báo 25%'
    )
    const legend = screen.getByTestId('decision-chart-legend')
    expect(legend).toHaveTextContent('Vượt ngưỡng cảnh báo')
    expect(legend).toHaveTextContent('Ngưỡng cảnh báo 25%')
    expect(legend).toHaveTextContent('Chung các học phần 26,9%')
    // Chú thích chỉ liệt kê màu có xuất hiện trong biểu đồ.
    expect(legend).not.toHaveTextContent('Không có cột nào')
  })

  it('không vẽ khi chỉ có một cột', () => {
    render(<DecisionChartView chart={{ ...CHART, bars: CHART.bars.slice(0, 1) }} />)
    expect(screen.queryByTestId('decision-chart')).not.toBeInTheDocument()
  })
})
