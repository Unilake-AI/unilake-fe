import type { ReactNode } from 'react'

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { EvidenceItem } from '@/types/ai'

import { EvidenceCards, EvidenceChart, EvidenceReferences } from './evidence-components'

vi.mock('recharts', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('recharts')
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 400, height: 200 }}>{children}</div>
    ),
  }
})

function ev(course: string, value: number): EvidenceItem {
  return {
    evidence_id: `ev-${course}`,
    dataset_key: 'gold.course_performance',
    dataset_id: 1,
    domain: 'academic',
    scope: 'department:1',
    gold_snapshot_id: 'm1',
    silver_snapshot_id: 'g1',
    recipe_version: 'v2',
    published_at: '2026-12-10T00:00:00Z',
    metric_key: 'course_performance',
    metric_value: value,
    counting_unit: 'enrollments',
    dimensions: { course_code: course, semester_code: 'HK1', academic_year: '2025-2026' },
    filters_applied: {},
    row_count: 2,
  }
}

describe('EvidenceCards & EvidenceChart', () => {
  it('dùng nhãn tiếng Việt và bỏ chỉ số chưa có tên nghiệp vụ', () => {
    render(
      <EvidenceCards
        businessImpact={{
          quantified_metrics: { result_items_count: 0, evidence_count: 12, weird_key: 3 },
          impact_known: true,
          scope_description: '',
        }}
      />
    )
    const cards = screen.getByTestId('evidence-cards')
    expect(cards).toHaveTextContent('Số mục được nêu')
    expect(cards).toHaveTextContent('Số nguồn số liệu đã dùng')
    expect(cards).not.toHaveTextContent('Result Items Count')
    expect(cards).not.toHaveTextContent('Weird')
  })

  it('biểu đồ ghi tên học phần trên trục, không ghi ngày công bố', () => {
    render(<EvidenceChart evidence={[ev('CS101', 26), ev('MA102', 24)]} />)
    const chart = screen.getByTestId('evidence-chart')
    expect(chart).toHaveTextContent('Lượt đăng ký theo học phần')
    expect(chart).not.toHaveTextContent('Đợt')
  })

  it('không vẽ biểu đồ khi các cột không phân biệt được', () => {
    const same = { ...ev('CS101', 26), dimensions: {} }
    render(<EvidenceChart evidence={[same, { ...same, evidence_id: 'x' }]} />)
    expect(screen.queryByTestId('evidence-chart')).not.toBeInTheDocument()
  })

  it('gom nguồn số liệu thành một dòng, không lặp và không lộ mã kỹ thuật', () => {
    const items = ['HP-1', 'HP-2', 'HP-3'].flatMap((c) => [
      ev(c, 26),
      { ...ev(c, 26), evidence_id: `dup-${c}` },
    ])
    render(<EvidenceReferences evidence={items} />)
    const refs = screen.getByTestId('evidence-references')
    expect(refs.querySelectorAll('li')).toHaveLength(1)
    expect(refs).toHaveTextContent(
      'Dữ liệu kết quả học phần, công bố ngày 10/12/2026 — 3 học phần: HP-1, HP-2, HP-3'
    )
    expect(refs).not.toHaveTextContent('gold.')
    expect(refs).not.toHaveTextContent('m1')
  })
})
