'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, BookOpen } from 'lucide-react'

import { http } from '@/api/http'
import { API_StaffCurriculumSummary } from '@/api/staff/academic-summaries'
import { filterControlClassName } from '@/components/page/filter-bar'
import { Card, EmptyState, ErrorState, LoadingState } from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { StaffContextGate } from './staff-context-gate'

type RecordRow = Record<string, string | number | boolean | null>
type Page = { items: RecordRow[]; total: number }

function str(val: unknown) {
  return typeof val === 'string' || typeof val === 'number' ? String(val) : ''
}

export function AcademicProgramDetailView({ programCode }: { programCode: string }) {
  return (
    <StaffContextGate>
      {() => <ProgramDetailWorkspace programCode={programCode} />}
    </StaffContextGate>
  )
}

function ProgramDetailWorkspace({ programCode }: { programCode: string }) {
  const [tab, setTab] = useState<'overview' | 'curricula' | 'students'>('curricula')
  const [selectedCurriculum, setSelectedCurriculum] = useState('')

  // Tóm tắt dùng chung với trang danh sách (đã có sẵn trong bộ nhớ đệm khi bấm từ đó): tín chỉ,
  // số khung, số sinh viên hiện ngay mà không phải chờ các lời gọi chi tiết.
  const summary = useQuery({
    queryKey: ['staff-curriculum-summary'],
    queryFn: API_StaffCurriculumSummary,
  })
  const program = summary.data?.programs.find((p) => p.program_code === programCode)
  const courseCredits = new Map(
    (summary.data?.courses ?? []).map((c) => [c.course_code, c.credits] as const)
  )

  const detail = useQuery({
    queryKey: ['academic-program-detail', programCode],
    queryFn: async () =>
      (
        await http.get<{ item?: RecordRow }>(
          `/staff/business/academic/programs/${encodeURIComponent(programCode)}`
        )
      ).data,
  })

  const curricula = useQuery({
    queryKey: ['academic-program-curricula', programCode],
    queryFn: async () =>
      (
        await http.get<Page>(
          `/staff/business/academic/programs/${encodeURIComponent(programCode)}/relations/curricula`,
          { params: { limit: 50 } }
        )
      ).data,
  })

  const students = useQuery({
    queryKey: ['academic-program-students', programCode],
    queryFn: async () =>
      (
        await http.get<Page>(
          `/staff/business/academic/programs/${encodeURIComponent(programCode)}/relations/students`,
          { params: { limit: 50 } }
        )
      ).data,
    enabled: tab === 'students',
  })

  const curriculumList = curricula.data?.items ?? []
  const activeCurriculumId =
    selectedCurriculum ||
    str(curriculumList[0]?.curriculum_id || curriculumList[0]?.curriculum_code || '')

  const curriculumCourses = useQuery({
    queryKey: ['academic-program-curriculum-courses', activeCurriculumId],
    // Phải đi qua quan hệ của khung: danh sách curriculum-courses bỏ qua tham số curriculum_id
    // và trả về học phần của mọi khung.
    queryFn: async () =>
      (
        await http.get<Page>(
          `/staff/business/academic/curricula/${encodeURIComponent(activeCurriculumId)}/relations/curriculum-courses`,
          { params: { limit: 100 } }
        )
      ).data,
    enabled: Boolean(activeCurriculumId) && tab === 'curricula',
  })

  const item = detail.data?.item

  // Nhóm học phần trong khung theo học kỳ
  const semesterMap = new Map<string, RecordRow[]>()
  for (const cc of curriculumCourses.data?.items ?? []) {
    const sem =
      cc.semester_no != null
        ? `Học kỳ ${String(cc.semester_no)}`
        : str(cc.semester_name || 'Chưa phân kỳ')
    const arr = semesterMap.get(sem) ?? []
    arr.push(cc)
    semesterMap.set(sem, arr)
  }

  return (
    <div className="space-y-5">
      <Link
        href="/staff/academic/curriculum"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#BE123C]"
      >
        <ArrowLeft className="size-3.5" />
        <span>Chương trình đào tạo / {programCode}</span>
      </Link>

      {/* Top Summary Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3.5">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#BE123C]">
            <BookOpen className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172033]">
              {str(program?.program_name || item?.program_name || item?.name || programCode)}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {[programCode, str(program?.faculty_name || item?.faculty_name || item?.faculty_code)]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Tổng tín chỉ</p>
            <p className="mt-0.5 text-base font-bold text-[#172033]">
              {program
                ? program.courses
                  ? `${program.credits} tín chỉ`
                  : 'Chưa có học phần'
                : '—'}
            </p>
            {program?.courses ? (
              <p className="text-xs text-slate-500">{program.courses} học phần trong khung</p>
            ) : null}
          </div>
          <div>
            <p className="text-xs text-slate-500">Khung đào tạo</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[#172033]">
              {program?.curricula ?? curricula.data?.total ?? '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Sinh viên</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[#172033]">
              {program?.students ?? students.data?.total ?? '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {(
          [
            ['overview', 'Tổng quan'],
            ['curricula', 'Khung đào tạo'],
            ['students', 'Sinh viên'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors',
              tab === key
                ? 'border-[#BE123C] text-[#BE123C]'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <Card title="Thông tin chương trình đào tạo">
          {detail.isPending ? (
            <LoadingState />
          ) : detail.isError ? (
            <ErrorState message="Không thể tải thông tin." onRetry={() => void detail.refetch()} />
          ) : !item ? (
            <EmptyState title="Không tìm thấy chương trình đào tạo" />
          ) : (
            <dl className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Mã chương trình</dt>
                <dd className="font-mono text-sm font-semibold text-[#172033]">
                  {str(item.program_code || programCode)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tên chương trình</dt>
                <dd className="text-sm font-semibold text-[#172033]">
                  {str(item.program_name || item.name || '—')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Khoa quản lý</dt>
                <dd className="text-sm font-medium text-[#172033]">
                  {str(item.faculty_name || item.faculty_code || '—')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Ngành đào tạo</dt>
                <dd className="text-sm font-medium text-[#172033]">
                  {str(item.major_name || item.major_code || '—')}
                </dd>
              </div>
            </dl>
          )}
        </Card>
      )}

      {tab === 'curricula' && (
        <Card title="Khung đào tạo áp dụng">
          <div className="space-y-4 p-4">
            {curricula.isPending ? (
              <LoadingState />
            ) : curriculumList.length === 0 ? (
              <EmptyState title="Chương trình này chưa có khung đào tạo" />
            ) : (
              <>
                <select
                  aria-label="Khung đào tạo áp dụng"
                  className={filterControlClassName}
                  value={activeCurriculumId}
                  onChange={(e) => setSelectedCurriculum(e.target.value)}
                >
                  {curriculumList.map((cur) => {
                    const id = str(cur.curriculum_id || cur.curriculum_code)
                    return (
                      <option key={id} value={id}>
                        {str(cur.curriculum_name || cur.name || cur.curriculum_code || id)}
                      </option>
                    )
                  })}
                </select>

                {curriculumCourses.isPending ? (
                  <LoadingState />
                ) : curriculumCourses.isError ? (
                  <ErrorState
                    message="Không tải được học phần của khung này."
                    onRetry={() => void curriculumCourses.refetch()}
                  />
                ) : semesterMap.size === 0 ? (
                  <EmptyState title="Chưa có học phần trong khung đào tạo này" />
                ) : (
                  <div className="space-y-3">
                    {Array.from(semesterMap.entries()).map(([sem, rows]) => (
                      <div key={sem} className="rounded-xl border border-slate-200 p-4">
                        <h3 className="mb-2 flex justify-between text-sm font-bold text-[#172033]">
                          {sem}
                          <span className="text-xs font-semibold text-slate-500">
                            {rows.length} học phần ·{' '}
                            {rows.reduce(
                              (sum, r) => sum + (courseCredits.get(str(r.course_code)) ?? 0),
                              0
                            )}{' '}
                            tín chỉ
                          </span>
                        </h3>
                        <ul className="divide-y divide-slate-100 text-sm">
                          {rows.map((r, idx) => (
                            <li key={idx} className="flex items-center justify-between py-2">
                              <span>
                                {idx + 1}. {str(r.course_name || r.course_code)}{' '}
                                <span className="font-mono text-xs text-slate-500">
                                  {str(r.course_code)}
                                </span>
                              </span>
                              <span className="text-xs font-semibold text-slate-500">
                                {courseCredits.has(str(r.course_code))
                                  ? `${courseCredits.get(str(r.course_code))} tín chỉ`
                                  : '—'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </Card>
      )}

      {tab === 'students' && (
        <Card title="Sinh viên thuộc chương trình">
          {students.isPending ? (
            <LoadingState />
          ) : students.isError ? (
            <ErrorState
              message="Không thể tải sinh viên."
              onRetry={() => void students.refetch()}
            />
          ) : !students.data?.items.length ? (
            <EmptyState title="Chưa có sinh viên thuộc chương trình này" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {students.data.items.map((sv, idx) => (
                <li key={str(sv.student_id || idx)} className="flex justify-between p-3.5 text-sm">
                  <span className="font-medium text-[#172033]">{str(sv.full_name)}</span>
                  <span className="font-mono text-xs text-slate-500">{str(sv.student_code)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}
