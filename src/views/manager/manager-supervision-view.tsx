'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, ClipboardList, Clock, ShieldCheck } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerQualityChecks, API_ManagerQualityDatasets } from '@/api/manager/analytics'
import type { DataCheckItem, DatasetQualitySummaryItem, DomainName } from '@/api/manager/analytics'
import type { ManagerContext } from '@/api/manager/reports'
import { filterControlClassName } from '@/components/page/filter-bar'
import { KpiCard, KpiCardGrid } from '@/components/page/kpi-card'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
  formatDateTime,
  formatNumber,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

import { DataChecksTab, checkProblemText, failingChecks } from './data-checks-tab'
import { IngestionTab } from './ingestion-tab'
import { ManagerGate } from './report-parts'

type SupervisionTab = 'quality' | 'checks' | 'ingestion'

const TABS: { id: SupervisionTab; label: string }[] = [
  { id: 'quality', label: 'Chất lượng dữ liệu' },
  { id: 'checks', label: 'Độ đầy đủ & liên kết' },
  { id: 'ingestion', label: 'Hoạt động nhập liệu' },
]

/** Một bộ dữ liệu "đạt chuẩn": không lỗi, không phiếu mở, đã công bố, không quá mốc cập nhật. */
/** Bộ chưa có lần nhập nào: chưa có gì để kiểm tra hay công bố, cũng không phải "lâu chưa cập nhật". */
export function neverImported(row: DatasetQualitySummaryItem): boolean {
  return row.evaluated_records == null && row.last_evaluation_time == null
}

export function datasetProblems(row: DatasetQualitySummaryItem): string[] {
  if (neverImported(row)) {
    return row.open_issues > 0
      ? ['Chưa từng nhập dữ liệu', `${formatNumber(row.open_issues)} phiếu lỗi đang mở`]
      : ['Chưa từng nhập dữ liệu']
  }
  const problems: string[] = []
  if (row.evaluated_records == null) problems.push('Chưa được kiểm tra chất lượng')
  if ((row.invalid_records ?? 0) > 0)
    problems.push(`${formatNumber(row.invalid_records ?? 0)} dòng lỗi`)
  if ((row.quarantined_records ?? 0) > 0)
    problems.push(`${formatNumber(row.quarantined_records ?? 0)} dòng bị giữ lại`)
  if (row.open_issues > 0) problems.push(`${formatNumber(row.open_issues)} phiếu lỗi đang mở`)
  if (!row.gold_updated) problems.push('Chưa công bố cho báo cáo và AI')
  if (row.is_stale && row.days_since_evaluation != null)
    problems.push(
      `${row.days_since_evaluation} ngày chưa cập nhật (mốc ${row.stale_after_days ?? 30} ngày)`
    )
  return problems
}

