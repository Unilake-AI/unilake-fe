'use client'

import { useMemo, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { BookOpen, ChevronRight, Layers, ListChecks, Search, Upload } from 'lucide-react'

import { http } from '@/api/http'
import { filterControlClassName } from '@/components/page/filter-bar'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { StaffContextGate } from './staff-context-gate'

type RecordRow = Record<string, string | number | boolean | null>
type Page = { items: RecordRow[]; total: number }

function str(val: unknown) {
  return typeof val === 'string' || typeof val === 'number' ? String(val) : ''
}

export function AcademicCurriculumView() {
  return <StaffContextGate>{() => <CurriculumWorkspace />}</StaffContextGate>
}

function CurriculumWorkspace() {
  const [tab, setTab] = useState<'programs' | 'courses'>('programs')
  const [facultyFilter, setFacultyFilter] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 50

  const faculties = useQuery({
    queryKey: ['academic-curriculum-faculties'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/faculties', { params: { limit: 100 } })).data,
  })

  const programs = useQuery({
    queryKey: ['academic-curriculum-programs', search, offset],
    queryFn: async () =>
      (
        await http.get<Page>('/staff/business/academic/programs', {
          params: { limit, offset, search: search.trim() || undefined },
        })
      ).data,
  })

  const curriculaSummary = useQuery({
    queryKey: ['academic-curriculum-curricula-count'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/curricula', { params: { limit: 1 } })).data,
  })

  const coursesSummary = useQuery({
    queryKey: ['academic-curriculum-courses-count'],
    queryFn: async () =>
      (await http.get<Page>('/staff/business/academic/courses', { params: { limit: 1 } })).data,
  })

  const curriculumCoursesSummary = useQuery({
    queryKey: ['academic-curriculum-cc-count'],
    queryFn: async () =>
      (
        await http.get<Page>('/staff/business/academic/curriculum-courses', {
          params: { limit: 1 },
        })
      ).data,
  })

  const courses = useQuery({
    queryKey: ['academic-curriculum-courses', search, offset],
    queryFn: async () =>
      (
        await http.get<Page>('/staff/business/academic/courses', {
          params: { limit, offset, search: search.trim() || undefined },
        })
      ).data,
    enabled: tab === 'courses',
  })

  const groupedPrograms = useMemo(() => {
    const items = programs.data?.items ?? []
    const filtered = facultyFilter
      ? items.filter(
          (p) =>
            str(p.faculty_code) === facultyFilter ||
            str(p.faculty_name) === facultyFilter
        )
      : items

    const map = new Map<string, { facultyName: string; items: RecordRow[] }>()
    for (const p of filtered) {
      const fName = str(p.faculty_name || p.faculty_code || 'Chưa phân khoa')
      const existing = map.get(fName)
      if (existing) {
        existing.items.push(p)
      } else {
        map.set(fName, { facultyName: fName, items: [p] })
      }
    }
    return Array.from(map.values())
  }, [programs.data?.items, facultyFilter])

  const activeQuery = tab === 'programs' ? programs : courses

  return (
    <div className="space-y-5">
      <PageHeader
        title="Chương trình đào tạo"
        breadcrumb={['Phòng Đào tạo', 'Chương trình đào tạo']}
        description="Tra cứu cấu trúc và nội dung đào tạo theo từng ngành."
        actions={
          <Link
            href="/staff/upload"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#BE123C] px-4 text-sm font-semibold text-white hover:bg-[#9F1239]"
          >
            <Upload className="size-4" />
            <span>Nạp dữ liệu</span>
          </Link>
        }
      />

      {/* 4 Summary Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <BookOpen className="size-4 text-slate-400" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {programs.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Chương trình</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <Layers className="size-4 text-slate-400" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {curriculaSummary.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Khung đào tạo</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <BookOpen className="size-4 text-slate-400" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {coursesSummary.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Học phần</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <ListChecks className="size-4 text-slate-400" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
            {curriculumCoursesSummary.data?.total?.toLocaleString('vi-VN') ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Học phần trong khung</p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setTab('programs')
            setOffset(0)
            setSearch('')
          }}
          className={cn(
            'rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
            tab === 'programs'
              ? 'bg-[#BE123C] text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          )}
        >
          Chương trình đào tạo
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('courses')
            setOffset(0)
            setSearch('')
          }}
          className={cn(
            'rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
            tab === 'courses'
              ? 'bg-[#BE123C] text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          )}
        >
          Danh mục học phần
        </button>
      </div>

      {/* Filters & Content */}
      <Card title={tab === 'programs' ? 'Danh sách chương trình đào tạo' : 'Danh mục học phần'}>
        <div className="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {tab === 'programs' && (
              <label className="grid gap-1.5 text-xs font-medium text-slate-600">
                Khoa
                <select
                  aria-label="Khoa"
                  className={filterControlClassName}
                  value={facultyFilter}
                  onChange={(e) => setFacultyFilter(e.target.value)}
                >
                  <option value="">Tất cả khoa</option>
                  {(faculties.data?.items ?? []).map((f) => {
                    const code = str(f.faculty_code || f.faculty_id)
                    const name = str(f.faculty_name || f.name || code)
                    return (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    )
                  })}
                </select>
              </label>
            )}

            <label className="grid gap-1.5 text-xs font-medium text-slate-600">
              Tìm kiếm
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setOffset(0)
                  }}
                  placeholder={
                    tab === 'programs' ? 'Tên hoặc mã chương trình…' : 'Tên hoặc mã học phần…'
                  }
                  aria-label="Tìm kiếm"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm focus:border-[#BE123C] focus:outline-none"
                />
              </div>
            </label>
          </div>

          {activeQuery.isPending ? (
            <LoadingState />
          ) : activeQuery.isError ? (
            <ErrorState
              message="Không thể tải dữ liệu."
              onRetry={() => void activeQuery.refetch()}
            />
          ) : tab === 'programs' ? (
            groupedPrograms.length === 0 ? (
              <EmptyState title="Chưa có chương trình đào tạo phù hợp" />
            ) : (
              <div className="space-y-4">
                {groupedPrograms.map((group) => (
                  <div key={group.facultyName} className="space-y-2">
                    <div className="flex items-center gap-2 rounded-lg bg-slate-100/80 px-3 py-2 text-xs font-semibold text-slate-700">
                      <Layers className="size-3.5 text-slate-500" />
                      <span>{group.facultyName}</span>
                    </div>
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {group.items.map((p) => {
                        const code = str(p.program_code || p.program_id)
                        return (
                          <Link
                            key={code}
                            href={`/staff/academic/curriculum/${encodeURIComponent(code)}`}
                            className="flex items-center justify-between gap-4 px-3.5 py-2.5 transition-colors hover:bg-slate-50"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#172033]">
                                {str(p.program_name || p.name)}
                              </p>
                              <p className="font-mono text-xs text-slate-500">{code}</p>
                            </div>
                            <ChevronRight className="size-4 shrink-0 text-slate-400" />
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : !activeQuery.data?.items.length ? (
            <EmptyState title="Chưa có học phần phù hợp" />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Mã học phần</th>
                    <th className="px-3 py-2.5">Tên học phần</th>
                    <th className="px-3 py-2.5 text-right">Số tín chỉ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeQuery.data.items.map((c) => {
                    const code = str(c.course_code || c.course_id)
                    return (
                      <tr key={code} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-mono text-xs font-medium">{code}</td>
                        <td className="px-3 py-2 font-medium text-[#172033]">
                          {str(c.course_name || c.name)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {str(c.credit_hours || c.credits || '—')}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeQuery.data && activeQuery.data.total > limit && (
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={!offset}
                onClick={() => setOffset(Math.max(0, offset - limit))}
              >
                Trang trước
              </Button>
              <Button
                variant="outline"
                disabled={offset + limit >= activeQuery.data.total}
                onClick={() => setOffset(offset + limit)}
              >
                Trang sau
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
