'use client'

import { CheckCircle2 } from 'lucide-react'

import type { FillBand, TeachingFillSummary } from '@/api/manager/analytics'
import { Card, formatNumber } from '@/components/page/page-parts'
import { cn } from '@/lib/utils'
import type { DecisionChart } from '@/types/ai'

function fmtPct(value: number | null | undefined): string {
  if (value == null) return '—'
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

export function fillTone(
  rate: number | null | undefined,
  s: Pick<TeachingFillSummary, 'low_threshold'>
) {
  if (rate == null) return 'text-slate-400'
  if (rate > 100) return 'font-semibold text-rose-700'
  if (rate < s.low_threshold) return 'font-semibold text-amber-700'
  return 'text-slate-700'
}

export const FILL_BAND_LABELS = (
  s: Pick<TeachingFillSummary, 'low_threshold' | 'full_threshold'>
) =>
  ({
    low: `Vắng (dưới ${s.low_threshold}%)`,
    mid: `${s.low_threshold}–dưới ${s.full_threshold}%`,
    full: `Vừa đủ (${s.full_threshold}–100%)`,
    over: 'Vượt sức chứa',
    no_capacity: 'Chưa có sức chứa',
  }) satisfies Record<FillBand, string>

const BAND_ORDER: Exclude<FillBand, 'no_capacity'>[] = ['low', 'mid', 'full', 'over']

/** Phân bố lớp theo mức lấp đầy: luôn 4 cột, dù có 10 hay 1.000 lớp. */
export function buildFillChart(s: TeachingFillSummary): DecisionChart {
  const labels = FILL_BAND_LABELS(s)
  const counts = { low: s.low_count, mid: s.mid_count, full: s.full_count, over: s.over_count }
  const rated = s.class_count - s.no_capacity_count
  const problems: string[] = []
  if (s.over_count) problems.push(`${s.over_count} lớp vượt sức chứa`)
  if (s.low_count) problems.push(`${s.low_count}/${rated} lớp lấp dưới ${s.low_threshold}%`)
  return {
    title: 'Số lớp học phần theo mức lấp đầy',
    takeaway:
      rated === 0
        ? 'Chưa lớp nào khai báo sức chứa.'
        : `${problems.length ? `${problems.join(', ')}. ` : 'Không lớp nào vắng hay vượt sức chứa. '}Trung bình lấp ${fmtPct(s.avg_fill_rate)} (${formatNumber(s.enrolled_total)}/${formatNumber(s.capacity_total)} chỗ).`,
    unit: '',
    bars: BAND_ORDER.map((band) => ({
      label: labels[band],
      value: counts[band],
      display: `${formatNumber(counts[band])} lớp`,
      tone: band === 'over' ? 'danger' : band === 'low' ? 'warning' : 'focus',
    })),
  }
}

const BAND_STYLES: Record<Exclude<FillBand, 'no_capacity'>, string> = {
  low: 'bg-amber-400',
  mid: 'bg-rose-500',
  full: 'bg-emerald-500',
  over: 'bg-rose-500',
}

const ATTENTION_ROWS = 5

export function ClassFillBlock({
  summary,
  onSelectBand,
  onSelectClass,
}: {
  summary: TeachingFillSummary
  /** null: mở danh sách lớp, sắp xếp lấp đầy thấp nhất trước. */
  onSelectBand: (band: FillBand | null) => void
  onSelectClass: (classCode: string) => void
}) {
  const labels = FILL_BAND_LABELS(summary)
  const counts = {
    low: summary.low_count,
    mid: summary.mid_count,
    full: summary.full_count,
    over: summary.over_count,
  }
  const rated = summary.class_count - summary.no_capacity_count
  const shown = summary.attention.slice(0, ATTENTION_ROWS)
  const hidden = summary.attention_total - shown.length
  return (
    <Card title="Lớp học phần có đủ sinh viên không?" subtitle="So sĩ số với sức chứa của từng lớp">
      <div className="space-y-4" data-testid="class-fill-block">
        <p className="text-sm text-slate-800" data-testid="fill-takeaway">
          {buildFillChart(summary).takeaway}
        </p>

        {rated > 0 && (
          <div className="space-y-2">
            <div
              className="flex h-3 overflow-hidden rounded-full bg-slate-100"
              role="img"
              aria-label="Phân bố lớp theo mức lấp đầy"
            >
              {BAND_ORDER.filter((b) => counts[b] > 0).map((band) => (
                <span
                  key={band}
                  className={cn('h-full', BAND_STYLES[band])}
                  style={{ width: `${(counts[band] * 100) / rated}%` }}
                />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5" aria-label="Mức lấp đầy">
              {BAND_ORDER.map((band) => (
                <li key={band}>
                  <button
                    type="button"
                    onClick={() => onSelectBand(band)}
                    disabled={counts[band] === 0}
                    className="flex items-center gap-1.5 text-xs text-slate-600 enabled:hover:text-[#BE123C] disabled:opacity-50"
                  >
                    <span className={cn('size-2.5 rounded-sm', BAND_STYLES[band])} />
                    {labels[band]}
                    <span className="font-semibold tabular-nums text-[#172033]">
                      {formatNumber(counts[band])} lớp
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h3 className="mb-1.5 text-xs font-semibold text-slate-600">
            Lớp cần chú ý: vượt sức chứa trước, rồi lớp vắng nhất
          </h3>
          {shown.length === 0 ? (
            <div
              className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
              data-testid="fill-attention-clear"
            >
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              Không lớp nào vắng hay vượt sức chứa.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="fill-attention-list">
                <thead className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Lớp học phần</th>
                    <th className="py-2 pr-3 font-medium">Giảng viên</th>
                    <th className="py-2 pr-3 text-right font-medium">Sĩ số / sức chứa</th>
                    <th className="py-2 text-right font-medium">Lấp đầy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shown.map((c) => (
                    <tr
                      key={c.class_id}
                      className="cursor-pointer hover:bg-rose-50/40"
                      onClick={() => onSelectClass(c.class_code)}
                    >
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          className="text-left hover:text-[#BE123C]"
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelectClass(c.class_code)
                          }}
                        >
                          <span className="font-medium text-[#172033]">{c.course_name}</span>
                          <span className="ml-1.5 text-xs text-slate-500">{c.class_code}</span>
                        </button>
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{c.lecturer_name ?? '—'}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-slate-700">
                        {formatNumber(c.enrolled_count)}/{formatNumber(c.max_capacity ?? 0)}
                      </td>
                      <td
                        className={cn(
                          'py-2 text-right tabular-nums',
                          fillTone(c.fill_rate, summary)
                        )}
                      >
                        {fmtPct(c.fill_rate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {hidden > 0 && (
                <p className="pt-2 text-xs text-slate-500">
                  và {formatNumber(hidden)} lớp khác ·{' '}
                  <button
                    type="button"
                    className="font-semibold text-[#BE123C] hover:underline"
                    onClick={() => onSelectBand(null)}
                  >
                    Xem tất cả
                  </button>
                </p>
              )}
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500">
          {summary.no_capacity_count > 0
            ? `${formatNumber(summary.no_capacity_count)} lớp chưa khai báo sức chứa nên không tính. `
            : ''}
          Mốc lớp vắng {summary.low_threshold}% và vừa đủ {summary.full_threshold}% sức chứa đang ở
          mức thử nghiệm.
        </p>
      </div>
    </Card>
  )
}
