import { http } from '@/api/http'

/** Tóm tắt cho trang Kết quả học tập và Chương trình đào tạo của nhân viên Đào tạo. */

export const LETTERS = ['A', 'B', 'C', 'D', 'F'] as const
export type Letter = (typeof LETTERS)[number]

export type SummaryGap = { key: string; text: string; action: string; count: number }

export type GradeStats = {
  enrolled: number
  graded: number
  missing_midterm: number
  missing_final: number
  failing: number
  average: number | null
  letters: Record<Letter, number>
}
export type ClassGrades = GradeStats & {
  class_id: number | null
  class_code: string
  semester_code: string | null
}
export type CourseGrades = GradeStats & {
  course_code: string
  course_name: string
  classes: ClassGrades[]
}
export type GradeSummary = {
  semester_code: string | null
  semesters: string[]
  totals: GradeStats
  courses: CourseGrades[]
  gaps: SummaryGap[]
  grades_dataset_id: number | null
}

export async function API_StaffGradeSummary(semesterCode?: string) {
  return (
    await http.get<GradeSummary>('/staff/academic/grades/summary', {
      params: { semester_code: semesterCode || undefined },
    })
  ).data
}

export type ProgramCurriculum = {
  program_code: string
  program_name: string
  faculty_code: string | null
  faculty_name: string | null
  curricula: number
  courses: number
  credits: number
  students: number
}
export type CourseInCurricula = {
  course_code: string
  course_name: string
  credits: number
  /** Các chương trình có học phần này trong khung, kèm học kỳ dự kiến nếu tệp khung có. */
  placements: { program_code: string; semester_no: number | null }[]
}
export type CurriculumSummary = {
  programs: ProgramCurriculum[]
  courses?: CourseInCurricula[]
  faculties: number
  curricula: number
  programs_with_courses: number
  catalog_courses: number
  unused_courses: number
  outside_enrollments: number | null
  gaps: SummaryGap[]
  curriculum_dataset_id: number | null
}

export async function API_StaffCurriculumSummary() {
  return (await http.get<CurriculumSummary>('/staff/academic/curriculum/summary')).data
}
