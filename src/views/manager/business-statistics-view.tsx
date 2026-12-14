'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'

import { http } from '@/api/http'
import { API_ManagerCatalog } from '@/api/manager/catalog'
import { filterControlClassName } from '@/components/page/filter-bar'
import { Card, EmptyState, ErrorState, LoadingState } from '@/components/page/page-parts'

import { Paging, label, number } from './report-parts'

type Row = { name: string | null; count: number }
type Page = { items: Row[]; total: number }
const options: Record<string, Record<string, string>> = {
  hr: {
    workforce: 'Cơ cấu nhân sự theo tình trạng làm việc',
    positions: 'Phân công theo chức vụ',
    qualifications: 'Trình độ chuyên môn',
    assignments: 'Tình hình phân công',
  },
  academic: {
    students: 'Quy mô sinh viên theo tình trạng học tập',
    grades: 'Phân bố kết quả học tập theo điểm chữ',
    enrollments: 'Tình hình đăng ký học phần',
    teaching: 'Phân công theo vai trò giảng dạy',
  },
  admissions: {
    years: 'Hồ sơ theo năm tuyển sinh',
    majors: 'Hồ sơ theo ngành',
    programs: 'Hồ sơ theo chương trình',
    methods: 'Hồ sơ theo phương thức tuyển sinh',
    results: 'Kết quả xét tuyển',
    enrollment: 'Xác nhận nhập học của hồ sơ trúng tuyển',
  },
}
const pageSize = 20
function groupName(name: string | null) {
  return name == null ? 'Chưa ghi nhận' : label(name)
}

export function BusinessStatisticsView({ domain, userId }: { domain: string; userId: number }) {
  const choices = options[domain] ?? {}
  const [report, setReport] = useState(Object.keys(choices)[0] ?? '')
  const [dataset, setDataset] = useState('')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [through, setThrough] = useState('')
  const [page, setPage] = useState(0)
  const invalidDate = Boolean(from && through && from > through)
  const params = {
    dataset_id: dataset ? Number(dataset) : undefined,
    search: search.trim() || undefined,
    updated_from: from || undefined,
    updated_through: through || undefined,
  }
  const endpoint = '/manager/business-statistics/' + domain + '/' + report
  const catalog = useQuery({
    queryKey: ['manager', 'report-datasets', userId, domain],
    queryFn: () => API_ManagerCatalog({ domain, limit: 100 }),
  })
  const query = useQuery({
    queryKey: ['manager', 'business-statistics', userId, endpoint, params, page],
    queryFn: async () =>
      (
        await http.get<Page>(endpoint, {
          params: { ...params, limit: pageSize, offset: page * pageSize },
        })
      ).data,
    enabled: Boolean(report) && !invalidDate,
  })
  return (
    <Card
      title="Số liệu từ dữ liệu nghiệp vụ"
      subtitle="Đếm các bản ghi đã được cập nhật vào hệ thống, theo phạm vi phòng ban và bộ lọc."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1 text-sm">
          Nội dung báo cáo
          <select
            className={filterControlClassName}
            value={report}
            onChange={(e) => {
              setReport(e.target.value)
              setPage(0)
            }}
          >
            {Object.entries(choices).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Bộ dữ liệu
          <select
            className={filterControlClassName}
            value={dataset}
            onChange={(e) => {
              setDataset(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả bộ dữ liệu</option>
            {catalog.data?.items.map((item) => (
              <option key={item.dataset_id} value={item.dataset_id}>
                {item.dataset_name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Tìm tên nhóm
          <input
            className={filterControlClassName}
            maxLength={100}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Cập nhật từ ngày
          <input
            className={filterControlClassName}
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Cập nhật đến ngày
          <input
            className={filterControlClassName}
            type="date"
            value={through}
            onChange={(e) => {
              setThrough(e.target.value)
              setPage(0)
            }}
          />
        </label>
      </div>
      {invalidDate ? (
        <p role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>
      ) : query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          message="Không thể tải báo cáo nghiệp vụ."
          onRetry={() => void query.refetch()}
        />
      ) : query.data.items.length ? (
        <>
          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th scope="col" className="p-2">
                  Nhóm
                </th>
                <th scope="col" className="p-2 text-right">
                  Số bản ghi
                </th>
              </tr>
            </thead>
            <tbody>
              {query.data.items.map((item) => (
                <tr className="border-b" key={item.name ?? ''}>
                  <td className="p-2">{groupName(item.name)}</td>
                  <td className="p-2 text-right tabular-nums">{number(item.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Paging
            page={page}
            setPage={setPage}
            total={query.data.total}
            count={query.data.items.length}
            size={pageSize}
          />
        </>
      ) : (
        <EmptyState title="Chưa có số liệu khớp bộ lọc" />
      )}
    </Card>
  )
}
