import type { ReactNode } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { CurriculumProgramItem, CurriculumResponse } from '@/api/manager/analytics'

import { AcademicCurriculumView, buildProgramChart, degreeLabel } from './academic-curriculum-view'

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

const program = (
  code: string,
  name: string,
  faculty: string,
  students: number,
  courses = 0
): CurriculumProgramItem => ({
  program_code: code,
  program_name: name,
  major_name: name,
  faculty_name: faculty,
  degree_level: 'Bachelor',
  duration_years: 4,
  status: 'ACTIVE',
  curriculum_count: 1,
  current_curriculum: '2026',
  course_count: courses,
  required_course_count: courses,
  total_credits: courses * 3,
  student_count: students,
  active_student_count: students,
})

const RESPONSE: CurriculumResponse = {
  summary: {
    program_count: 3,
    active_program_count: 3,
    programs_with_students: 2,
    curriculum_count: 3,
    curricula_without_courses: 2,
    course_count: 12,
    courses_without_curriculum: 12,
    student_count: 30,
  },
  programs: [
    program('CT1', 'Công nghệ thông tin', 'Khoa CNTT', 20, 40),
    program('CT2', 'Kế toán', 'Khoa Kinh tế', 10),
    program('CT3', 'Y khoa', 'Khoa Y', 0),
  ],
}

describe('buildProgramChart', () => {
  it('nói rõ khi các chương trình đông bằng nhau và số chương trình chưa có sinh viên', () => {
    const chart = buildProgramChart([
      program('A', 'A', 'K', 10),
      program('B', 'B', 'K', 10),
      program('C', 'C', 'K', 0),
    ])!
    expect(chart.takeaway).toBe(
      '2 chương trình có sinh viên, mỗi chương trình 10 sinh viên. 1/3 chương trình chưa có sinh viên nào.'
    )
    expect(chart.bars).toHaveLength(2)
  })

  it('đổi bậc học sang tiếng Việt', () => {
    expect(degreeLabel('Bachelor')).toBe('Đại học')
    expect(degreeLabel(null)).toBe('—')
  })
})

describe('AcademicCurriculumView', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
  })

  it('hiện chỉ số, cảnh báo khung thiếu học phần và bảng chương trình có lọc', async () => {
    http.defaults.adapter = ((config) =>
      Promise.resolve({
        data: RESPONSE,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })) as AxiosAdapter
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AcademicCurriculumView />
      </QueryClientProvider>
    )
    const kpis = await screen.findByRole('group', { name: 'Chỉ số chương trình đào tạo' })
    expect(within(kpis).getByText('2 khung chưa có học phần nào')).toBeInTheDocument()
    expect(within(kpis).getByText('12 học phần chưa thuộc khung nào')).toBeInTheDocument()
    expect(screen.getByTestId('curriculum-gap')).toHaveTextContent(
      '2/3 khung chương trình chưa có học phần'
    )

    const table = screen.getByTestId('programs-table')
    expect(within(table).getAllByRole('row')).toHaveLength(4)
    expect(within(table).getByText('(40 bắt buộc)')).toBeInTheDocument()
    expect(within(table).getAllByText('Đại học · 4 năm')).toHaveLength(3)

    fireEvent.click(screen.getByLabelText('Chỉ chương trình có sinh viên'))
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    fireEvent.change(screen.getByLabelText('Tìm chương trình'), { target: { value: 'kế' } })
    expect(within(table).getAllByRole('row')).toHaveLength(2)
  })
})
