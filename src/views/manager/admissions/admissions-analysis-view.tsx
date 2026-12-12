'use client'

import { BarChart3 } from 'lucide-react'

import type { AdmissionInsights } from '@/api/manager/admissions-insights'
import { Card, EmptyState, formatNumber } from '@/components/page/page-parts'

import {
  AdmissionsInsightsPage,
  COLORS,
  DeltaTag,
  Legend,
  SERIES_COLORS,
  SegmentBar,
  change,
  dayMonth,
  pct,
} from './insights-shell'

/** "Năm 2026-2027: 175 hồ sơ của 170 thí sinh, tăng 25% so với năm trước (140). …" */
export function analysisConclusion(data: AdmissionInsights) {
  const { totals, previous_same_period: then, majors } = data
  let first = `Năm ${data.selected_year}: ${formatNumber(totals.applications)} hồ sơ của ${formatNumber(totals.applicants)} thí sinh`
  const diff = change(totals.applications, then)
  if (diff && then != null) {
    const verb =
      diff === '0%'
        ? 'bằng'
        : diff.startsWith('−')
          ? `giảm ${diff.slice(1)}`
          : `tăng ${diff.slice(1)}`
    first += `, ${verb} so với cùng kỳ năm ${data.previous_year} (${formatNumber(then)} hồ sơ tới ${dayMonth(data.compare_until)})`
  }
  const parts = [`${first}.`]
  const compared = majors.filter((m) => m.previous_applications)
  if (compared.length > 1) {
    const sorted = [...compared].sort(
      (a, b) =>
        a.applications / a.previous_applications! - b.applications / b.previous_applications!
    )
    const worst = sorted[0]!
    const best = sorted[sorted.length - 1]!
    parts.push(
      `Tăng mạnh nhất: ${best.major_name} (${change(best.applications, best.previous_applications)}); giảm nhiều nhất: ${worst.major_name} (${change(worst.applications, worst.previous_applications)}).`
    )
  }
  parts.push(`${pct(totals.first_choice, totals.applications)} hồ sơ chọn ngành làm nguyện vọng 1.`)
  const falling = then != null && totals.applications < then
  return { healthy: !falling, text: parts.join(' ') }
}

