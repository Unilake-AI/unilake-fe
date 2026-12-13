'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { CircleAlert, Lightbulb, ServerCrash } from 'lucide-react'

import { http } from '@/api/http'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'

type RowProblem = {
  code: string
  column: string | null
  label: string
  reason: string
  suggestion: string
}

export type StaffFileErrors = {
  failure: {
    code: string
    reason: string
    suggestion: string
    stage_label: string | null
    system_fault: boolean
  } | null
  total_rows: number
  groups: (RowProblem & { count: number; sample_rows: number[] })[]
  rows: { row: number; sheet: string | null; locator: string; problems: RowProblem[] }[]
  rows_truncated: boolean
  groups_partial: boolean
}

export function API_GetStaffFileErrors(domain: string, jobId: string) {
  return http
    .get<StaffFileErrors>(`/staff/files/${domain}/${encodeURIComponent(jobId)}/errors`)
    .then((res) => res.data)
}

function rowList(rows: number[], count: number) {
  const shown = rows.map((row) => formatNumber(row)).join(', ')
  return count > rows.length
    ? `${shown}… (và ${formatNumber(count - rows.length)} dòng khác)`
    : shown
}

/**
 * Lỗi chi tiết của một lần nạp: vì sao cả tệp hỏng (nếu có), các loại lỗi gom theo cột
 * kèm đề xuất sửa, và bảng từng dòng lỗi với số dòng đúng như khi mở tệp.
 */
export function StaffFileErrorDetails({
  domain,
  jobId,
  showFailure = true,
}: {
  domain: string
  jobId: string
  /** Lần nạp nghiệp vụ đã có phần giải thích riêng; khi đó chỉ hiện lỗi từng dòng. */
  showFailure?: boolean
}) {
  const query = useQuery({
    queryKey: ['staff-file-errors', domain, jobId],
    queryFn: () => API_GetStaffFileErrors(domain, jobId),
  })

  if (query.isPending) return <LoadingState label="Đang tải chi tiết lỗi…" />
  if (query.isError)
    return (
      <ErrorState message="Không tải được chi tiết lỗi." onRetry={() => void query.refetch()} />
    )

  const data = query.data
  const failure = showFailure ? data.failure : null
  if (!failure && data.total_rows === 0) {
    return showFailure ? (
      <Card title="Lỗi và hiệu chỉnh">
        <EmptyState title="Không ghi nhận lỗi ở lần nạp này" />
      </Card>
    ) : null
  }

  return (
    <div className="space-y-4" data-testid="file-error-details">
      {failure && (
        <Card title="Vì sao tệp bị lỗi">
          <div className="space-y-3 p-4 text-sm">
            <p className="flex items-start gap-2 text-slate-800">
              {failure.system_fault ? (
                <ServerCrash className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              ) : (
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
              )}
              <span>
                {failure.reason}
                {failure.stage_label && (
                  <span className="text-slate-500"> (ở bước {failure.stage_label})</span>
                )}
              </span>
            </p>
            <Suggestion text={failure.suggestion} />
            <p className="text-xs text-slate-500">
              {failure.system_fault
                ? 'Lỗi do hệ thống, không phải do nội dung tệp.'
                : 'Lỗi do nội dung hoặc cấu trúc tệp.'}{' '}
              Mã lỗi: <span className="font-mono">{failure.code}</span>
            </p>
          </div>
        </Card>
      )}

      {data.total_rows > 0 && (
        <>
          <Card
            title="Các lỗi cần sửa"
            subtitle={`${formatNumber(data.total_rows)} dòng bị giữ lại, chưa đưa vào hệ thống`}
            right={
              <Link
                href="/staff/quality-issues"
                className="text-xs font-semibold text-[#BE123C] hover:underline"
              >
                Mở yêu cầu sửa dữ liệu
              </Link>
            }
          >
            <ul className="divide-y divide-slate-100" aria-label="Lỗi theo loại">
              {data.groups.map((group) => (
                <li key={`${group.code}-${group.column}`} className="space-y-2 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag tone="rose">{group.label}</Tag>
                    {group.column && (
                      <span className="font-semibold text-slate-800">Cột {group.column}</span>
                    )}
                    <span className="text-xs text-slate-500">{formatNumber(group.count)} dòng</span>
                  </div>
                  <p className="text-slate-700">{group.reason}</p>
                  <Suggestion text={group.suggestion} />
                  <p className="text-xs text-slate-500">
                    Dòng trong tệp: {rowList(group.sample_rows, group.count)}
                  </p>
                </li>
              ))}
            </ul>
            {data.groups_partial && (
              <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                Số liệu theo loại tính trên 5.000 dòng lỗi đầu tiên.
              </p>
            )}
          </Card>

          <Card
            title="Chi tiết từng dòng"
            subtitle={
              data.rows_truncated
                ? `Hiện ${formatNumber(data.rows.length)} / ${formatNumber(data.total_rows)} dòng đầu tiên`
                : `${formatNumber(data.rows.length)} dòng`
            }
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Bảng dòng lỗi">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    {['Dòng', 'Cột', 'Lỗi', 'Đề xuất sửa'].map((heading) => (
                      <th key={heading} scope="col" className="px-3 py-2 font-semibold">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.rows.flatMap((row) =>
                    row.problems.map((problem, index) => (
                      <tr key={`${row.locator}-${index}`} className="align-top">
                        {index === 0 && (
                          <td
                            rowSpan={row.problems.length}
                            className="whitespace-nowrap px-3 py-2.5 font-semibold text-slate-900"
                          >
                            Dòng {formatNumber(row.row)}
                            {row.sheet && (
                              <span className="block text-xs font-normal text-slate-500">
                                Trang {row.sheet}
                              </span>
                            )}
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-slate-700">{problem.column ?? '—'}</td>
                        <td className="px-3 py-2.5 text-slate-700">
                          <span className="font-medium text-slate-900">{problem.label}.</span>{' '}
                          {problem.reason}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{problem.suggestion}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

function Suggestion({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">
      <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <span className="font-semibold">Đề xuất sửa:</span> {text}
      </span>
    </p>
  )
}
