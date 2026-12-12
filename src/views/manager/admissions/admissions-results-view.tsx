'use client'

import { ClipboardList } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { AdmissionInsights } from '@/api/manager/admissions-insights'
import { Card, EmptyState, formatNumber } from '@/components/page/page-parts'

import {
  AdmissionsInsightsPage,
  COLORS,
  CaseTable,
  Legend,
  ScoreMethodPicker,
  SegmentBar,
  pct,
  ratio,
  scaleNote,
  score,
  useScoreMethod,
} from './insights-shell'

const RESULT_SERIES = [
  { key: 'admitted', label: 'Trúng tuyển', color: COLORS.current },
  { key: 'rejected', label: 'Không trúng tuyển', color: COLORS.rejected },
  { key: 'pending', label: 'Chưa có kết quả', color: COLORS.neutral },
] as const

export function resultsConclusion(data: AdmissionInsights) {
  const { totals, previous_totals: before } = data
  const parts = [
    `Đã có kết quả ${formatNumber(totals.decided)}/${formatNumber(totals.applications)} hồ sơ (${pct(totals.decided, totals.applications)}).`,
  ]
  if (totals.decided) {
    parts.push(
      `Trúng tuyển ${formatNumber(totals.admitted)}, tỷ lệ ${pct(totals.admitted, totals.decided)}` +
        (before?.decided
          ? ` (năm ${data.previous_year}: ${pct(before.admitted, before.decided)}).`
          : '.')
    )
  }
  const oldest = data.pending_cases[0]?.days_waiting
  if (totals.pending) {
    parts.push(
      `Còn ${formatNumber(totals.pending)} hồ sơ chưa có kết quả` +
        (oldest != null ? `, lâu nhất đã chờ ${formatNumber(oldest)} ngày.` : '.')
    )
  }
  return { healthy: totals.pending === 0, text: parts.join(' ') }
}

