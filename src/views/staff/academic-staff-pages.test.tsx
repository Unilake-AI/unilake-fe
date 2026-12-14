import type { ReactNode } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/api/http'
import type { SectionSummary } from '@/api/staff/academic-teaching'

import { AcademicCurriculumView } from './academic-curriculum-view'
import { AcademicGradesView, gradeConclusion } from './academic-grades-view'
import { sectionIssues, teachingConclusion } from './academic-teaching-view'

import type { InternalAxiosRequestConfig } from 'axios'

const CONTEXT = {
  user_id: 4,
  username: 'duc',
  roles: ['ACADEMIC_STAFF'],
  domains: [{ domain: 'academic', name: 'Đào tạo' }],
  default_domain: 'academic',
  departments: [{ department_id: 3, department_code: 'PDT', department_name: 'Phòng Đào tạo' }],
  can_upload: true,
  can_resolve_issues: true,
  can_manage_silver: false,
  needs_department_assignment: false,
  accepted_extensions: ['.xlsx'],
  max_file_bytes: 1,
  max_records: 1,
  note: '',
}

const letters = (b: number, f = 0) => ({ A: 0, B: b, C: 0, D: 0, F: f })
const stats = (enrolled: number, graded: number, b: number, f = 0) => ({
  enrolled,
  graded,
  missing_midterm: 0,
  missing_final: enrolled - graded,
  failing: f,
  average: 7,
  letters: letters(b, f),
})

const GRADES = {
  semester_code: null,
  semesters: ['HK1-2026-2027'],
  totals: stats(30, 28, 24, 4),
  courses: [
    {
      ...stats(20, 20, 20),
      course_code: 'HP-1',
      course_name: 'Nhập môn lập trình',
      classes: [{ ...stats(20, 20, 20), class_id: 1, class_code: 'L1', semester_code: 'HK1' }],
    },
    {
      ...stats(10, 8, 4, 4),
      course_code: 'HP-2',
      course_name: 'Cơ sở dữ liệu',
      classes: [{ ...stats(10, 8, 4, 4), class_id: 2, class_code: 'L2', semester_code: 'HK1' }],
    },
  ],
  gaps: [
    {
      key: 'missing_total',
      text: '2/30 lượt đăng ký chưa có điểm tổng kết.',
      action: 'Nạp bổ sung.',
      count: 2,
    },
  ],
  grades_dataset_id: 21,
}

const WORKBOARD = {
  domain: 'academic',
  conclusion: [],
  open_failures: [
    {
      job_id: 77,
      file_name: 'Academic_Diem_GK.xlsx',
      dataset_id: 21,
      dataset_name: 'Kết quả học tập',
      uploaded_by: 'duc',
      uploaded_at: null,
      error_code: null,
      error_text: 'Thiếu cột điểm',
      action: '',
      fallback_at: null,
    },
  ],
  issues: [],
  issues_assigned: 0,
  issues_waiting: 0,
  gaps: [],
  checks_total: 0,
  datasets: [],
  stale_datasets: 0,
}

const CURRICULUM = {
  programs: [
    {
      program_code: 'P1',
      program_name: 'Công nghệ thông tin',
      faculty_code: 'CNTT',
      faculty_name: 'Khoa CNTT',
      curricula: 1,
      courses: 10,
      credits: 30,
      students: 10,
    },
    {
      program_code: 'P2',
      program_name: 'Marketing',
      faculty_code: 'KTQT',
      faculty_name: 'Khoa KTQT',
      curricula: 1,
      courses: 0,
      credits: 0,
      students: 5,
    },
  ],
  faculties: 2,
  curricula: 2,
  programs_with_courses: 1,
  catalog_courses: 12,
  unused_courses: 2,
  outside_enrollments: 3,
  gaps: [
    {
      key: 'empty_curricula',
      text: '1/2 chương trình chưa có học phần nào trong khung.',
      action: 'Nạp tệp Khung chương trình.',
      count: 1,
    },
  ],
  curriculum_dataset_id: 9,
}

function respond(config: InternalAxiosRequestConfig, data: unknown) {
  return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
}

