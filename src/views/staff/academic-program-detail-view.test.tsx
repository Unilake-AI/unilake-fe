import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { AcademicProgramDetailView } from './academic-program-detail-view'

import type { InternalAxiosRequestConfig } from 'axios'

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ isLoading: false, user: { id: '4', fullName: 'Đức' } }),
}))

const CONTEXT = {
  user_id: 4,
  username: 'duc',
  roles: ['ACADEMIC_STAFF'],
  domains: [{ domain: 'academic', name: 'Đào tạo' }],
  default_domain: 'academic',
  departments: [],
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
  programs: [
    {
      program_code: 'CT1',
      program_name: 'Công nghệ thông tin',
      faculty_code: 'CNTT',
      faculty_name: 'Khoa CNTT',
      curricula: 1,
      courses: 2,
      credits: 5,
      students: 10,
    },
  ],
  courses: [
    { course_code: 'HP1', course_name: 'Lập trình', credits: 3, placements: [] },
    { course_code: 'HP2', course_name: 'Toán', credits: 2, placements: [] },
  ],
  faculties: 1,
  curricula: 1,
  programs_with_courses: 1,
  catalog_courses: 2,
  unused_courses: 0,
  outside_enrollments: 0,
  gaps: [],
  curriculum_dataset_id: 2,
}
const respond = (config: InternalAxiosRequestConfig, data: unknown) =>
  Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
const original = http.defaults.adapter
afterEach(() => {
  http.defaults.adapter = original
})

it('chi tiết chương trình: tổng tín chỉ từ khung, học phần lấy đúng của khung đang chọn', async () => {
  const urls: string[] = []
  http.defaults.adapter = (config) => {
    const url = config.url ?? ''
    urls.push(url)
    if (url === '/staff/context') return respond(config, CONTEXT)
    if (url === '/staff/academic/curriculum/summary') return respond(config, SUMMARY)
    if (url === '/staff/business/academic/programs/CT1')
      return respond(config, { item: { program_code: 'CT1' } })
    if (url === '/staff/business/academic/programs/CT1/relations/curricula')
      return respond(config, {
        items: [{ curriculum_id: 7, curriculum_name: 'Khung 1' }],
        total: 1,
      })
    if (url === '/staff/business/academic/curricula/7/relations/curriculum-courses')
      return respond(config, {
        items: [
          { course_code: 'HP1', course_name: 'Lập trình', semester_no: 1 },
          { course_code: 'HP2', course_name: 'Toán', semester_no: 1 },
        ],
        total: 2,
      })
    return Promise.reject(new Error(`Unexpected ${url}`))
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <AcademicProgramDetailView programCode="CT1" />
    </QueryClientProvider>
  )
  expect(await screen.findByText('5 tín chỉ')).toBeVisible()
  expect(screen.getByText('2 học phần trong khung')).toBeVisible()
  expect(await screen.findByText('2 học phần · 5 tín chỉ')).toBeVisible()
  expect(screen.getByText('3 tín chỉ')).toBeVisible()
  expect(urls).not.toContain('/staff/business/academic/curriculum-courses')
  client.clear()
})
