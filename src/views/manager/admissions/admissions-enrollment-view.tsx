'use client'

import { useState } from 'react'

import { UserCheck } from 'lucide-react'

import type { AdmissionInsights } from '@/api/manager/admissions-insights'
import { Card, EmptyState, formatNumber } from '@/components/page/page-parts'

import { SeasonLineChart } from '../admission-years-chart'
import {
  AdmissionsInsightsPage,
  COLORS,
  CaseTable,
  Legend,
  ScoreMethodPicker,
  SegmentBar,
  bandLabel,
  pct,
  ratio,
  scaleNote,
  useScoreMethod,
} from './insights-shell'

const ANSWER_SERIES = [
  { key: 'confirmed', label: 'Đã xác nhận', color: COLORS.current },
  { key: 'declined', label: 'Từ chối hoặc rút', color: COLORS.rejected },
  { key: 'awaiting', label: 'Chưa trả lời', color: COLORS.neutral },
] as const

export function enrollmentConclusion(data: AdmissionInsights) {
  const { totals, previous_totals: before } = data
  if (!totals.admitted) {
    return { healthy: false, text: `Năm ${data.selected_year} chưa có thí sinh trúng tuyển.` }
  }
  const parts = [
    `${formatNumber(totals.admitted)} thí sinh trúng tuyển; ${formatNumber(totals.confirmed)} đã xác nhận nhập học (${pct(totals.confirmed, totals.admitted)}` +
      (before?.admitted
        ? `, năm ${data.previous_year}: ${pct(before.confirmed, before.admitted)}).`
        : ').'),
  ]
  if (totals.declined) parts.push(`${formatNumber(totals.declined)} từ chối hoặc rút.`)
  if (totals.awaiting) parts.push(`Còn ${formatNumber(totals.awaiting)} thí sinh chưa trả lời.`)
  const worse =
    before?.admitted != null &&
    before.admitted > 0 &&
    totals.confirmed / totals.admitted < before.confirmed / before.admitted
  return { healthy: !totals.awaiting && !worse, text: parts.join(' ') }
}

/** Thay đổi tỷ lệ xác nhận so với năm so sánh, theo điểm %: "▼ 40 điểm % so với năm 2025-2026". */
export function rateChange(now: number | null, then: number | null, year = 'trước') {
  if (now == null || then == null) return null
  const diff = Math.round((now - then) * 10) / 10
  if (diff === 0) return { diff, text: `Bằng năm ${year}`, short: 'Không đổi' }
  const value = Math.abs(diff).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  const arrow = diff > 0 ? '▲' : '▼'
  return {
    diff,
    text: `${arrow} ${value} điểm % so với năm ${year}`,
    short: `${arrow} ${value} điểm %`,
  }
}

/** Các năm được chọn mặc định: năm so sánh và năm đang xem, theo thứ tự thời gian. */
export function defaultYears(data: AdmissionInsights) {
  return data.years.filter((y) => y === data.selected_year || y === data.previous_year)
}

interface YearRate {
  admitted: number
  confirmed: number
  declined: number
}

/** Bảng ngành × năm: tỷ lệ xác nhận nhập học của từng ngành ở các năm người xem chọn. */
export function rateTable(data: AdmissionInsights, picked: string[]) {
  const cells = new Map<string, YearRate>()
  const names = new Map<string, string>()
  const overall = new Map<string, YearRate>()
  for (const item of data.major_years) {
    if (!picked.includes(item.year_label)) continue
    cells.set(`${item.major_code}|${item.year_label}`, item)
    names.set(item.major_code, item.major_name)
    const sum = overall.get(item.year_label) ?? { admitted: 0, confirmed: 0, declined: 0 }
    overall.set(item.year_label, {
      admitted: sum.admitted + item.admitted,
      confirmed: sum.confirmed + item.confirmed,
      declined: sum.declined + item.declined,
    })
  }
  const first = picked[0]
  const last = picked[picked.length - 1]
  const rate = (cell: YearRate | undefined) => (cell ? ratio(cell.confirmed, cell.admitted) : null)
  const rows = [...names].map(([code, name]) => {
    const years = picked.map((year) => cells.get(`${code}|${year}`))
    const change =
      picked.length > 1 && first && last
        ? rateChange(rate(cells.get(`${code}|${last}`)), rate(cells.get(`${code}|${first}`)))
        : null
    return { code, name, years, change, last: rate(cells.get(`${code}|${last}`)) }
  })
  // Ngành giữ chân kém nhất ở năm cuối được chọn lên đầu; ngành không có số liệu năm đó xuống cuối.
  rows.sort((a, b) => (a.last ?? 101) - (b.last ?? 101) || a.name.localeCompare(b.name, 'vi'))
  const total = picked.map((year) => overall.get(year))
  const totalChange =
    picked.length > 1 ? rateChange(rate(total[total.length - 1]), rate(total[0])) : null
  return { rows, total, totalChange }
}

