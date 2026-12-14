'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'

import {
  academicItem,
  academicPage,
  sectionRelations,
  teachingRoute,
} from '@/api/staff/academic-teaching'
import type { Assignment, Course, Enrollment, Section } from '@/api/staff/academic-teaching'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
} from '@/components/page/page-parts'

import { ClassSourceNote, ClassStudents } from './academic-class-students'
import { StaffAccessDeniedState, StaffContextGate } from './staff-context-gate'

import type { StudentFilter } from './academic-class-students'

// "Sinh viên" và "Bảng điểm" gộp thành một bảng; "Nguồn dữ liệu" thành dòng ghi chú cuối trang.
const tabs = {
  overview: 'Tổng quan',
  students: 'Sinh viên và điểm',
  teaching: 'Phân công giảng dạy',
} as const
type Tab = keyof typeof tabs
const limit = 25

export function AcademicClassDetailView({ classId }: { classId: string }) {
  return (
    <StaffContextGate>
      {(context) =>
        context.domains.some(({ domain }) => domain === 'academic') ? (
          <ClassDetailWorkspace classId={classId} />
        ) : (
          <StaffAccessDeniedState />
        )
      }
    </StaffContextGate>
  )
}

function ClassDetailWorkspace({ classId }: { classId: string }) {
  const [tab, setTab] = useState<Tab>('overview')
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all')
  const detail = useQuery({
    queryKey: ['teaching-section', classId],
    queryFn: ({ signal }) =>
      academicItem<Section>(`classes/${encodeURIComponent(classId)}`, signal),
  })
  const section = detail.data
  return (
    <div className="space-y-5">
      <Link
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        href={
          section
            ? `${teachingRoute}?semester=${encodeURIComponent(section.semester_code)}`
            : teachingRoute
        }
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Tổ chức giảng dạy
      </Link>
      {detail.isPending ? (
        <LoadingState label="Đang tải lớp học phần…" />
      ) : detail.isError ? (
        <ErrorState message="Không tải được lớp học phần." onRetry={() => void detail.refetch()} />
      ) : section ? (
        <>
          <PageHeader
            title={section.course_name}
            breadcrumb={['Tổ chức giảng dạy', section.class_code]}
            description={`Lớp ${section.class_code} · Học kỳ ${section.semester_code} · Năm học ${section.academic_year}`}
          />
          <SectionFacts section={section} />
          <nav className="flex flex-wrap gap-2" aria-label="Thông tin lớp học phần">
            {(Object.keys(tabs) as Tab[]).map((key) => (
              <Button
                key={key}
                aria-pressed={tab === key}
                variant={tab === key ? 'primary' : 'outline'}
                onClick={() => setTab(key)}
              >
                {tabs[key]}
              </Button>
            ))}
          </nav>
          <Card title={tabs[tab]}>
            {tab === 'overview' ? (
              <SectionOverview
                section={section}
                onMissing={() => {
                  setStudentFilter('missing')
                  setTab('students')
                }}
              />
            ) : tab === 'students' ? (
              <ClassStudents section={section} filter={studentFilter} onFilter={setStudentFilter} />
            ) : (
              <SectionRecords key={tab} section={section} tab={tab} />
            )}
          </Card>
          <ClassSourceNote />
        </>
      ) : (
        <EmptyState title="Không tìm thấy lớp học phần" />
      )}
    </div>
  )
}

