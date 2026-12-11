import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/api/http'

import { AcademicStructureView, statusLabel, studentParams } from './academic-structure-view'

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

const SUMMARY = {
  total: 100,
  active: 100,
  without_cohort: 100,
  faculties: [
    { value: 'CNTT', label: 'Khoa Công nghệ thông tin', count: 80, parent: null },
    { value: 'KTQT', label: 'Khoa Kinh tế và Quản trị', count: 20, parent: null },
  ],
  majors: [
    { value: 'M1', label: 'Công nghệ thông tin', count: 80, parent: 'CNTT' },
    { value: 'M2', label: 'Marketing', count: 20, parent: 'KTQT' },
  ],
  years: [{ value: '2026-2027', label: '2026-2027', count: 100, parent: null }],
  cohorts: [],
  statuses: [{ value: 'Active', label: 'Active', count: 100, parent: null }],
  gaps: [
    {
      key: 'no_cohort',
      text: '100/100 sinh viên chưa xếp lớp sinh hoạt; ảnh hưởng tới thống kê theo lớp.',
      action: 'Bổ sung cột Lớp sinh hoạt trong tệp Sinh viên rồi nạp lại.',
      count: 100,
    },
  ],
  students_dataset_id: 14,
}

const STUDENT = {
  student_id: 1,
  student_code: 'QA-SV0001',
  full_name: 'Trần Thanh Bình',
  student_status: 'Active',
  major_name: 'Công nghệ thông tin',
  faculty_name: 'Khoa Công nghệ thông tin',
  year_label: '2026-2027',
  cohort_code: null,
  program_name: 'Công nghệ thông tin',
  program_code: 'QA-CT001',
}

function respond(config: InternalAxiosRequestConfig, data: unknown) {
  return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
}

describe('AcademicStructureView (trang Sinh viên)', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
  })

  it('hiện cảnh báo, danh sách sinh viên ngay và lọc sinh viên chưa xếp lớp', async () => {
    const studentCalls: Record<string, unknown>[] = []
    http.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url === '/staff/context') return respond(config, CONTEXT)
      if (url === '/staff/academic/students/summary') return respond(config, SUMMARY)
      if (url.endsWith('/faculties'))
        return respond(config, {
          items: [
            { faculty_id: 1, faculty_code: 'CNTT', faculty_name: 'Khoa Công nghệ thông tin' },
            { faculty_id: 3, faculty_code: 'KHSK', faculty_name: 'Khoa Khoa học sức khỏe' },
          ],
          total: 2,
        })
      if (url.endsWith('/majors')) return respond(config, { items: [], total: 0 })
      if (url.endsWith('/relations/enrollments'))
        return respond(config, {
          items: [
            {
              enrollment_id: 9,
              class_code: 'HP-1-01',
              course_code: 'HP-1',
              course_name: 'Nhập môn lập trình',
              semester_code: 'HK1',
            },
          ],
          total: 1,
        })
      if (url.endsWith('/relations/grades'))
        return respond(config, {
          items: [{ class_code: 'HP-1-01', total_score: 8, letter_grade: 'B' }],
          total: 1,
        })
      if (url.endsWith('/students')) {
        studentCalls.push((config.params ?? {}) as Record<string, unknown>)
        return respond(config, { items: [STUDENT], total: 1 })
      }
      return Promise.reject(new Error(`unexpected ${url}`))
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AcademicStructureView />
      </QueryClientProvider>
    )

    expect(await screen.findByTestId('student-gaps')).toHaveTextContent(
      '100/100 sinh viên chưa xếp lớp sinh hoạt'
    )
    expect(screen.getByRole('link', { name: 'Nạp lại bộ Sinh viên' })).toHaveAttribute(
      'href',
      '/staff/upload?dataset_id=14'
    )
    const table = await screen.findByTestId('student-table')
    expect(within(table).getByText('Chưa xếp lớp')).toBeInTheDocument()
    expect(within(table).getByText('Đang học')).toBeInTheDocument()

    // Cây đếm sinh viên; khoa chưa có sinh viên vẫn hiện, để xám và không bấm được.
    const tree = screen.getByTestId('org-tree')
    expect(within(tree).getByRole('button', { name: /Khoa Khoa học sức khỏe\s*0/ })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Chưa xếp lớp sinh hoạt: 100' }))
    await waitFor(() => expect(studentCalls.at(-1)).toMatchObject({ subset: 'no_cohort' }))
    expect(await screen.findByTestId('filter-no-cohort')).toHaveTextContent(
      'Đang xem 1 sinh viên chưa xếp lớp sinh hoạt'
    )

    fireEvent.click(screen.getByTestId('student-row-1'))
    const record = await screen.findByTestId('student-record')
    expect(await within(record).findByText('8 (B)')).toBeInTheDocument()
    client.clear()
  })

  it('đổi bộ lọc sang tham số API', () => {
    expect(
      studentParams(
        {
          search: ' Bình ',
          faculty_code: 'CNTT',
          major_code: '',
          year_label: '',
          cohort: '__none__',
          status: 'Active',
        },
        20
      )
    ).toMatchObject({
      search: 'Bình',
      faculty_code: 'CNTT',
      subset: 'no_cohort',
      cohort_code: undefined,
      status: 'Active',
      offset: 20,
    })
    expect(statusLabel('Graduated')).toBe('Đã tốt nghiệp')
    expect(statusLabel('Unknown')).toBe('Unknown')
  })
})