function fmtPct(value: number): string {
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

function validRate(row: DatasetQualitySummaryItem): number | null {
  if (!row.evaluated_records) return null
  return Math.round(((row.valid_records ?? 0) * 1000) / row.evaluated_records) / 10
}

function ago(days: number | null | undefined): string {
  if (days == null) return 'Chưa kiểm tra'
  if (days === 0) return 'Hôm nay'
  if (days === 1) return 'Hôm qua'
  return `${days} ngày trước`
}

/** Số 0 để xám (0 lỗi là tin tốt); chỉ tô màu khi có vấn đề thật. */
function Count({ value, tone }: { value: number | null; tone: 'danger' | 'warning' }) {
  if (value == null) return <span className="text-slate-400">—</span>
  if (value === 0) return <span className="text-slate-400">0</span>
  return (
    <span className={cn('font-semibold', tone === 'danger' ? 'text-rose-700' : 'text-amber-700')}>
      {formatNumber(value)}
    </span>
  )
}

function QualityTabContent({
  domain,
  onOpenIngestion,
  failingLinks,
  onOpenChecks,
}: {
  domain: DomainName
  onOpenIngestion: () => void
  /** Phép kiểm tra độ đầy đủ/liên kết chưa đạt: dòng đúng định dạng chưa chắc dữ liệu đã đủ. */
  failingLinks: DataCheckItem[]
  onOpenChecks: () => void
}) {
  const query = useQuery({
    queryKey: ['manager', 'quality', 'datasets', domain],
    queryFn: () => API_ManagerQualityDatasets({ domain }),
  })

  if (query.isPending) return <LoadingState label="Đang tải tổng hợp chất lượng dữ liệu…" />
  if (query.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, 'Không thể tải dữ liệu giám sát chất lượng.')}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const items = query.data?.items ?? []
  if (items.length === 0) {
    return <EmptyState title="Chưa có bộ dữ liệu nào trong phạm vi quản lý" />
  }

  const withProblems = items
    .map((row) => ({ row, problems: datasetProblems(row) }))
    .filter((x) => x.problems.length > 0)
    // Lỗi dữ liệu và phiếu mở trước, chỉ "lâu chưa cập nhật" sau.
    .sort(
      (a, b) =>
        (b.row.invalid_records ?? 0) +
          b.row.open_issues -
          ((a.row.invalid_records ?? 0) + a.row.open_issues) ||
        a.row.dataset_name.localeCompare(b.row.dataset_name)
    )
  const clean = items.length - withProblems.length
  const invalid = items.reduce((n, r) => n + (r.invalid_records ?? 0), 0)
  const quarantined = items.reduce((n, r) => n + (r.quarantined_records ?? 0), 0)
  const openIssues = items.reduce((n, r) => n + r.open_issues, 0)
  const verified = items.reduce((n, r) => n + r.verified_issues, 0)
  const never = items.filter(neverImported).length
  const stale = items.filter((r) => r.is_stale && !neverImported(r)).length
  const unpublished = items.filter((r) => !r.gold_updated && !neverImported(r)).length

  const formatOk = withProblems.length === 0
  const allOk = formatOk && failingLinks.length === 0
  const linkSummary = failingLinks.slice(0, 2).map(checkProblemText).join('; ')
  const conclusion =
    formatOk && failingLinks.length > 0
      ? `Cả ${items.length} bộ dữ liệu đúng định dạng và đã công bố, nhưng dữ liệu chưa đủ hoặc chưa khớp: ${linkSummary}${failingLinks.length > 2 ? `, và ${failingLinks.length - 2} vấn đề khác` : ''}.`
      : withProblems.length === 0
        ? `Cả ${items.length} bộ dữ liệu đều sạch và đã công bố; không có lỗi cần xử lý.`
        : `${withProblems.length}/${items.length} bộ dữ liệu cần xử lý: ${withProblems
            .slice(0, 3)
            .map((x) => `${x.row.dataset_name} (${x.problems[0]})`)
            .join(
              ', '
            )}${withProblems.length > 3 ? `, và ${withProblems.length - 3} bộ khác` : ''}.`

  return (
    <div className="space-y-4 p-4" data-testid="quality-tab">
      <div
        data-testid="quality-conclusion"
        className={cn(
          'flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm',
          allOk
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        )}
      >
        {allOk ? (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
        )}
        <div className="space-y-1">
          <p>{conclusion}</p>
          {failingLinks.length > 0 && (
            <button
              type="button"
              onClick={onOpenChecks}
              className="text-xs font-semibold text-[#BE123C] hover:underline"
            >
              Xem độ đầy đủ &amp; liên kết →
            </button>
          )}
        </div>
      </div>

      <KpiCardGrid label="Chỉ số chất lượng" columns={4}>
        <KpiCard
          label="Bộ dữ liệu đạt chuẩn"
          icon={<ShieldCheck className="size-4" />}
          accent="green"
          value={`${clean}/${items.length}`}
          tone={clean === items.length ? 'neutral' : 'warn'}
          context={
            [
              never ? `${never} bộ chưa từng nhập` : '',
              unpublished ? `${unpublished} bộ chưa công bố` : '',
            ]
              .filter(Boolean)
              .join(' · ') || 'tất cả đã công bố'
          }
        />
        <KpiCard
          label="Dòng lỗi chưa xử lý"
          icon={<AlertCircle className="size-4" />}
          accent="rose"
          value={formatNumber(invalid)}
          tone={invalid ? 'bad' : 'neutral'}
          context={
            quarantined
              ? `${formatNumber(quarantined)} dòng bị giữ lại`
              : 'không có dòng bị giữ lại'
          }
        />
        <Link
          href="/manager/issues"
          className="rounded-2xl outline-none ring-[#BE123C] focus-visible:ring-2"
        >
          <KpiCard
            label="Phiếu lỗi đang mở"
            icon={<ClipboardList className="size-4" />}
            accent="amber"
            value={formatNumber(openIssues)}
            tone={openIssues ? 'bad' : 'neutral'}
            context={`đã xử lý xong ${formatNumber(verified)} phiếu${openIssues ? ' · Xem phiếu →' : ''}`}
          />
        </Link>
        <KpiCard
          label="Lâu chưa cập nhật"
          icon={<Clock className="size-4" />}
          accent="brand"
          value={`${stale} bộ`}
          tone={stale ? 'warn' : 'neutral'}
          context={stale ? 'quá mốc cập nhật' : 'đều trong mốc cập nhật'}
        />
      </KpiCardGrid>

      {withProblems.length > 0 && (
        <section aria-labelledby="quality-todo">
          <h3 id="quality-todo" className="mb-2 text-sm font-semibold text-[#172033]">
            Cần xử lý
          </h3>
          <ul
            className="divide-y divide-slate-100 rounded-lg border border-slate-200"
            data-testid="quality-todo-list"
          >
            {withProblems.map(({ row, problems }) => (
              <li
                key={row.dataset_id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#172033]">{row.dataset_name}</p>
                  <p className="text-xs text-slate-600">{problems.join(' · ')}</p>
                </div>
                {row.open_issues > 0 ? (
                  <Link
                    href="/manager/issues"
                    className="shrink-0 text-xs font-semibold text-[#BE123C] hover:underline"
                  >
                    Xem phiếu lỗi →
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenIngestion}
                    className="shrink-0 text-xs font-semibold text-[#BE123C] hover:underline"
                  >
                    Xem lần nhập liệu →
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="quality-all">
        <h3 id="quality-all" className="mb-2 text-sm font-semibold text-[#172033]">
          Tất cả bộ dữ liệu ({items.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="quality-table">
            <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 pr-4">Bộ dữ liệu</th>
                <th className="px-3 py-2.5 text-right">Số dòng</th>
                <th className="px-3 py-2.5 text-right">Tỷ lệ hợp lệ</th>
                <th className="px-3 py-2.5 text-right">Dòng lỗi</th>
                <th className="px-3 py-2.5 text-right">Bị giữ lại</th>
                <th className="px-3 py-2.5 text-right">Phiếu lỗi đang mở</th>
                <th className="px-3 py-2.5">Cập nhật lần cuối</th>
                <th className="py-2.5 pl-3 text-right">Báo cáo &amp; AI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((row) => {
                const rate = validRate(row)
                return (
                  <tr key={row.dataset_id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-medium text-[#172033]">{row.dataset_name}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                      {row.evaluated_records != null ? formatNumber(row.evaluated_records) : '—'}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-2.5 text-right tabular-nums',
                        rate == null
                          ? 'text-slate-400'
                          : rate < 100
                            ? 'font-semibold text-amber-700'
                            : 'text-slate-700'
                      )}
                    >
                      {rate == null
                        ? neverImported(row)
                          ? 'Chưa nhập'
                          : 'Chưa kiểm tra'
                        : fmtPct(rate)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <Count value={row.invalid_records} tone="danger" />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <Count value={row.quarantined_records} tone="warning" />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <Count value={row.open_issues} tone="danger" />
                    </td>
                    <td
                      className={cn(
                        'whitespace-nowrap px-3 py-2.5 text-xs',
                        row.is_stale && !neverImported(row)
                          ? 'font-semibold text-amber-700'
                          : 'text-slate-500'
                      )}
                      title={
                        row.last_evaluation_time
                          ? formatDateTime(row.last_evaluation_time)
                          : undefined
                      }
                    >
                      {neverImported(row) ? 'Chưa từng nhập' : ago(row.days_since_evaluation)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {neverImported(row) ? (
                        <Tag tone="slate">Chưa có dữ liệu</Tag>
                      ) : row.gold_updated ? (
                        <Tag tone="emerald">Đã công bố</Tag>
                      ) : (
                        <Tag tone="amber">Chưa công bố</Tag>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-slate-500">
        “Bị giữ lại” là dòng lỗi nặng, chưa được đưa vào số liệu báo cáo. “Đã công bố” nghĩa là
        trang Tổng quan và trợ lý AI đang dùng bản dữ liệu này. Mốc “lâu chưa cập nhật” đang ở mức
        thử nghiệm: 180 ngày với danh mục (khoa, ngành, chương trình, học phần, học kỳ), 30 ngày với
        dữ liệu thay đổi trong kỳ.
      </p>
    </div>
  )
}

function SupervisionContent({ context }: { context: ManagerContext }) {
  const searchParams = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const initialTab: SupervisionTab =
    requestedTab === 'ingestion' || requestedTab === 'checks' ? requestedTab : 'quality'
  const [tab, setTab] = useState<SupervisionTab>(initialTab)
  const [chosen, setChosen] = useState('')

  const domain = (context.domains.find((d) => d.domain === chosen)?.domain ??
    context.default_domain ??
    context.domains[0]?.domain) as DomainName | undefined

  const checksQuery = useQuery({
    queryKey: ['manager', 'quality', 'checks', domain],
    queryFn: () => API_ManagerQualityChecks(domain!),
    enabled: Boolean(domain),
    retry: false,
  })
  const failingLinks = failingChecks(checksQuery.data)

  if (!domain) return <EmptyState title="Chưa có phòng ban được phân công" />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          icon={<ShieldCheck />}
          title="Giám sát dữ liệu"
          description="Dữ liệu phòng nhập vào có sạch và đã được đưa vào báo cáo, trợ lý AI chưa."
        />
        {context.domains.length > 1 && (
          <select
            aria-label="Phòng ban quản lý"
            className={filterControlClassName}
            value={domain}
            onChange={(e) => setChosen(e.target.value)}
          >
            {context.domains.map((d) => (
              <option key={d.domain} value={d.domain}>
                {d.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap gap-6 border-b border-slate-200 px-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                '-mb-px inline-flex items-center gap-1.5 border-b-2 py-3 text-sm font-semibold transition-colors',
                tab === t.id
                  ? 'border-[#BE123C] text-[#BE123C]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              )}
            >
              {t.label}
              {t.id === 'checks' && failingLinks.length > 0 && (
                <span
                  className="rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800"
                  aria-label={`${failingLinks.length} vấn đề`}
                >
                  {failingLinks.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'quality' ? (
          <QualityTabContent
            domain={domain}
            onOpenIngestion={() => setTab('ingestion')}
            failingLinks={failingLinks}
            onOpenChecks={() => setTab('checks')}
          />
        ) : tab === 'checks' ? (
          checksQuery.isPending ? (
            <LoadingState label="Đang kiểm tra độ đầy đủ và liên kết dữ liệu…" />
          ) : checksQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(checksQuery.error, 'Không thể kiểm tra dữ liệu.')}
              onRetry={() => void checksQuery.refetch()}
            />
          ) : (
            <DataChecksTab data={checksQuery.data} />
          )
        ) : (
          <IngestionTab domain={domain} />
        )}
      </div>
    </div>
  )
}

export function ManagerSupervisionView() {
  return <ManagerGate>{(context) => <SupervisionContent context={context} />}</ManagerGate>
}
