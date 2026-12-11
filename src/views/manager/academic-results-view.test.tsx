import type { ReactNode } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { CourseResultsResponse, ScoreBandItem } from '@/api/manager/analytics'

import { AcademicResultsView, buildScoreChart } from './academic-results-view'

import type { AxiosAdapter } from 'axios'

vi.mock('recharts', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('recharts')
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 600, height: 300 }}>{children}</div>
    ),
  }
})

const bands = (a: number, b: number, c: number, d: number, f: number): ScoreBandItem[] => [
  { key: 'A', label: '8,5-10 (A)', min_score: 8.5, count: a },
  { key: 'B', label: '7-8,4 (B)', min_score: 7, count: b },
  { key: 'C', label: '5,5-6,9 (C)', min_score: 5.5, count: c },
  { key: 'D', label: '4-5,4 (D)', min_score: 4, count: d },
  { key: 'F', label: 'Dưới 4 (F)', min_score: 0, count: f },
]

const PERIOD = { academic_year: '2026-2027', semester_code: 'HK1', label: 'HK1 · 2026-2027' }

const course = (code: string, name: string, graded: number, failed: number, pending = 0) => ({
  course_code: code,
  course_name: name,
  faculty_code: null,
  faculty_name: null,
  class_count: 2,
  total_enrollments: graded + pending,
  graded_count: graded,
  passed_count: graded - failed,
  failed_count: failed,
  pending_count: pending,
  failure_rate: graded ? (failed * 100) / graded : null,
  grade_completion_rate: (graded * 100) / (graded + pending),
  scored_count: graded,
  avg_total_score: failed ? 5.2 : 7.8,
})

const RESPONSE: CourseResultsResponse = {
  periods: [PERIOD],
  period: PERIOD,
  previous_period: null,
  alert_failure_rate: 25,
  completion_target: 90,
  published_at: '2026-12-10T08:00:00Z',
  summary: null,
  previous_summary: null,
  courses: [course('CS101', 'Lập trình', 40, 16, 10), course('CS102', 'Cơ sở dữ liệu', 40, 0)],
  classes: [
    {
      course_code: 'CS101',
      class_code: 'CS101-01',
      lecturer_code: 'GV1',
      lecturer_name: 'Nguyễn Văn An',
      graded_count: 20,
      failed_count: 14,
      pending_count: 10,
      failure_rate: 70,
      grade_completion_rate: 66.7,
      avg_final_score: 4.1,
    },
    {
      course_code: 'CS101',
      class_code: 'CS101-02',
      lecturer_code: 'GV2',
      lecturer_name: 'Trần Thị Bình',
      graded_count: 20,
      failed_count: 2,
      pending_count: 0,
      failure_rate: 10,
      grade_completion_rate: 100,
      avg_final_score: 7.2,
    },
  ],
  faculties: [],
  unmapped_course_count: 2,
  score_bands: bands(10, 30, 14, 8, 18),
  scored_count: 80,
  avg_total_score: 6.5,
}

describe('buildScoreChart', () => {
  it('cảnh báo khi điểm dồn vào một mức', () => {
    const chart = buildScoreChart(bands(0, 300, 0, 0, 0))!
    expect(chart.takeaway).toContain('100% lượt cùng nằm ở mức 7-8,4 (B)')
    expect(chart.takeaway).toContain('Không lượt nào dưới 4 điểm.')
    expect(chart.bars.map((b) => b.label)[0]).toBe('Dưới 4 (F)')
  })

  it('không có điểm thì không vẽ', () => {
    expect(buildScoreChart(bands(0, 0, 0, 0, 0))).toBeNull()
  })
})

describe('AcademicResultsView', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
  })

  it('trả lời 5 câu hỏi: phân bố điểm, học phần cần rà soát, lớp lệch, ai nợ điểm, theo khoa', async () => {
    http.defaults.adapter = ((config) =>
      Promise.resolve({
        data: RESPONSE,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })) as AxiosAdapter
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AcademicResultsView />
      </QueryClientProvider>
    )

    const kpis = await screen.findByRole('group', { name: 'Chỉ số kết quả học tập' })
    expect(within(kpis).getByText('80%')).toBeInTheDocument() // 64/80
    expect(within(kpis).getByText('còn 10 lượt chưa có điểm • mục tiêu 90%')).toBeInTheDocument()
    expect(within(kpis).getByText('6,5')).toBeInTheDocument() // (40*5.2 + 40*7.8)/80

    expect(screen.getByText(/18 lượt dưới 4 điểm/)).toBeInTheDocument()

    const failing = screen.getByTestId('failing-courses')
    expect(within(failing).getAllByRole('row')).toHaveLength(2)
    expect(within(failing).getByText('Lập trình (CS101)')).toBeInTheDocument()

    const classTable = screen.getByTestId('class-result-table')
    expect(within(classTable).getByText('Nguyễn Văn An')).toBeInTheDocument()
    expect(within(classTable).getByText('30%')).toBeInTheDocument()

    const pending = screen.getByTestId('pending-classes')
    expect(pending).toHaveTextContent('Nguyễn Văn An')
    expect(pending).toHaveTextContent('còn 10 lượt')

    expect(screen.getByText(/2\s+học phần chưa gắn vào chương trình đào tạo/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tải báo cáo PDF' })).toHaveAttribute(
      'href',
      '/manager/reports'
    )

    // Bảng "Tất cả học phần": bấm một học phần thì mở các lớp ngay bên dưới.
    const all = screen.getByTestId('all-courses-table')
    fireEvent.click(within(all).getByTestId('course-CS101'))
    const classRows = within(all).getByTestId('course-classes')
    expect(classRows).toHaveTextContent('CS101-01')
    expect(classRows).toHaveTextContent('Trần Thị Bình')
    expect(within(all).getByTestId('course-CS101')).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(within(failing).getByText('Lập trình (CS101)'))
    expect(screen.getByLabelText('Học phần so sánh')).toHaveValue('CS101')
    client.clear()
  })

  it('chưa học phần nào gắn khoa: vẽ theo khoa của sinh viên, không lọc học phần theo khoa', async () => {
    const byStudent = {
      ...RESPONSE,
      faculty_basis: 'student',
      faculties: [
        {
          faculty_code: 'CNTT',
          faculty_name: 'Khoa CNTT',
          course_count: 2,
          total_enrollments: 60,
          graded_count: 60,
          failed_count: 6,
          failure_rate: 10,
          courses_above_alert: 0,
        },
      ],
    }
    http.defaults.adapter = ((config) =>
      Promise.resolve({
        data: byStudent,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })) as AxiosAdapter
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AcademicResultsView />
      </QueryClientProvider>
    )
    expect(await screen.findByText('Tỷ lệ đạt theo khoa của sinh viên')).toBeInTheDocument()
    expect(screen.getByText(/tỷ lệ tính theo khoa của\s+sinh viên/)).toBeInTheDocument()
    expect(screen.queryByText(/học phần chưa gắn vào chương trình đào tạo/)).toBeNull()
    client.clear()
  })
})
