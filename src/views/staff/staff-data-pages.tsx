'use client'

import { Fragment, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, ChevronDown, ChevronRight, FileWarning, FolderOpen } from 'lucide-react'

import { http } from '@/api/http'
import type { DataCheckItem } from '@/api/manager/analytics'
import { API_GetStaffWorkboard } from '@/api/staff/dashboard'
import type { StaffWorkboard, WorkboardDataset } from '@/api/staff/dashboard'
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatNumber,
} from '@/components/page/page-parts'

import { StaffContextGate } from './staff-context-gate'
import { displayUploadedAt, fileStatus } from './staff-file-details'
import { RED_LINK } from './staff-page-parts'

const MAX_ROWS = 10

function useWorkboard(domain: string) {
  return useQuery({
    queryKey: ['staff-workboard', domain],
    queryFn: () => API_GetStaffWorkboard(domain),
  })
}

function WithDomain({ children }: { children: (domain: string) => React.ReactNode }) {
  return (
    <StaffContextGate>
      {(context) => children(context.default_domain ?? context.domains[0]?.domain ?? 'academic')}
    </StaffContextGate>
  )
}

function Conclusion({ tone, children }: { tone: 'ok' | 'problem'; children: React.ReactNode }) {
  return (
    <p
      data-testid="page-conclusion"
      className={`rounded-lg border px-4 py-3 text-sm ${
        tone === 'ok'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-rose-200 bg-rose-50 text-[#9F1239]'
      }`}
    >
      {children}
    </p>
  )
}

function listNames(names: string[]) {
  return names.length > 3
    ? `${names.slice(0, 3).join(', ')} và ${names.length - 3} bộ khác`
    : names.join(', ')
}

// ---------------------------------------------------------------------------------------------
// Quản lý dữ liệu nguồn: mỗi bộ dữ liệu đang dùng bản nạp nào, bộ nào cần nạp lại.

type DatasetState = 'failed' | 'never' | 'stale' | 'ok'

const STATE: Record<DatasetState, { label: string; tone: 'rose' | 'amber' | 'slate' | 'emerald' }> =
  {
    failed: { label: 'Lỗi chưa nạp lại', tone: 'rose' },
    never: { label: 'Chưa nạp lần nào', tone: 'amber' },
    stale: { label: 'Lâu chưa cập nhật', tone: 'amber' },
    ok: { label: 'Ổn', tone: 'emerald' },
  }
const ORDER: DatasetState[] = ['failed', 'never', 'stale', 'ok']

export function datasetState(d: WorkboardDataset): DatasetState {
  if (d.has_open_failure) return 'failed'
  if (!d.last_success_at) return 'never'
  if (d.is_stale) return 'stale'
  return 'ok'
}

export function sourceConclusion(datasets: WorkboardDataset[]) {
  const by = (state: DatasetState) =>
    datasets.filter((d) => datasetState(d) === state).map((d) => d.dataset_name)
  const failed = by('failed')
  const never = by('never')
  const stale = by('stale')
  const parts = [`${datasets.length} bộ dữ liệu: ${by('ok').length} bộ đang dùng bản mới nhất`]
  if (failed.length) parts.push(`${failed.length} bộ lỗi chưa nạp lại được (${listNames(failed)})`)
  if (never.length) parts.push(`${never.length} bộ chưa nạp lần nào (${listNames(never)})`)
  if (stale.length) parts.push(`${stale.length} bộ lâu chưa cập nhật (${listNames(stale)})`)
  return {
    text: `${parts.join(', ')}.`,
    tone: failed.length || never.length || stale.length ? ('problem' as const) : ('ok' as const),
  }
}

type FileRow = {
  job_id: number
  filename: string
  uploader: string | null
  uploaded_at: string | null
  rows: number | null
  processing_status: string | null
}