function mount(node: ReactNode, routes: Record<string, unknown>) {
  http.defaults.adapter = (config) => {
    const url = config.url ?? ''
    if (url === '/staff/context') return respond(config, CONTEXT)
    const hit = Object.entries(routes).find(([path]) => url.endsWith(path))
    return hit ? respond(config, hit[1]) : Promise.reject(new Error(`unexpected ${url}`))
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
  return client
}

describe('trang Kết quả học tập', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
  })

  it('hiện lỗi nạp tệp điểm, thiếu điểm, biểu đồ theo học phần và mở từng lớp', async () => {
    const client = mount(<AcademicGradesView />, {
      '/staff/academic/grades/summary': GRADES,
      '/staff/workboard/academic': WORKBOARD,
      '/classes/2/relations/enrollments': {
        items: [{ student_code: 'SV1', full_name: 'Bình' }],
        total: 1,
      },
      '/academic/grades': {
        items: [
          {
            student_code: 'SV1',
            class_code: 'L2',
            midterm_score: 2,
            final_score: 3,
            total_score: 2.5,
            letter_grade: 'F',
          },
        ],
        total: 1,
      },
    })
    const alerts = await screen.findByTestId('grade-alerts')
    expect(alerts).toHaveTextContent('Academic_Diem_GK.xlsx')
    expect(alerts).toHaveTextContent('2/30 lượt đăng ký chưa có điểm tổng kết')
    expect(within(alerts).getByRole('link', { name: 'Xem lỗi' })).toHaveAttribute(
      'href',
      '/staff/files/77?tab=errors'
    )
    expect(screen.getByRole('link', { name: 'Nạp bảng điểm' })).toHaveAttribute(
      'href',
      '/staff/upload?dataset_id=21'
    )

    const chart = screen.getByTestId('grade-chart')
    // Mặc định sắp xếp "Không đạt nhiều nhất": Cơ sở dữ liệu (50% không đạt) đứng trước.
    const rows = within(chart).getAllByTestId(/^course-row-/)
    expect(rows[0]).toHaveAttribute('data-testid', 'course-row-HP-2')
    expect(within(rows[0]!).getByRole('img')).toHaveAccessibleName('Cơ sở dữ liệu: B 50%, F 50%')
    expect(rows[0]).toHaveTextContent('50%')
    expect(rows[0]).toHaveTextContent('8/10')
    expect(within(chart).getByTestId('conclusion')).toHaveTextContent(
      'Tỉ lệ không đạt cao nhất: Cơ sở dữ liệu (50%'
    )

    fireEvent.click(rows[0]!)
    fireEvent.click(await within(chart).findByText('Lớp L2'))
    const table = await screen.findByTestId('class-grade-table')
    expect(table).toHaveTextContent('Bình')
    expect(table).toHaveTextContent('2,5')
    client.clear()
  })

  it('kết luận khi toàn bộ điểm cùng một mức', () => {
    const uniform = { ...GRADES, totals: stats(300, 300, 300) }
    expect(gradeConclusion(uniform).text).toBe(
      'Cả 2 học phần đều 100% điểm B; phân bố bất thường, kiểm tra lại tệp điểm.'
    )
  })
})

describe('trang Chương trình đào tạo', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
  })

  it('cảnh báo khung trống, lọc chương trình chưa có học phần', async () => {
    const client = mount(<AcademicCurriculumView />, {
      '/staff/academic/curriculum/summary': CURRICULUM,
    })
    expect(await screen.findByTestId('curriculum-alerts')).toHaveTextContent(
      '1/2 chương trình chưa có học phần'
    )
    expect(screen.getByRole('button', { name: 'Khung có học phần: 1/2' })).toBeInTheDocument()
    const chart = screen.getByTestId('program-chart')
    expect(within(chart).getByTestId('program-P2')).toHaveTextContent('Chưa có học phần')
    expect(within(chart).getByTestId('program-P1')).toHaveTextContent('30 tín chỉ')

    fireEvent.click(screen.getByRole('button', { name: 'Khung có học phần: 1/2' }))
    expect(within(chart).queryByTestId('program-P1')).toBeNull()
    expect(within(chart).getByTestId('program-P2')).toHaveAttribute(
      'href',
      '/staff/academic/curriculum/P2'
    )
    expect(within(chart).getByTestId('conclusion')).toHaveTextContent(
      '1/2 chương trình đã có học phần (30–30 tín chỉ)'
    )
    client.clear()
  })
})

describe('trang Tổ chức giảng dạy', () => {
  const section = (over: Partial<SectionSummary>): SectionSummary => ({
    class_id: 1,
    class_code: 'L1',
    course_id: 1,
    course_code: 'HP-1',
    course_name: 'Nhập môn',
    semester_id: 1,
    semester_code: 'HK1',
    academic_year: '2026-2027',
    class_status: 'Open',
    max_capacity: 40,
    room: 'A101',
    assignments: [
      {
        class_lecturer_id: 1,
        class_id: 1,
        lecturer_id: 1,
        full_name: 'GV',
        teaching_role: null,
        assigned_from: null,
        assigned_to: null,
      },
    ],
    enrollmentCount: 30,
    ...over,
  })

  it('nhận ra lớp chưa có phòng, chưa có giảng viên, ít đăng ký', () => {
    expect(sectionIssues(section({ room: null, enrollmentCount: 13 }))).toEqual({
      noroom: true,
      unassigned: false,
      low: true,
    })
    expect(sectionIssues(section({ assignments: [] })).unassigned).toBe(true)
  })

  it('viết câu kết luận', () => {
    expect(
      teachingConclusion(
        [section({ room: null, enrollmentCount: 13 }), section({ room: ' ', enrollmentCount: 12 })],
        1
      )
    ).toEqual({
      text: '1 học phần, 2 lớp đều có giảng viên; chưa lớp nào có phòng học; 2 lớp lấp dưới 50% chỗ.',
      bad: true,
    })
    expect(teachingConclusion([section({})], 1).text).toBe(
      '1 học phần, 1 lớp đều có giảng viên, có phòng và đủ đăng ký.'
    )
  })
})
