import { http } from '@/api/http'

const root = '/staff/business/academic'
export const teachingRoute = '/staff/academic/teaching'

export type AcademicPage<T> = { items: T[]; total: number; updated_at?: string | null }
export type AcademicRow = Record<string, string | number | boolean | null>
export type Semester = {
  semester_id: number
  semester_code: string
  academic_year: string
  start_date: string
  end_date: string
}
export type Course = {
  course_id: number
  course_code: string
  course_name: string
  credit_hours: number
}
export type Section = {
  class_id: number
  class_code: string
  course_id: number
  course_code: string
  course_name: string
  semester_id: number
  semester_code: string
  academic_year: string
  class_status: string
  max_capacity: number | null
  room: string | null
}
export type Assignment = {
  class_lecturer_id: number
  class_id: number
  lecturer_id: number
  full_name: string
  teaching_role: string | null
  assigned_from: string | null
  assigned_to: string | null
}
export type Enrollment = {
  enrollment_id: number
  class_id: number
  student_code: string
  full_name: string
  enrollment_status: string
  enrollment_date: string
}
export type Grade = {
  enrollment_grade_id: number
  student_code: string
  full_name: string
  class_code: string
  midterm_score: number | string | null
  final_score: number | string | null
  total_score: number | string | null
  letter_grade: string | null
}

type Params = Record<string, string | number | undefined>

export async function academicPage<T>(path: string, params: Params, signal?: AbortSignal) {
  return (await http.get<AcademicPage<T>>(`${root}/${path}`, { params, signal })).data
}

export async function academicItem<T>(path: string, signal?: AbortSignal) {
  return (await http.get<{ item: T }>(`${root}/${path}`, { signal })).data.item
}

export async function allAcademicRows<T>(path: string, params: Params = {}, signal?: AbortSignal) {
  const limit = 100
  const first = await academicPage<T>(path, { ...params, limit, offset: 0 }, signal)
  const items = [...first.items]
  for (let offset = limit; offset < first.total; offset += limit) {
    const page = await academicPage<T>(path, { ...params, limit, offset }, signal)
    if (page.total !== first.total) {
      throw new Error('Danh sách đã thay đổi trong lúc tải. Hãy thử lại.')
    }
    items.push(...page.items)
  }
  if (items.length !== first.total) {
    throw new Error('Danh sách đã thay đổi trong lúc tải. Hãy thử lại.')
  }
  return items
}

export function sectionRelations(classId: number | string) {
  return `classes/${encodeURIComponent(classId)}/relations`
}

export async function semesterTeaching(semesterCode: string, signal?: AbortSignal) {
  const params = { semester_code: semesterCode }
  const [sections, assignments, enrollments] = await Promise.all([
    allAcademicRows<Section>('classes', params, signal),
    allAcademicRows<Assignment>('teaching', params, signal),
    allAcademicRows<Pick<Enrollment, 'class_id' | 'enrollment_id'>>('enrollments', params, signal),
  ])
  const teachers = new Map<number, Assignment[]>()
  const registrations = new Map<number, number>()
  for (const assignment of assignments) {
    const list = teachers.get(assignment.class_id) ?? []
    list.push(assignment)
    teachers.set(assignment.class_id, list)
  }
  for (const enrollment of enrollments) {
    const id = enrollment.class_id
    registrations.set(id, (registrations.get(id) ?? 0) + 1)
  }
  return sections.map((section) => ({
    ...section,
    assignments: teachers.get(section.class_id) ?? [],
    enrollmentCount: registrations.get(section.class_id) ?? 0,
  }))
}

export type SectionSummary = Awaited<ReturnType<typeof semesterTeaching>>[number]