function ResultsByMajorCard({ data }: { data: AdmissionInsights }) {
  const rows = [...data.majors].sort(
    (a, b) => (ratio(b.admitted, b.decided) ?? -1) - (ratio(a.admitted, a.decided) ?? -1)
  )
  return (
    <Card title="Kết quả theo ngành" subtitle="Xếp theo tỷ lệ trúng tuyển trên hồ sơ đã có kết quả">
      <div className="space-y-3 p-4">
        <Legend items={RESULT_SERIES.map(({ label, color }) => ({ label, color }))} />
        <ul className="space-y-2" data-testid="results-by-major">
          {rows.map((m) => (
            <li
              key={m.major_code}
              className="grid grid-cols-[1fr_4.5rem] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,15rem)_1fr_5.5rem]"
            >
              <span
                className="col-span-full truncate text-slate-700 sm:col-span-1"
                title={m.major_name}
              >
                {m.major_name}
              </span>
              <SegmentBar
                label={`${m.major_name}: ${RESULT_SERIES.map((s) => `${s.label} ${formatNumber(m[s.key])}`).join(', ')}`}
                segments={RESULT_SERIES.map((s) => ({
                  value: m[s.key],
                  color: s.color,
                  label: s.key,
                }))}
              />
              <span className="text-right tabular-nums">
                <span className="font-semibold text-slate-900">{pct(m.admitted, m.decided)}</span>
                <span className="ml-1 whitespace-nowrap text-xs text-slate-500">trúng</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

function ScoreDistributionCard({ data }: { data: AdmissionInsights }) {
  const { methods, method, setMethod } = useScoreMethod(data)
  const rows = (method?.bins ?? []).map((b) => ({ ...b, label: score(b.score_from) }))
  const peak = Math.max(1, ...rows.map((r) => r.admitted + r.rejected))
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((m) => Math.ceil(peak / m) <= 5) ?? 200
  const yTicks = Array.from({ length: Math.ceil(peak / step) + 1 }, (_, i) => i * step)
  const minAdmitted = method?.min_admitted_score ?? null
  const missing = method?.score_missing ?? 0
  return (
    <Card
      title="Phân bố điểm xét tuyển"
      subtitle={
        method
          ? `Số hồ sơ đã có kết quả theo khoảng điểm · ${method.method_name}`
          : 'Số hồ sơ đã có kết quả theo khoảng điểm'
      }
      right={<ScoreMethodPicker methods={methods} method={method} onChange={setMethod} />}
    >
      {rows.length ? (
        <div className="space-y-3 p-4">
          <Legend
            items={[
              { label: 'Trúng tuyển', color: COLORS.current },
              { label: 'Không trúng tuyển', color: COLORS.rejected },
            ]}
          />
          <div className="h-60 w-full min-w-0 [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 480, height: 240 }}
            >
              <BarChart data={rows} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#eef0f3" />
                <XAxis
                  dataKey="label"
                  axisLine={{ stroke: '#d4d8de' }}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis
                  ticks={yTicks}
                  domain={[0, yTicks[yTicks.length - 1]!]}
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted))' }}
                  content={({ active, label }) => {
                    const row = rows.find((r) => r.label === label)
                    if (!active || !row || !(row.admitted + row.rejected)) return null
                    return (
                      <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
                        <p className="mb-1 font-semibold">
                          Từ {score(row.score_from)} đến dưới {score(row.score_to)} điểm
                        </p>
                        <p>Trúng tuyển: {formatNumber(row.admitted)}</p>
                        <p>Không trúng tuyển: {formatNumber(row.rejected)}</p>
                      </div>
                    )
                  }}
                />
                <Bar
                  dataKey="admitted"
                  stackId="s"
                  fill={COLORS.current}
                  stroke="#fff"
                  strokeWidth={1}
                />
                <Bar
                  dataKey="rejected"
                  stackId="s"
                  fill={COLORS.rejected}
                  stroke="#fff"
                  strokeWidth={1}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-600">
            {method && `${scaleNote(method)} `}
            {minAdmitted != null
              ? `Điểm trúng tuyển thấp nhất năm ${data.selected_year}: ${score(minAdmitted)}.`
              : 'Chưa có hồ sơ trúng tuyển.'}
            {missing > 0 && ` ${formatNumber(missing)} hồ sơ đã có kết quả nhưng chưa có điểm.`}
          </p>
        </div>
      ) : (
        <EmptyState
          title="Chưa có điểm của hồ sơ đã có kết quả"
          description="Biểu đồ hiện khi hồ sơ có kết quả xét tuyển và điểm xét tuyển."
        />
      )}
    </Card>
  )
}

/** Chênh lệch điểm so với năm trước, viết thành chữ: "Tăng 1,41 điểm" / "Giảm 0,2 điểm". */
export function scoreChange(now: number | null, then: number | null) {
  if (now == null || then == null) return null
  const diff = Math.round((now - then) * 100) / 100
  if (diff === 0) return { diff, text: 'Không đổi' }
  return { diff, text: `${diff > 0 ? 'Tăng' : 'Giảm'} ${score(Math.abs(diff))} điểm` }
}

/** Bảng điểm trúng tuyển thấp nhất của từng ngành: năm trước, năm đang xem và mức thay đổi. */
function CutoffCard({ data }: { data: AdmissionInsights }) {
  const rows = data.majors
    .filter((m) => m.min_admitted_score != null || m.previous_min_admitted_score != null)
    .map((m) => ({
      ...m,
      change: scoreChange(m.min_admitted_score, m.previous_min_admitted_score),
    }))
    // Ngành đổi nhiều nhất ở trên; ngành chưa so được xuống cuối.
    .sort((a, b) => Math.abs(b.change?.diff ?? -1) - Math.abs(a.change?.diff ?? -1))
  const hasNow = rows.some((m) => m.min_admitted_score != null)
  return (
    <Card
      title="Điểm trúng tuyển thấp nhất theo ngành"
      subtitle="Điểm của thí sinh trúng tuyển có điểm thấp nhất; ngành thay đổi nhiều nhất ở trên cùng"
    >
      {rows.length ? (
        <div className="space-y-3 p-4">
          {!hasNow && (
            <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Năm {data.selected_year} chưa có thí sinh trúng tuyển; điểm năm nay sẽ hiện khi có kết
              quả xét tuyển.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr className="border-b border-slate-100">
                  <th className="py-2 pr-3 font-medium">Ngành</th>
                  <th className="py-2 pr-3 text-right font-medium">
                    {data.previous_year ? `Năm ${data.previous_year}` : 'Năm trước'}
                  </th>
                  <th className="py-2 pr-3 text-right font-medium">Năm {data.selected_year}</th>
                  <th className="py-2 text-right font-medium">Tăng/giảm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100" data-testid="cutoff-rows">
                {rows.map((m) => (
                  <tr key={m.major_code}>
                    <td className="max-w-56 truncate py-2 pr-3 text-slate-700" title={m.major_name}>
                      {m.major_name}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-slate-600">
                      {m.previous_min_admitted_score == null
                        ? '—'
                        : score(m.previous_min_admitted_score)}
                    </td>
                    <td className="py-2 pr-3 text-right font-semibold tabular-nums text-slate-900">
                      {m.min_admitted_score == null ? (
                        <span className="font-normal text-slate-400">Chưa có</span>
                      ) : (
                        score(m.min_admitted_score)
                      )}
                    </td>
                    <td className="whitespace-nowrap py-2 text-right tabular-nums">
                      {m.change ? (
                        <span
                          className={
                            m.change.diff > 0
                              ? 'text-emerald-700'
                              : m.change.diff < 0
                                ? 'text-rose-700'
                                : 'text-slate-500'
                          }
                        >
                          <span aria-hidden="true">
                            {m.change.diff > 0 ? '▲ ' : m.change.diff < 0 ? '▼ ' : ''}
                          </span>
                          {m.change.text}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Điểm tăng nghĩa là năm đang xem khó trúng tuyển vào ngành hơn năm so sánh.
          </p>
        </div>
      ) : (
        <EmptyState title="Chưa có điểm trúng tuyển để so sánh" />
      )}
    </Card>
  )
}

function MethodRateCard({ data }: { data: AdmissionInsights }) {
  return (
    <Card title="Tỷ lệ trúng tuyển theo phương thức" subtitle="Trên số hồ sơ đã có kết quả">
      <ul className="space-y-3 p-4">
        {data.methods.map((m) => (
          <li key={m.method_code} className="text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-slate-700">{m.method_name}</span>
              <span className="tabular-nums">
                <span className="font-semibold text-slate-900">{pct(m.admitted, m.decided)}</span>
                <span className="ml-2 text-xs text-slate-500">
                  {formatNumber(m.admitted)}/{formatNumber(m.decided)} hồ sơ
                </span>
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-slate-100">
              <div
                className="h-2 rounded-full"
                style={{
                  width: `${ratio(m.admitted, m.decided) ?? 0}%`,
                  backgroundColor: COLORS.current,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function AdmissionsResultsView() {
  return (
    <AdmissionsInsightsPage
      title="Kết quả xét tuyển"
      description="Xét đến đâu, ngành nào trúng tuyển nhiều, điểm trúng tuyển thực tế ra sao"
      icon={<ClipboardList />}
      conclusion={resultsConclusion}
    >
      {(data) => (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <ResultsByMajorCard data={data} />
            <ScoreDistributionCard data={data} />
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <CutoffCard data={data} />
            <MethodRateCard data={data} />
          </div>
          <Card title="Hồ sơ chưa có kết quả" subtitle="Hồ sơ chờ lâu nhất ở trên cùng">
            <div className="p-4">
              <CaseTable
                cases={data.pending_cases}
                total={data.totals.pending}
                empty="Tất cả hồ sơ đã có kết quả"
              />
            </div>
          </Card>
        </>
      )}
    </AdmissionsInsightsPage>
  )
}
