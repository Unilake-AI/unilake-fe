import { expect, it } from 'vitest'

import type { CourseInCurricula } from '@/api/staff/academic-summaries'

import { findCourses } from './academic-curriculum-view'

const courses: CourseInCurricula[] = [
  {
    course_code: 'HP-CNTT-101',
    course_name: 'Nhập môn lập trình',
    credits: 3,
    placements: [
      { program_code: 'CT1', semester_no: 1 },
      { program_code: 'CT2', semester_no: null },
    ],
  },
  {
    course_code: 'HP-CNTT-102',
    course_name: 'Cơ sở dữ liệu',
    credits: 3,
    placements: [{ program_code: 'CT2', semester_no: 2 }],
  },
  { course_code: 'HP-TOAN-1', course_name: 'Toán rời rạc', credits: 2, placements: [] },
]

it('ô tìm học phần trống thì không lọc', () => {
  expect(findCourses(courses, '  ')).toBeNull()
})

it('một học phần: nói rõ có trong bao nhiêu chương trình, ghi học kỳ nếu có', () => {
  const result = findCourses(courses, 'nhập môn')!
  expect(result.text).toEqual({
    value: 'HP-CNTT-101 · Nhập môn lập trình (3 tín chỉ) có trong 2 chương trình.',
    bad: false,
  })
  expect([...result.placed]).toEqual(['CT1', 'CT2'])
  expect(result.notes.get('CT1')).toBe('HP-CNTT-101 (học kỳ 1)')
  expect(result.notes.get('CT2')).toBe('HP-CNTT-101')
})

it('nhiều học phần khớp thì gộp chương trình và ghi từng học phần', () => {
  const result = findCourses(courses, 'hp-cntt')!
  expect(result.text.value).toBe('2 học phần khớp, có trong 2 chương trình.')
  expect(result.notes.get('CT2')).toBe('HP-CNTT-101, HP-CNTT-102 (học kỳ 2)')
})

it('học phần chưa nằm trong khung nào thì báo đỏ; không khớp thì nói không có', () => {
  expect(findCourses(courses, 'toán')!.text).toEqual({
    value: 'HP-TOAN-1 · Toán rời rạc chưa nằm trong khung chương trình nào.',
    bad: true,
  })
  expect(findCourses(courses, 'xyz')!.text.value).toBe('Không có học phần nào khớp “xyz”.')
})
