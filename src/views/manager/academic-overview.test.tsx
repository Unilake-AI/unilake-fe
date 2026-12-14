import type { ReactNode } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { CourseResultsResponse } from '@/api/manager/analytics'

import { AcademicOverview } from './academic-overview'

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

const PERIODS = [
  { academic_year: '2025-2026', semester_code: 'HK2', label: 'HK2 · 2025-2026' },
  { academic_year: '2025-2026', semester_code: 'HK1', label: 'HK1 · 2025-2026' },
]

const WITH_FAILURES: CourseResultsResponse = {
  periods: PERIODS,
  period: PERIODS[0]!,
  previous_period: PERIODS[1]!,
  alert_failure_rate: 25,
  completion_target: 90,
  published_at: '2026-12-10T08:00:00Z',
  summary: {
    course_count: 3,
    total_enrollments: 100,
    graded_count: 90,
    failed_count: 18,
    pending_count: 10,
    failure_rate: 20,
    grade_completion_rate: 90,
    courses_above_alert: 1,
    courses_below_completion_target: 1,
  },
  previous_summary: {
    course_count: 3,
    total_enrollments: 100,
    graded_count: 100,
    failed_count: 15,
    pending_count: 0,
    failure_rate: 15,
    grade_completion_rate: 100,
    courses_above_alert: 0,
    courses_below_completion_target: 0,
  },
  courses: [
    {
      course_code: 'CS101',
      course_name: 'Nhập môn lập trình',
      faculty_code: 'CNTT',
      faculty_name: 'Khoa Công nghệ',
      class_count: 2,
      total_enrollments: 40,
      graded_count: 40,
      passed_count: 26,
      failed_count: 14,
      pending_count: 0,
      failure_rate: 35,
      grade_completion_rate: 100,
      avg_midterm_score: 6.5,
      avg_final_score: 4.2,
    },
    {
      course_code: 'CS102',
      course_name: 'Cơ sở dữ liệu',
      faculty_code: 'CNTT',
      faculty_name: 'Khoa Công nghệ',
      class_count: 1,
      total_enrollments: 30,
      graded_count: 20,
      passed_count: 16,
      failed_count: 4,
      pending_count: 10,
      failure_rate: 20,
      grade_completion_rate: 66.7,
    },
    {
      course_code: 'CS103',
      course_name: 'Mạng máy tính',
      faculty_code: 'KT',
      faculty_name: 'Khoa Kinh tế',
      class_count: 1,
      total_enrollments: 30,
      graded_count: 30,
      passed_count: 30,
      failed_count: 0,
      pending_count: 0,
      failure_rate: 0,
      grade_completion_rate: 100,
    },
  ],
  faculties: [
    {
      faculty_code: 'CNTT',
      faculty_name: 'Khoa Công nghệ',
      course_count: 2,
      total_enrollments: 70,
      graded_count: 60,
      failed_count: 18,
      failure_rate: 30,
      courses_above_alert: 1,
    },
    {
      faculty_code: 'KT',
      faculty_name: 'Khoa Kinh tế',
      course_count: 1,
      total_enrollments: 30,
      graded_count: 30,
      failed_count: 0,
      failure_rate: 0,
      courses_above_alert: 0,
    },
  ],
  unmapped_course_count: 0,
  classes: [
    {
      course_code: 'CS101',
      class_code: 'CS101-01',
      lecturer_code: 'GV01',
      graded_count: 20,
      failed_count: 12,
      pending_count: 0,
      failure_rate: 60,
      grade_completion_rate: 100,
    },
    {
      course_code: 'CS101',
      class_code: 'CS101-02',
      lecturer_code: 'GV02',
      graded_count: 20,
      failed_count: 2,
      pending_count: 0,
      failure_rate: 10,
      grade_completion_rate: 100,
    },
  ],
}