function DatasetHistory({ domain, dataset }: { domain: string; dataset: WorkboardDataset }) {
  const history = useQuery({
    queryKey: ['staff-dataset-history', domain, dataset.dataset_id],
    queryFn: async () =>
      (
        await http.get<{ items: FileRow[]; total: number }>(`/staff/files/${domain}`, {
          params: {
            dataset_id: dataset.dataset_id,
            limit: MAX_ROWS,
            sort: 'uploaded_at',
            descending: true,
          },
        })
      ).data,
  })
  if (history.isPending) return <p className="p-3 text-xs text-slate-500">Đang tải lịch sử…</p>
  if (history.isError || !history.data)
    return <p className="p-3 text-xs text-[#BE123C]">Không tải được lịch sử nạp.</p>
  const success = dataset.last_success_at ? new Date(`${dataset.last_success_at}`).getTime() : null
  const more = history.data.total - history.data.items.length
  return (
    <div className="space-y-1.5 p-3" data-testid={`history-${dataset.dataset_id}`}>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {history.data.items.map((file) => {
          const state = fileStatus(file.processing_status)
          const at = file.uploaded_at
            ? new Date(
                /Z$|[+-]\d\d:?\d\d$/.test(file.uploaded_at)
                  ? file.uploaded_at
                  : `${file.uploaded_at}Z`
              ).getTime()
            : null
          // Lỗi cũ đã có lần nạp thành công sau đó: không còn là việc phải làm.
          const fixedLater = state?.tone === 'rose' && success != null && at != null && at < success
          return (
            <li
              key={file.job_id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs"
            >
              <Link
                href={`/staff/files/${file.job_id}${state?.tone === 'rose' && !fixedLater ? '?tab=errors' : ''}`}
                className="min-w-0 flex-1 truncate font-medium text-[#172033] hover:text-[#BE123C] hover:underline"
              >
                {file.filename}
              </Link>
              <span className="text-slate-500">
                {displayUploadedAt(file.uploaded_at)} · {file.uploader ?? '—'} ·{' '}
                {formatNumber(file.rows ?? 0)} dòng
              </span>
              {fixedLater ? (
                <span className="text-slate-500">Lỗi, đã nạp lại thành công sau đó</span>
              ) : (
                state && <Tag tone={state.tone}>{state.label}</Tag>
              )}
            </li>
          )
        })}
      </ul>
      {more > 0 && <p className="text-xs text-slate-500">và {formatNumber(more)} lần nạp cũ hơn</p>}
    </div>
  )
}

function SourceData({ domain }: { domain: string }) {
  const board = useWorkboard(domain)
  const [onlyProblems, setOnlyProblems] = useState(false)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<number | null>(null)

  if (board.isPending) return <LoadingState label="Đang tải các bộ dữ liệu…" />
  if (board.isError || !board.data)
    return (
      <ErrorState message="Không tải được các bộ dữ liệu." onRetry={() => void board.refetch()} />
    )

  const datasets = board.data.datasets
  if (!datasets.length) return <EmptyState title="Bạn chưa phụ trách bộ dữ liệu nào" />
  const conclusion = sourceConclusion(datasets)
  const problems = datasets.filter((d) => datasetState(d) !== 'ok').length
  const failures = new Map(board.data.open_failures.map((f) => [f.dataset_id, f]))
  const term = search.trim().toLowerCase()
  const rows = datasets
    .filter((d) => !onlyProblems || datasetState(d) !== 'ok')
    .filter(
      (d) =>
        !term ||
        d.dataset_name.toLowerCase().includes(term) ||
        (d.last_success_file ?? '').toLowerCase().includes(term)
    )
    .sort(
      (a, b) =>
        ORDER.indexOf(datasetState(a)) - ORDER.indexOf(datasetState(b)) ||
        a.dataset_name.localeCompare(b.dataset_name, 'vi')
    )

  return (
    <div className="space-y-4">
      <Conclusion tone={conclusion.tone}>{conclusion.text}</Conclusion>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          {(
            [
              [false, `Tất cả (${datasets.length})`],
              [true, `Cần xử lý (${problems})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={onlyProblems === value}
              onClick={() => setOnlyProblems(value)}
              className={`h-8 rounded-full border px-3 text-xs font-semibold ${
                onlyProblems === value
                  ? 'border-[#BE123C] bg-rose-50 text-[#BE123C]'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm bộ dữ liệu hoặc tên tệp"
            aria-label="Tìm bộ dữ liệu hoặc tên tệp"
            className="ml-auto h-8 w-full rounded-lg border border-slate-200 px-3 text-xs sm:w-64"
          />
        </div>
        {rows.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">
            {onlyProblems ? 'Không có bộ nào cần xử lý.' : 'Không có bộ dữ liệu khớp.'}
          </p>
        ) : (
          <table className="w-full table-fixed text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Bộ dữ liệu</th>
                <th className="hidden px-3 py-2 font-semibold sm:table-cell">Bản đang dùng</th>
                <th className="w-36 px-3 py-2 font-semibold">Tình trạng</th>
                <th className="w-28 px-3 py-2" aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((d) => {
                const state = datasetState(d)
                const failure = failures.get(d.dataset_id)
                const expanded = open === d.dataset_id
                return (
                  <Fragment key={d.dataset_id}>
                    <tr className="align-top" data-testid={`dataset-${d.dataset_id}`}>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => setOpen(expanded ? null : d.dataset_id)}
                          className="flex items-start gap-1.5 text-left font-semibold text-[#172033] hover:text-[#BE123C]"
                        >
                          {expanded ? (
                            <ChevronDown className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                          )}
                          {d.dataset_name}
                        </button>
                        {failure && (
                          <p className="mt-1 pl-6 text-xs text-[#9F1239]">
                            {failure.file_name} nạp lỗi lúc {displayUploadedAt(failure.uploaded_at)}
                          </p>
                        )}
                      </td>
                      <td className="hidden px-3 py-2.5 text-xs text-slate-600 sm:table-cell">
                        {d.last_success_at ? (
                          <>
                            <p className="truncate font-medium text-slate-800">
                              {d.last_success_file}
                            </p>
                            <p>
                              {displayUploadedAt(d.last_success_at)} ·{' '}
                              {formatNumber(d.last_success_rows ?? 0)} dòng ·{' '}
                              {d.last_success_by ?? '—'}
                            </p>
                          </>
                        ) : (
                          'Chưa có'
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <Tag tone={STATE[state].tone}>{STATE[state].label}</Tag>
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs">
                        {failure ? (
                          <Link
                            className={RED_LINK}
                            href={`/staff/files/${failure.job_id}?tab=errors`}
                          >
                            Xem lỗi
                          </Link>
                        ) : state !== 'ok' ? (
                          <Link
                            className={RED_LINK}
                            href={`/staff/upload?dataset_id=${d.dataset_id}`}
                          >
                            Nạp dữ liệu
                          </Link>
                        ) : (
                          <Link
                            className="font-semibold text-slate-600 hover:text-[#BE123C] hover:underline"
                            href={`/staff/upload?dataset_id=${d.dataset_id}`}
                          >
                            Nạp bản mới
                          </Link>
                        )}
                      </td>
                    </tr>
                    {expanded && (
                      <tr>
                        <td colSpan={4} className="bg-slate-50">
                          <DatasetHistory domain={domain} dataset={d} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}

export function StaffSourceDataView() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý dữ liệu nguồn"
        description="Mỗi bộ dữ liệu đang dùng bản nạp nào, bộ nào cần nạp lại. Bấm vào một bộ để xem các lần nạp."
        icon={<FolderOpen />}
      />
      <WithDomain>{(domain) => <SourceData domain={domain} />}</WithDomain>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Chất lượng dữ liệu: dữ liệu đang có thiếu hoặc lệch nhau ở đâu, ảnh hưởng trang nào, sửa thế nào.

const ratio = (c: DataCheckItem) => (c.total ? (c.affected ?? 0) / c.total : 0)

export function qualityConclusion(checks: DataCheckItem[]) {
  const run = checks.filter((c) => c.total != null)
  const failing = run.filter((c) => (c.affected ?? 0) > 0).sort((a, b) => ratio(b) - ratio(a))
  const passed = run.length - failing.length
  const worst = failing[0]
  return {
    failing,
    passed: run.filter((c) => !c.affected),
    unchecked: checks.filter((c) => c.total == null),
    text: worst
      ? `${passed}/${run.length} phép kiểm tra đạt. ${failing.length} chỗ cần sửa, nặng nhất: ${formatNumber(worst.affected ?? 0)}/${formatNumber(worst.total ?? 0)} ${worst.problem_label}.`
      : `Cả ${run.length} phép kiểm tra đều đạt, dữ liệu đủ và khớp nhau.`,
  }
}

function CheckProblem({ check, datasetId }: { check: DataCheckItem; datasetId?: number }) {
  const [showSamples, setShowSamples] = useState(false)
  const share = Math.round(ratio(check) * 100)
  const more = (check.affected ?? 0) - check.samples.length
  return (
    <li className="space-y-2 p-4" data-testid={`check-${check.check_id}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold text-[#172033]">
          {formatNumber(check.affected ?? 0)}/{formatNumber(check.total ?? 0)} {check.problem_label}
        </p>
        <Tag tone="slate">{check.category === 'completeness' ? 'Thiếu dữ liệu' : 'Lệch nhau'}</Tag>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100" aria-hidden="true">
        <div
          className="h-1.5 rounded-full bg-[#BE123C]"
          style={{ width: `${Math.max(share, 2)}%` }}
        />
      </div>
      <dl className="grid gap-x-3 gap-y-1 text-xs sm:grid-cols-[7rem_1fr]">
        <dt className="text-slate-500">Ảnh hưởng tới</dt>
        <dd className="text-slate-800">{check.impact.join(', ')}</dd>
        <dt className="text-slate-500">Cách sửa</dt>
        <dd className="text-slate-800">{check.fix_hint}</dd>
      </dl>
      <div className="flex flex-wrap gap-3 text-xs">
        {check.fix_dataset && datasetId != null && (
          <Link className={RED_LINK} href={`/staff/upload?dataset_id=${datasetId}`}>
            Nạp bộ {check.fix_dataset}
          </Link>
        )}
        {check.samples.length > 0 && (
          <button
            type="button"
            aria-expanded={showSamples}
            onClick={() => setShowSamples((v) => !v)}
            className="font-semibold text-slate-600 hover:text-[#BE123C] hover:underline"
          >
            {showSamples ? 'Ẩn ví dụ' : 'Xem ví dụ'}
          </button>
        )}
      </div>
      {showSamples && (
        <ul className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
          {check.samples.map((sample) => (
            <li key={sample}>{sample}</li>
          ))}
          {more > 0 && <li className="text-slate-500">và {formatNumber(more)} khác</li>}
        </ul>
      )}
    </li>
  )
}

function DataQuality({ domain }: { domain: string }) {
  const board = useWorkboard(domain)
  if (board.isPending) return <LoadingState label="Đang kiểm tra dữ liệu…" />
  if (board.isError || !board.data)
    return (
      <ErrorState message="Không tải được kết quả kiểm tra." onRetry={() => void board.refetch()} />
    )
  return <DataQualityBody board={board.data} />
}

export function DataQualityBody({ board }: { board: StaffWorkboard }) {
  const checks = board.checks ?? []
  const datasetIds = new Map(board.datasets.map((d) => [d.dataset_name, d.dataset_id]))
  const { failing, passed, unchecked, text } = qualityConclusion(checks)
  const openIssues = board.issues_assigned + board.issues_waiting
  return (
    <div className="space-y-4">
      {checks.length === 0 ? (
        <Card>
          <p className="p-4 text-sm text-slate-600">
            Mảng dữ liệu này chưa có phép kiểm tra chất lượng.
          </p>
        </Card>
      ) : (
        <>
          <Conclusion tone={failing.length ? 'problem' : 'ok'}>{text}</Conclusion>
          {failing.length > 0 && (
            <Card title="Chỗ cần sửa">
              <ul className="divide-y divide-slate-100">
                {failing.slice(0, MAX_ROWS).map((check) => (
                  <CheckProblem
                    key={check.check_id}
                    check={check}
                    datasetId={check.fix_dataset ? datasetIds.get(check.fix_dataset) : undefined}
                  />
                ))}
              </ul>
              {failing.length > MAX_ROWS && (
                <p className="px-4 pb-3 text-xs text-slate-500">
                  và {failing.length - MAX_ROWS} chỗ khác
                </p>
              )}
            </Card>
          )}
          {passed.length > 0 && (
            <details
              className="rounded-xl border border-slate-200 bg-white"
              data-testid="passed-checks"
            >
              <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[#172033]">
                {passed.length} phép kiểm tra đạt
              </summary>
              <ul className="space-y-1.5 px-4 pb-3 text-sm text-slate-700">
                {passed.map((check) => (
                  <li key={check.check_id} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    {check.title}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {unchecked.length > 0 && (
            <p className="text-xs text-slate-500">
              {unchecked.length} phép chưa kiểm tra được: {unchecked.map((c) => c.title).join(' ')}
            </p>
          )}
        </>
      )}
      <Card title="Yêu cầu sửa lỗi">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 p-4 text-sm text-slate-700">
          {openIssues
            ? `${board.issues_assigned} yêu cầu đang giao cho bạn, ${board.issues_waiting} yêu cầu chờ xác nhận.`
            : 'Không có yêu cầu sửa lỗi nào đang chờ bạn.'}
          <Link className={`text-xs ${RED_LINK}`} href="/staff/quality-issues">
            Mở Yêu cầu sửa lỗi
          </Link>
        </p>
      </Card>
      {board.open_failures.length > 0 && (
        <p className="text-xs text-slate-600">
          Ngoài ra có {board.open_failures.length} tệp nạp lỗi chưa xử lý.{' '}
          <Link className={RED_LINK} href="/staff/files">
            Xem ở Quản lý dữ liệu nguồn
          </Link>
        </p>
      )}
    </div>
  )
}

export function StaffDataQualityView() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Chất lượng dữ liệu"
        description="Dữ liệu đang có thiếu hoặc lệch nhau ở đâu, ảnh hưởng tới trang nào và sửa thế nào."
        icon={<FileWarning />}
      />
      <WithDomain>{(domain) => <DataQuality domain={domain} />}</WithDomain>
    </div>
  )
}