function SectionFacts({ section }: { section: Section }) {
  const path = sectionRelations(section.class_id)
  const facts = useQuery({
    queryKey: ['teaching-section-facts', section.class_id, section.course_id],
    queryFn: async ({ signal }) => {
      const [course, assignments, enrollments] = await Promise.all([
        academicItem<Course>(`courses/${section.course_id}`, signal),
        academicPage<Assignment>(`${path}/teaching`, { limit: 1 }, signal),
        academicPage<Enrollment>(`${path}/enrollments`, { limit: 1 }, signal),
      ])
      return {
        credits: course.credit_hours,
        assignments: assignments.total,
        enrollments: enrollments.total,
      }
    },
  })
  if (facts.isPending) return <LoadingState label="Đang tải thông tin lớp…" />
  if (facts.isError)
    return (
      <ErrorState
        message="Không tải được tín chỉ, phân công hoặc số lượt đăng ký."
        onRetry={() => void facts.refetch()}
      />
    )
  return (
    <dl className="grid gap-3 rounded-lg border bg-card p-4 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-muted-foreground">Tín chỉ</dt>
        <dd className="font-semibold">{formatNumber(facts.data.credits)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Tình trạng phân công</dt>
        <dd className="font-semibold">
          {facts.data.assignments ? 'Có phân công' : 'Chưa có phân công'}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Lượt đăng ký</dt>
        <dd className="font-semibold">{formatNumber(facts.data.enrollments)}</dd>
      </div>
    </dl>
  )
}

function SectionOverview({ section, onMissing }: { section: Section; onMissing: () => void }) {
  const path = sectionRelations(section.class_id)
  const diagnostics = useQuery({
    queryKey: ['teaching-section-missing-grade', section.class_id],
    queryFn: ({ signal }) =>
      academicPage<Enrollment>(
        `${path}/enrollments`,
        { limit: 1, subset: 'missing-grade' },
        signal
      ),
  })
  return (
    <div className="space-y-4">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {[
          ['Mã học phần', section.course_code],
          ['Học phần', section.course_name],
          ['Mã lớp', section.class_code],
          ['Học kỳ', section.semester_code],
          ['Năm học', section.academic_year],
          ['Sĩ số tối đa', section.max_capacity ?? 'Chưa ghi nhận'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {diagnostics.isError ? (
        <ErrorState
          message="Không kiểm tra được số đăng ký thiếu điểm đến hạn."
          onRetry={() => void diagnostics.refetch()}
        />
      ) : (
        diagnostics.data && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-muted/50 p-3 text-sm">
            <span>
              Đăng ký đến hạn thiếu điểm tổng kết ·{' '}
              <strong>{formatNumber(diagnostics.data.total)}</strong>
            </span>
            {diagnostics.data.total > 0 && (
              <button
                type="button"
                className="text-xs font-semibold text-[#BE123C] hover:underline"
                onClick={onMissing}
              >
                Xem danh sách
              </button>
            )}
          </p>
        )
      )}
    </div>
  )
}

const columns = {
  teaching: ['Giảng viên', 'Vai trò', 'Từ ngày', 'Đến ngày'],
}
const labels: Record<string, string> = {
  PRIMARY_LECTURER: 'Giảng viên chính',
  ASSISTANT_LECTURER: 'Giảng viên hỗ trợ',
}

async function sectionRecords(
  section: Section,
  tab: keyof typeof columns,
  offset: number,
  signal: AbortSignal
) {
  const path = sectionRelations(section.class_id)
  const page = await academicPage<Assignment>(`${path}/${tab}`, { limit, offset }, signal)
  return {
    total: page.total,
    rows: page.items.map((row) => ({
      key: row.class_lecturer_id,
      values: [
        row.full_name,
        row.teaching_role ? (labels[row.teaching_role.toUpperCase()] ?? row.teaching_role) : null,
        row.assigned_from,
        row.assigned_to,
      ],
    })),
  }
}

function SectionRecords({ section, tab }: { section: Section; tab: keyof typeof columns }) {
  const [offset, setOffset] = useState(0)
  const result = useQuery({
    queryKey: ['teaching-section-records', section.class_id, tab, offset],
    queryFn: ({ signal }) => sectionRecords(section, tab, offset, signal),
  })
  if (result.isPending) return <LoadingState />
  if (result.isError)
    return (
      <ErrorState message="Không tải được hồ sơ của lớp." onRetry={() => void result.refetch()} />
    )
  return (
    <div className="space-y-3">
      {!result.data.rows.length ? (
        <EmptyState title="Chưa có bản ghi phù hợp" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50">
              <tr>
                {columns[tab].map((label) => (
                  <th scope="col" className="whitespace-nowrap p-3" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {result.data.rows.map(({ key, values }) => (
                <tr key={key}>
                  {values.map((value, index) => (
                    <td className="p-3" key={columns[tab][index]}>
                      {value ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result.data.total > limit && (
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
          <span>{formatNumber(result.data.total)} bản ghi</span>
          <Button
            variant="outline"
            disabled={offset === 0}
            onClick={() => setOffset(offset - limit)}
          >
            Trang trước
          </Button>
          <Button
            variant="outline"
            disabled={offset + limit >= result.data.total}
            onClick={() => setOffset(offset + limit)}
          >
            Trang sau
          </Button>
        </div>
      )}
    </div>
  )
}