function RateCell({ cell }: { cell: YearRate | undefined }) {
  if (!cell?.admitted) return <span className="text-slate-400">—</span>
  const value = ratio(cell.confirmed, cell.admitted) ?? 0
  return (
    <div
      className="ml-auto w-24 space-y-1"
      title={`${formatNumber(cell.confirmed)}/${formatNumber(cell.admitted)} thí sinh trúng tuyển đã xác nhận; ${formatNumber(cell.declined)} từ chối hoặc rút`}
    >
      <div className="flex items-baseline justify-end gap-1.5">
        <span className="font-semibold text-slate-900">{pct(cell.confirmed, cell.admitted)}</span>
        <span className="text-[11px] text-slate-500">
          {formatNumber(cell.confirmed)}/{formatNumber(cell.admitted)}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100">
        <div
          className="h-1.5 rounded-full"
          style={{ width: `${value}%`, backgroundColor: COLORS.current }}
        />
      </div>
    </div>
  )
}

function ChangeCell({ change }: { change: ReturnType<typeof rateChange> }) {
  if (!change) return <span className="text-slate-400">—</span>
  const tone =
    change.diff > 0 ? 'text-emerald-700' : change.diff < 0 ? 'text-rose-700' : 'text-slate-500'
  return <span className={`whitespace-nowrap font-medium ${tone}`}>{change.short}</span>
}