function render_(results: CourseResultsResponse, issues = 2) {
  const adapter: AxiosAdapter = (config) => {
    const map: Record<string, unknown> = {
      '/manager/academic/course-results': results,
      '/manager/dashboard': {
        domain: 'academic',
        filters: [],
        charts: [],
        metrics: [
          { metric_key: 'active_students', value: 250, availability_status: 'AVAILABLE' },
          { metric_key: 'total_classes', value: 24, availability_status: 'AVAILABLE' },
        ],
      },
      '/manager/quality/datasets': { items: [], total: 0, note: '' },
      '/manager/issues/stats': { assigned: issues, pending_verification: 0, verified: 0 },
    }
    return Promise.resolve({
      data: map[config.url ?? ''],
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    })
  }
  http.defaults.adapter = adapter
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <AcademicOverview />
    </QueryClientProvider>
  )
  return client
}

describe('AcademicOverview', () => {
  const originalAdapter = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = originalAdapter
  })

  it('mỗi khối trả lời một câu hỏi, số liệu có mốc so sánh', async () => {
    const client = render_(WITH_FAILURES)
    try {
      const kpis = await screen.findByRole('group', { name: 'Chỉ số chính' })
      // Mỗi ô: con số + đơn vị, trạng thái, và dòng giải thích so với gì.
      expect(kpis).toHaveTextContent('Tỷ lệ đạt80%▼ 5 điểm so với HK1 · 2025-2026')
      expect(kpis).toHaveTextContent('Học phần cần rà soát1trên 3 học phần • đạt dưới 75%')
      expect(kpis).toHaveTextContent('Học phần mở trong kỳ3100 lượt đăng ký')
      expect(kpis).toHaveTextContent('Tiến độ nhập điểm90%còn 10 lượt chưa có điểm • mục tiêu 90%')
      expect(await screen.findByText('250')).toBeInTheDocument()

      // Phân bố theo mức đạt + chỉ liệt kê học phần có sinh viên không đạt.
      expect(
        screen.getByText('1/3 học phần có tỷ lệ đạt dưới 75% — cần rà soát trước.')
      ).toBeVisible()
      const attention = screen.getByTestId('attention-list')
      expect(
        within(attention)
          .getAllByRole('button')
          .map((b) => b.textContent)
      ).toEqual(['Nhập môn lập trình (CS101)65% · 14 trượt', 'Cơ sở dữ liệu (CS102)80% · 4 trượt'])

      const todo = screen.getByTestId('todo-list')
      expect(
        within(todo).getByText('Học phần có tỷ lệ đạt dưới 75%').closest('a')
      ).toHaveTextContent('1 học phần')
      expect(within(todo).getByText('Bộ dữ liệu có lỗi chất lượng').closest('a')).toHaveTextContent(
        'Không có'
      )

      expect(
        screen.getByText(
          'Khoa Công nghệ thấp nhất với 70%. Bấm vào một khoa để xem học phần của khoa đó.'
        )
      ).toBeVisible()
      // Mặc định xem theo lớp học phần có tỷ lệ đạt thấp nhất.
      expect(
        screen.getByText(
          'Lớp CS101-01 thấp hơn hẳn các lớp khác (40% so với 90%): nên xem cách dạy, cách chấm của lớp này trước.'
        )
      ).toBeVisible()
      fireEvent.click(within(attention).getByText('Cơ sở dữ liệu (CS102)'))
      expect(screen.getByText('Chưa có số liệu theo lớp cho học phần này.')).toBeVisible()

      expect(screen.getByTestId('completion-list')).toHaveTextContent('66,7% · thiếu 10 lượt')
      expect(screen.getByTestId('component-table')).toHaveTextContent('▼ 2,3')

      // Lọc theo khoa ở bảng: các khối học phần chỉ xét khoa đó.
      fireEvent.change(screen.getByLabelText('Lọc theo khoa'), { target: { value: 'KT' } })
      expect(screen.getByTestId('faculty-filter')).toHaveTextContent('Khoa Kinh tế')
      expect(
        screen.getByText('Cả 1 học phần đều đạt 100% — chưa có học phần nào cần rà soát.')
      ).toBeVisible()
      expect(screen.getByTestId('all-courses-table').querySelectorAll('tbody tr')).toHaveLength(1)
      fireEvent.click(screen.getByLabelText('Bỏ lọc khoa'))
      expect(screen.queryByTestId('faculty-filter')).not.toBeInTheDocument()

      fireEvent.change(screen.getByLabelText('Tìm học phần'), { target: { value: 'mạng' } })
      expect(screen.getByTestId('all-courses-table')).toHaveTextContent('Mạng máy tính (CS103)')
      expect(screen.getByTestId('all-courses-table').querySelectorAll('tbody tr')).toHaveLength(1)
    } finally {
      client.clear()
    }
  })

  it('nhiều học phần: mỗi khối chỉ nêu 10 mục, nói rõ còn bao nhiêu, bảng có phân trang', async () => {
    const many = Array.from({ length: 25 }, (_, i) => ({
      ...WITH_FAILURES.courses[1]!,
      course_code: `HP${String(i + 1).padStart(3, '0')}`,
      course_name: `Học phần ${i + 1}`,
      failed_count: i + 1,
      graded_count: 40,
      pending_count: 0,
      grade_completion_rate: 100,
    }))
    const client = render_({
      ...WITH_FAILURES,
      courses: many,
      classes: [],
      summary: { ...WITH_FAILURES.summary!, course_count: 25 },
    })
    try {
      const attention = await screen.findByTestId('attention-list')
      expect(within(attention).getAllByRole('button')).toHaveLength(10)
      expect(screen.getByText(/và 15 học phần khác/)).toBeVisible()
      expect(screen.getByText('1–20 / 25 học phần')).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: 'Sau' }))
      expect(screen.getByText('21–25 / 25 học phần')).toBeVisible()
    } finally {
      client.clear()
    }
  })

  it('không có vấn đề thì biểu đồ vẫn hiện, kèm câu kết luận tin tốt', async () => {
    const allPass: CourseResultsResponse = {
      ...WITH_FAILURES,
      previous_period: null,
      previous_summary: null,
      faculties: [],
      summary: {
        ...WITH_FAILURES.summary!,
        failed_count: 0,
        failure_rate: 0,
        pending_count: 0,
        graded_count: 100,
        grade_completion_rate: 100,
        courses_above_alert: 0,
        courses_below_completion_target: 0,
      },
      courses: WITH_FAILURES.courses.map((c) => ({
        ...c,
        failed_count: 0,
        failure_rate: 0,
        pending_count: 0,
        grade_completion_rate: 100,
        avg_midterm_score: null,
        avg_final_score: null,
      })),
      classes: WITH_FAILURES.classes.map((c) => ({ ...c, failed_count: 0, failure_rate: 0 })),
    }
    const client = render_(allPass, 0)
    try {
      expect(
        await screen.findByText('Cả 3 học phần đều đạt 100% — chưa có học phần nào cần rà soát.')
      ).toBeVisible()
      expect(screen.getAllByTestId('decision-chart').length).toBeGreaterThanOrEqual(3)
      expect(screen.getByTestId('attention-clear')).toBeVisible()
      expect(await screen.findByTestId('todo-clear')).toBeVisible()
      expect(screen.getByText('Cả 2 lớp đều đạt 100%.')).toBeVisible()
      expect(screen.getByTestId('grades-complete')).toHaveTextContent(
        'Cả 3 học phần đã nhập đủ điểm.'
      )
      expect(screen.getByText(/chưa được gắn với khoa/)).toBeVisible()
      expect(screen.getByText(/chưa có điểm giữa kỳ và cuối kỳ/)).toBeVisible()
      expect(screen.getByRole('group', { name: 'Chỉ số chính' })).toHaveTextContent(
        'Học phần cần rà soát0trên 3 học phần • đạt dưới 75%'
      )
      expect(screen.getByRole('group', { name: 'Chỉ số chính' })).toHaveTextContent(
        'Tỷ lệ đạt100%100/100 lượt đạt'
      )
    } finally {
      client.clear()
    }
  })
})
