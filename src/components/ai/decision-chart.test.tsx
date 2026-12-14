import type { ReactNode } from 'react'

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { DecisionChart } from '@/types/ai'

import { DecisionChartView, axisLabels, prefersColumns } from './decision-chart'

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

describe('chọn kiểu biểu đồ theo độ dài nhãn', () => {
  it('nhãn ngắn giữ cột đứng, tên khoa dài chuyển thanh ngang', () => {
    expect(prefersColumns('columns', ['A', 'B', 'C', 'D', 'F'])).toBe(true)
    expect(prefersColumns('columns', ['K26', 'K27', 'K28', 'K29', 'K30', 'K31', 'K32'])).toBe(true)
    const faculties = [
      'Khoa Công nghệ Thông tin',
      'Khoa Quan hệ Quốc tế & Quan hệ Công chúng',
      'Khoa Dược',
      'Trường Du lịch',
    ]
    expect(prefersColumns('columns', faculties)).toBe(false)
    expect(prefersColumns('bars', ['A', 'B'])).toBe(false)
  })

  it('bỏ tiền tố "Khoa " lặp lại và cắt tên quá dài', () => {
    const ticks = axisLabels(
      ['Khoa Công nghệ Thông tin', 'Khoa Quan hệ Quốc tế & Quan hệ Công chúng', 'Trường Du lịch'],
      24
    )
    expect(ticks.get('Khoa Công nghệ Thông tin')).toBe('Công nghệ Thông tin')
    expect(ticks.get('Khoa Quan hệ Quốc tế & Quan hệ Công chúng')).toBe('Quan hệ Quốc tế & Quan…')
    expect(ticks.get('Trường Du lịch')).toBe('Trường Du lịch')
    // Ít nhãn có tiền tố thì giữ nguyên.
    expect(axisLabels(['Khoa Dược', 'Lớp A', 'Lớp B'], 24).get('Khoa Dược')).toBe('Khoa Dược')
  })

  it('cột đứng với nhãn dài được vẽ thành thanh ngang (chiều cao theo số thanh)', () => {
    const chart: DecisionChart = {
      ...CHART,
      unit: 'sinh viên',
      references: [],
      bars: [
        { label: 'Khoa Công nghệ Thông tin', value: 1512, display: '1.512' },
        { label: 'Khoa Quản trị Kinh doanh', value: 1062, display: '1.062' },
        { label: 'Trường Du lịch', value: 958, display: '958' },
      ],
    }
    const plot = (c: DecisionChart) => {
      const { container, unmount } = render(<DecisionChartView variant="columns" chart={c} />)
      const height = (container.querySelector('figure > div') as HTMLElement).style.height
      unmount()
      return height
    }
    expect(plot(chart)).toBe('106px')
    const short = chart.bars.map((b, i) => ({ ...b, label: `K${28 + i}` }))
    expect(plot({ ...chart, bars: short })).toBe('240px')
  })
})