function MajorCompareCard({ data }: { data: AdmissionInsights }) {
  const max = Math.max(
    1,
    ...data.majors.flatMap((m) => [m.applications, m.previous_applications ?? 0])
  )
  return (
    <Card
      title="Hồ sơ theo ngành, so với cùng kỳ năm so sánh"
      subtitle={`Thanh trên là năm đang xem, thanh dưới là năm so sánh tính tới ${dayMonth(data.compare_until)}`}
    >
      <div className="space-y-3 p-4">
        <Legend
          items={[
            { label: `Năm ${data.selected_year}`, color: COLORS.current },
            ...(data.previous_year
              ? [{ label: `Năm ${data.previous_year} (cùng kỳ)`, color: COLORS.previous }]
              : []),
          ]}
        />
        <ul className="space-y-3" data-testid="major-compare">
          {data.majors.map((m) => (
            <li
              key={m.major_code}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,15rem)_1fr_auto]"
            >
              <span
                className="col-span-full truncate text-slate-700 sm:col-span-1"
                title={m.major_name}
              >
                {m.major_name}
              </span>
              <div className="space-y-1">
                <div
                  className="h-2.5 rounded-r"
                  style={{
                    width: `${(m.applications / max) * 100}%`,
                    backgroundColor: COLORS.current,
                  }}
                  role="img"
                  aria-label={`${m.major_name} năm ${data.selected_year}: ${formatNumber(m.applications)} hồ sơ`}
                />
                {m.previous_applications != null && (
                  <div
                    className="h-1.5 rounded-r"
                    style={{
                      width: `${(m.previous_applications / max) * 100}%`,
                      backgroundColor: COLORS.previous,
                    }}
                    role="img"
                    aria-label={`${m.major_name} năm ${data.previous_year}: ${formatNumber(m.previous_applications)} hồ sơ`}
                  />
                )}
              </div>
              <span className="flex items-center justify-end gap-2 tabular-nums">
                <span className="font-semibold text-slate-900">{formatNumber(m.applications)}</span>
                <span className="w-12 text-right">
                  <DeltaTag value={change(m.applications, m.previous_applications)} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

function MethodMixCard({ data }: { data: AdmissionInsights }) {
  const methods = data.methods
  const color = (code: string) =>
    SERIES_COLORS[methods.findIndex((m) => m.method_code === code) % SERIES_COLORS.length]!
  return (
    <Card title="Phương thức xét tuyển trong từng ngành" subtitle="Tỷ trọng hồ sơ theo phương thức">
      <div className="space-y-3 p-4">
        <Legend
          items={methods.map((m) => ({
            label: `${m.method_name} (${pct(m.applications, data.totals.applications)})`,
            color: color(m.method_code),
          }))}
        />
        <ul className="space-y-2">
          {data.majors.map((major) => {
            const shares = data.method_by_major.filter((s) => s.major_code === major.major_code)
            const description = shares
              .map((s) => {
                const name = methods.find((m) => m.method_code === s.method_code)?.method_name
                return `${name}: ${pct(s.applications, major.applications)}`
              })
              .join(', ')
            return (
              <li
                key={major.major_code}
                className="grid grid-cols-1 items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,15rem)_1fr]"
              >
                <span
                  className="col-span-full truncate text-slate-700 sm:col-span-1"
                  title={major.major_name}
                >
                  {major.major_name}
                </span>
                <SegmentBar
                  label={`${major.major_name}: ${description}`}
                  segments={shares.map((s) => ({
                    value: s.applications,
                    color: color(s.method_code),
                    label: s.method_code,
                  }))}
                />
              </li>
            )
          })}
        </ul>
      </div>
    </Card>
  )
}

function FirstChoiceCard({ data }: { data: AdmissionInsights }) {
  const rows = [...data.majors].sort(
    (a, b) => b.first_choice / (b.applications || 1) - a.first_choice / (a.applications || 1)
  )
  return (
    <Card
      title="Tỷ lệ chọn làm nguyện vọng 1"
      subtitle="Ngành được chọn đầu tiên nhiều là ngành thí sinh thật sự muốn vào"
    >
      <ul className="space-y-2 p-4">
        {rows.map((m) => (
          <li
            key={m.major_code}
            className="grid grid-cols-[1fr_3rem] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,15rem)_1fr_3rem]"
          >
            <span
              className="col-span-full truncate text-slate-700 sm:col-span-1"
              title={m.major_name}
            >
              {m.major_name}
            </span>
            <div className="h-2.5 rounded-full bg-slate-100">
              <div
                className="h-2.5 rounded-full"
                style={{
                  width: `${(m.first_choice / (m.applications || 1)) * 100}%`,
                  backgroundColor: COLORS.current,
                }}
              />
            </div>
            <span className="text-right font-semibold tabular-nums text-slate-900">
              {pct(m.first_choice, m.applications)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ProvinceCard({ data }: { data: AdmissionInsights }) {
  const max = Math.max(1, ...data.provinces.map((p) => p.applicants))
  const known = data.totals.applicants - data.province_missing
  return (
    <Card title="Thí sinh theo tỉnh" subtitle="10 tỉnh có nhiều thí sinh nhất">
      {data.provinces.length ? (
        <div className="space-y-2 p-4">
          <ul className="space-y-2">
            {data.provinces.map((p) => (
              <li
                key={p.province}
                className="grid grid-cols-[minmax(0,9rem)_1fr_4.5rem] items-center gap-3 text-sm"
              >
                <span className="truncate text-slate-700">{p.province}</span>
                <div
                  className="h-2.5 rounded-r"
                  style={{
                    width: `${(p.applicants / max) * 100}%`,
                    backgroundColor: COLORS.current,
                  }}
                />
                <span className="text-right tabular-nums">
                  <span className="font-semibold text-slate-900">{formatNumber(p.applicants)}</span>
                  <span className="ml-1 text-xs text-slate-500">{pct(p.applicants, known)}</span>
                </span>
              </li>
            ))}
          </ul>
          {data.province_missing > 0 && (
            <p className="text-xs text-slate-500">
              {formatNumber(data.province_missing)} thí sinh chưa có tỉnh trong hồ sơ.
            </p>
          )}
        </div>
      ) : (
        <EmptyState
          title="Hồ sơ chưa có tỉnh của thí sinh"
          description="Biểu đồ hiện khi file hồ sơ có cột tỉnh/thành phố."
        />
      )}
    </Card>
  )
}

export function AdmissionsAnalysisView() {
  return (
    <AdmissionsInsightsPage
      title="Phân tích tuyển sinh"
      description="Hồ sơ đến từ đâu, ngành nào thu hút thí sinh, so với các năm khác"
      icon={<BarChart3 />}
      conclusion={analysisConclusion}
    >
      {(data) => (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <MajorCompareCard data={data} />
            <MethodMixCard data={data} />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <FirstChoiceCard data={data} />
            <ProvinceCard data={data} />
          </div>
        </>
      )}
    </AdmissionsInsightsPage>
  )
}