function RateByMajorCard({ data }: { data: AdmissionInsights }) {
  const [picked, setPicked] = useState(() => defaultYears(data))
  const years = data.years.filter((y) => picked.includes(y))
  const { rows, total, totalChange } = rateTable(data, years)
  const first = years[0]
  const last = years[years.length - 1]

  function toggle(year: string) {
    setPicked((prev) =>
      prev.includes(year)
        ? prev.length > 1
          ? prev.filter((y) => y !== year)
          : prev
        : [...prev, year]
    )
  }

  return (
    <Card
      title="Tỷ lệ xác nhận nhập học theo ngành qua các năm"
      subtitle="Chọn các năm cần so sánh; ngành giữ chân thí sinh kém nhất ở năm cuối được chọn nằm trên cùng"
    >
      <div className="space-y-3 p-4">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Chọn năm so sánh"
        >
          <span className="text-xs text-slate-500">Năm:</span>
          {data.years.map((year) => {
            const on = picked.includes(year)
            return (
              <button
                key={year}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(year)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  on
                    ? 'border-rose-700 bg-rose-800 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {year}
              </button>
            )
          })}
          {picked.length < data.years.length && (
            <button
              type="button"
              onClick={() => setPicked(data.years)}
              className="text-xs font-medium text-primary hover:underline"
            >
              Chọn tất cả
            </button>
          )}
        </div>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table
              className="w-full text-left text-sm"
              style={{ minWidth: `${14 + years.length * 7 + (years.length > 1 ? 8 : 0)}rem` }}
            >
              <thead className="text-xs text-slate-500">
                <tr className="border-b border-slate-100">
                  <th className="py-2 pr-3 font-medium">Ngành</th>
                  {years.map((year) => (
                    <th key={year} className="py-2 pr-3 text-right font-medium">
                      {year}
                      {year === data.selected_year && (
                        <span className="block font-normal text-slate-400">đang xem</span>
                      )}
                    </th>
                  ))}
                  {years.length > 1 && (
                    <th className="py-2 text-right font-medium">
                      Thay đổi
                      <span className="block font-normal text-slate-400">
                        {first} → {last}
                      </span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100" data-testid="enrollment-by-major">
                {rows.map((row) => (
                  <tr key={row.code}>
                    <td className="max-w-60 truncate py-2 pr-3 text-slate-700" title={row.name}>
                      {row.name}
                    </td>
                    {row.years.map((cell, i) => (
                      <td key={years[i]} className="py-2 pr-3 text-right tabular-nums">
                        <RateCell cell={cell} />
                      </td>
                    ))}
                    {years.length > 1 && (
                      <td className="py-2 text-right tabular-nums">
                        <ChangeCell change={row.change} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200">
                  <td className="py-2 pr-3 font-semibold text-slate-900">Toàn trường</td>
                  {total.map((cell, i) => (
                    <td key={years[i]} className="py-2 pr-3 text-right tabular-nums">
                      <RateCell cell={cell} />
                    </td>
                  ))}
                  {years.length > 1 && (
                    <td className="py-2 text-right tabular-nums">
                      <ChangeCell change={totalChange} />
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <EmptyState title="Các năm đã chọn chưa có thí sinh trúng tuyển" />
        )}
        <p className="text-xs text-slate-500">
          Tỷ lệ = số đã xác nhận nhập học / số trúng tuyển. Thay đổi tính theo điểm %. Chưa có chỉ
          tiêu theo ngành nên chưa so được số nhập học với chỉ tiêu.
        </p>
      </div>
    </Card>
  )
}

function ConfirmationTrendCard({ data }: { data: AdmissionInsights }) {
  const series = data.confirmation_season.filter((s) => s.points.length)
  const selectedEmpty = !series.some((s) => s.year_label === data.selected_year)
  return (
    <Card
      title="Tiến độ xác nhận nhập học"
      subtitle="Số thí sinh xác nhận cộng dồn theo ngày, so với năm so sánh"
    >
      <div className="p-4">
        {series.length ? (
          <div className="space-y-2">
            {selectedEmpty && (
              <p className="text-xs text-slate-600">
                Năm {data.selected_year} chưa có thí sinh xác nhận nhập học; đường dưới đây là các
                năm trước để đối chiếu khi mùa nhập học bắt đầu.
              </p>
            )}
            <SeasonLineChart series={series} selected={data.selected_year} unit="thí sinh" />
          </div>
        ) : (
          <EmptyState title="Chưa có ngày xác nhận nhập học" />
        )}
      </div>
    </Card>
  )
}

function ScoreAnswerCard({ data }: { data: AdmissionInsights }) {
  const { methods, method, setMethod } = useScoreMethod(data)
  const bins = (method?.bins ?? []).filter((b) => b.admitted > 0)
  return (
    <Card
      title="Xác nhận nhập học theo khoảng điểm"
      subtitle={
        method
          ? `Thí sinh điểm cao có bỏ trường không · ${method.method_name}`
          : 'Thí sinh điểm cao có bỏ trường không'
      }
      right={<ScoreMethodPicker methods={methods} method={method} onChange={setMethod} />}
    >
      {method && bins.length ? (
        <div className="space-y-3 p-4">
          <Legend items={ANSWER_SERIES.map(({ label, color }) => ({ label, color }))} />
          <ul className="space-y-2">
            {[...bins].reverse().map((b) => {
              const awaiting = b.admitted - b.confirmed - b.declined
              const band = bandLabel(b)
              return (
                <li
                  key={b.score_from}
                  className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm"
                >
                  <span className="tabular-nums text-slate-700">
                    {band} điểm
                    <span className="block text-xs text-slate-500">
                      {formatNumber(b.admitted)} trúng tuyển
                    </span>
                  </span>
                  <SegmentBar
                    label={`${band} điểm: đã xác nhận ${b.confirmed}, từ chối ${b.declined}, chưa trả lời ${awaiting}`}
                    segments={[
                      { value: b.confirmed, color: COLORS.current, label: 'confirmed' },
                      { value: b.declined, color: COLORS.rejected, label: 'declined' },
                      { value: awaiting, color: COLORS.neutral, label: 'awaiting' },
                    ]}
                  />
                  <span className="text-right font-semibold tabular-nums text-slate-900">
                    {pct(b.confirmed, b.admitted)}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="text-xs text-slate-600">
            {scaleNote(method)} Tỷ lệ = đã xác nhận / trúng tuyển trong khoảng điểm.
            {method.score_missing > 0 &&
              ` ${formatNumber(method.score_missing)} hồ sơ đã có kết quả nhưng chưa có điểm.`}
          </p>
        </div>
      ) : (
        <EmptyState
          title={
            method
              ? `Chưa có điểm của thí sinh trúng tuyển theo ${method.method_name}`
              : 'Chưa có điểm của thí sinh trúng tuyển'
          }
        />
      )}
    </Card>
  )
}

export function AdmissionsEnrollmentView() {
  return (
    <AdmissionsInsightsPage
      title="Phân tích nhập học"
      description="Ai trúng tuyển mà không vào học, ngành nào giữ chân thí sinh kém"
      icon={<UserCheck />}
      conclusion={enrollmentConclusion}
    >
      {(data) => (
        <>
          <RateByMajorCard key={`${data.selected_year}|${data.previous_year}`} data={data} />
          <div className="grid gap-4 xl:grid-cols-2">
            <ScoreAnswerCard data={data} />
            <ConfirmationTrendCard data={data} />
          </div>
          <Card
            title="Trúng tuyển, chưa trả lời"
            subtitle="Thí sinh điểm cao ở trên cùng, nên liên hệ trước"
          >
            <div className="p-4">
              <CaseTable
                cases={data.awaiting_cases}
                total={data.totals.awaiting}
                empty="Không còn thí sinh trúng tuyển nào chưa trả lời"
                showScore
              />
            </div>
          </Card>
        </>
      )}
    </AdmissionsInsightsPage>
  )
}
