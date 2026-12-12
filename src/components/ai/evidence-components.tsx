'use client'

import { AlertTriangle, BarChart3, Database, Info, ShieldAlert } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { chartBrand } from '@/components/charts/chart-format'
import type {
  AnyEvidenceItem,
  BusinessImpact,
  DecisionUncertainty,
  EvidenceItem,
  EvidenceStrength,
  SupportingEvidence,
} from '@/types/ai'

function isGoldEvidence(item: AnyEvidenceItem): item is EvidenceItem {
  return 'dataset_key' in item && 'gold_snapshot_id' in item
}

function formatMetricValue(value: unknown): string {
  if (value == null) return '—'
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? value.toLocaleString('vi-VN')
      : value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })
  }
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

const DATASET_LABELS_VI: Record<string, string> = {
  'gold.academic_summary': 'Dữ liệu tổng hợp đào tạo',
  'gold.course_performance': 'Dữ liệu kết quả học phần',
  'gold.admissions_summary': 'Dữ liệu tổng hợp tuyển sinh',
  'gold.hr_summary': 'Dữ liệu tổng hợp nhân sự',
}

function formatDatasetLabel(key: string): string {
  return DATASET_LABELS_VI[key.trim().toLowerCase()] ?? 'Dữ liệu đã công bố'
}

function formatUnitVi(unit?: string): string | undefined {
  if (!unit) return undefined
  const lower = unit.toLowerCase()
  if (lower.includes('records_per_scope') || lower.includes('record')) return 'bản ghi'
  if (lower.includes('enrollment')) return 'lượt đăng ký'
  if (lower.startsWith('distinct_')) return undefined
  if (lower.includes('percent') || lower === '%') return '%'
  return unit
}

function formatDateVi(raw?: string | null): string {
  if (!raw) return 'chưa rõ ngày'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10)
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

const METRIC_LABELS_VI: Record<string, string> = {
  record_count: 'Số lượng',
  total_enrollments: 'Tổng lượt đăng ký',
  graded_count: 'Đã có điểm',
  passed_count: 'Đạt',
  failed_count: 'Không đạt',
  pending_count: 'Chưa có điểm',
  pass_rate: 'Tỷ lệ đạt (%)',
  failure_rate: 'Tỷ lệ không đạt (%)',
  grade_completion_rate: 'Tỷ lệ hoàn tất điểm (%)',
  result_items_count: 'Số mục được nêu',
  evidence_count: 'Số nguồn số liệu đã dùng',
  course_performance: 'Lượt đăng ký',
  course_class_performance: 'Lượt đăng ký',
  distinct_count: 'Số lượng',
  source_upload_count: 'Số file đã tải lên',
  affected_count: 'Số đối tượng bị ảnh hưởng',
  total_courses: 'Số học phần',
  flagged_courses: 'Số học phần cần chú ý',
  affected_students: 'Số sinh viên bị ảnh hưởng',
  fail_rate: 'Tỷ lệ không đạt (%)',
  fail_rate_pct: 'Tỷ lệ không đạt (%)',
}

/** Nhãn tiếng Việt của chỉ số; chỉ số chưa có tên nghiệp vụ thì trả về null để không hiện. */
function metricLabelOrNull(key: string): string | null {
  const normalized = key.trim().toLowerCase()
  if (normalized.startsWith('record_count')) return 'Số lượng'
  return METRIC_LABELS_VI[normalized] ?? null
}

function formatMetricLabel(key: string): string {
  return metricLabelOrNull(key) ?? 'Chỉ số'
}

const DIMENSION_LABELS: [key: string, axis: string, prefix: string][] = [
  ['class_code', 'lớp học phần', 'Lớp '],
  ['course_code', 'học phần', ''],
  ['entity', 'đối tượng', ''],
  ['semester_code', 'học kỳ', 'HK '],
]

const STRENGTH_LABELS: Record<EvidenceStrength, { label: string; className: string }> = {
  STRONG: {
    label: 'Bằng chứng mạnh',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  MODERATE: { label: 'Bằng chứng trung bình', className: 'bg-sky-50 text-sky-800 border-sky-200' },
  WEAK: { label: 'Bằng chứng yếu', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  INSUFFICIENT: {
    label: 'Chưa đủ bằng chứng',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
  },
}

export function EvidenceCards({
  businessImpact,
  evidence,
}: {
  businessImpact?: BusinessImpact | null
  evidence?: AnyEvidenceItem[]
}) {
  const cards: Array<{ id: string; label: string; value: string; unit?: string }> = []

  if (businessImpact?.quantified_metrics) {
    for (const [key, val] of Object.entries(businessImpact.quantified_metrics)) {
      const label = metricLabelOrNull(key)
      if (label && val !== null && val !== undefined && typeof val !== 'object') {
        cards.push({
          id: `impact-${key}`,
          label,
          value: formatMetricValue(val),
        })
      }
    }
  }

  if (cards.length === 0 && evidence && evidence.length > 0) {
    for (let idx = 0; idx < evidence.length && cards.length < 6; idx++) {
      const item = evidence[idx]
      if (!item) continue
      if (isGoldEvidence(item)) {
        if (!metricLabelOrNull(item.metric_key)) continue
        cards.push({
          id: item.evidence_id ?? `ev-${idx}`,
          label: formatMetricLabel(item.metric_key),
          value: formatMetricValue(item.metric_value),
          unit: formatUnitVi(item.counting_unit),
        })
      } else if (item.metric_value != null && metricLabelOrNull(item.view_key)) {
        cards.push({
          id: item.evidence_id ?? `gov-${idx}`,
          label: formatMetricLabel(item.view_key),
          value: formatMetricValue(item.metric_value),
        })
      }
    }
  }

  if (cards.length === 0) return null

  return (
    <div
      className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
      data-testid="evidence-cards"
    >
      {cards.map((card) => (
        <div
          key={card.id}
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
        >
          <p className="truncate text-[11px] font-medium text-slate-500" title={card.label}>
            {card.label}
          </p>
          <p className="mt-1 truncate text-base font-semibold text-slate-900">
            {card.value}
            {card.unit ? (
              <span className="ml-1 text-xs font-normal text-slate-500">{card.unit}</span>
            ) : null}
          </p>
        </div>
      ))}
    </div>
  )
}

export function EvidenceChart({
  domainResults,
  evidence,
}: {
  domainResults?: Record<string, unknown>[]
  evidence?: AnyEvidenceItem[]
}) {
  // Chỉ dựng biểu đồ từ dữ liệu số thực tế của Backend, không bao giờ hardcode.
  let chartData: Array<{ name: string; value: number }> = []
  let valueLabel = 'Giá trị'
  let axisLabel = ''

  if (domainResults && domainResults.length >= 2) {
    const sample = domainResults[0] ?? {}
    const keys = Object.keys(sample)
    const labelKey = keys.find((k) => typeof sample[k] === 'string')
    const numericKey = keys.find((k) => typeof sample[k] === 'number')
    if (labelKey && numericKey && metricLabelOrNull(numericKey)) {
      valueLabel = formatMetricLabel(numericKey)
      chartData = domainResults
        .slice(0, 10)
        .filter((row) => typeof row[numericKey] === 'number')
        .map((row) => ({
          name: formatMetricValue(row[labelKey]),
          value: Number(row[numericKey]),
        }))
    }
  } else if (evidence && evidence.length >= 2) {
    const goldItems = evidence.filter(isGoldEvidence)
    const uniqueMetricKeys = new Set(goldItems.map((item) => item.metric_key))
    const first = goldItems[0]
    // Chỉ vẽ khi cùng một chỉ số có tên nghiệp vụ và các cột phân biệt được (theo lớp, học phần...).
    if (
      goldItems.length >= 2 &&
      uniqueMetricKeys.size === 1 &&
      first &&
      metricLabelOrNull(first.metric_key)
    ) {
      const dimension = DIMENSION_LABELS.find(([key]) => {
        const values = goldItems.map((item) => item.dimensions?.[key])
        return (
          values.every((v) => typeof v === 'string' && v) && new Set(values).size === values.length
        )
      })
      if (dimension) {
        const [key, axis, prefix] = dimension
        valueLabel = formatMetricLabel(first.metric_key)
        axisLabel = axis
        chartData = goldItems.slice(0, 12).map((item) => ({
          name: `${prefix}${String(item.dimensions[key])}`,
          value: item.metric_value,
        }))
      }
    }
  }

  if (chartData.length < 2) return null

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3" data-testid="evidence-chart">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
        <BarChart3 className="size-3.5 text-primary" aria-hidden="true" />
        <span>
          {valueLabel}
          {axisLabel ? ` theo ${axisLabel}` : ''}
        </span>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: '#475569' }}
              interval={0}
              angle={-15}
              textAnchor="end"
              height={40}
            />
            <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
            <Tooltip />
            <Bar dataKey="value" name={valueLabel} fill={chartBrand.primary} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

interface SourceSummary {
  key: string
  label: string
  publishedAt?: string | null
  objects: string[]
  stale: boolean
  technical: Set<string>
}

const OBJECT_DIMENSIONS: [key: string, noun: string][] = [
  ['class_code', 'lớp học phần'],
  ['course_code', 'học phần'],
  ['entity', 'đối tượng'],
]

/** Gom bằng chứng theo nguồn: mỗi nguồn một dòng, ghi ngày công bố và đối tượng được dùng. */
function summarizeSources(evidence: AnyEvidenceItem[]): { sources: SourceSummary[]; noun: string } {
  const byKey = new Map<string, SourceSummary>()
  let noun = 'mục'
  for (const item of evidence) {
    if (isGoldEvidence(item)) {
      const key = item.dataset_key
      const entry = byKey.get(key) ?? {
        key,
        label: formatDatasetLabel(key),
        publishedAt: item.published_at,
        objects: [],
        stale: false,
        technical: new Set<string>(),
      }
      const dim = OBJECT_DIMENSIONS.find(([k]) => typeof item.dimensions?.[k] === 'string')
      if (dim) {
        noun = dim[1]
        const value = String(item.dimensions[dim[0]])
        if (!entry.objects.includes(value)) entry.objects.push(value)
      }
      if (item.published_at && (!entry.publishedAt || item.published_at > entry.publishedAt)) {
        entry.publishedAt = item.published_at
      }
      entry.stale ||= Boolean(item.freshness_warning)
      entry.technical.add(`${item.dataset_key} · ${item.gold_snapshot_id}`)
      byKey.set(key, entry)
    } else {
      const key = `gov:${item.view_key}`
      const entry = byKey.get(key) ?? {
        key,
        label: 'Dữ liệu quản trị hệ thống',
        publishedAt: item.observed_at,
        objects: [],
        stale: false,
        technical: new Set<string>(),
      }
      entry.technical.add(`${item.view_key}${item.snapshot_id ? ` · ${item.snapshot_id}` : ''}`)
      byKey.set(key, entry)
    }
  }
  return { sources: [...byKey.values()], noun }
}

const MAX_OBJECTS_LISTED = 8

export function EvidenceReferences({
  evidence,
  showTechnicalMetadata = false,
}: {
  supportingEvidence?: SupportingEvidence[]
  evidence?: AnyEvidenceItem[]
  showTechnicalMetadata?: boolean
}) {
  if (!evidence || evidence.length === 0) return null
  const { sources, noun } = summarizeSources(evidence)

  return (
    <section className="space-y-1.5 text-xs text-slate-600" data-testid="evidence-references">
      <h3 className="flex items-center gap-1.5 font-semibold text-slate-700">
        <Database className="size-3.5 text-slate-500" aria-hidden="true" />
        Số liệu được lấy từ
      </h3>
      <ul className="space-y-1.5">
        {sources.map((source) => {
          const listed = source.objects.slice(0, MAX_OBJECTS_LISTED)
          const more = source.objects.length - listed.length
          return (
            <li
              key={source.key}
              className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2"
            >
              <p>
                <span className="font-medium text-slate-800">{source.label}</span>
                {source.publishedAt && <>, công bố ngày {formatDateVi(source.publishedAt)}</>}
                {source.objects.length > 0 && (
                  <>
                    {' '}
                    — {source.objects.length} {noun}: {listed.join(', ')}
                    {more > 0 ? ` và ${more} ${noun} khác` : ''}
                  </>
                )}
              </p>
              {source.stale && (
                <p className="mt-0.5 font-medium text-amber-700">
                  Dữ liệu này đã lâu chưa cập nhật, nên kiểm tra lại trước khi quyết định.
                </p>
              )}
              {showTechnicalMetadata && (
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {[...source.technical].join('; ')}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function Limitations({
  limitations,
  uncertainty,
  assumptions,
  requiresHumanReview,
}: {
  limitations?: string[]
  uncertainty?: DecisionUncertainty | null
  assumptions?: string[]
  requiresHumanReview?: boolean
}) {
  const uniqueLimitations = Array.from(new Set(limitations ?? [])).filter(Boolean)
  const missingNotes = uncertainty?.missing_data_notes?.filter(Boolean) ?? []
  const hasContent =
    uniqueLimitations.length > 0 ||
    missingNotes.length > 0 ||
    (assumptions && assumptions.length > 0) ||
    Boolean(uncertainty) ||
    Boolean(requiresHumanReview)

  if (!hasContent) return null

  const strengthMeta = uncertainty ? STRENGTH_LABELS[uncertainty.evidence_strength] : null

  return (
    <div
      className="space-y-2 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3 text-xs text-slate-700"
      data-testid="limitations-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold text-amber-900">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          Giới hạn &amp; Độ tin cậy
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {strengthMeta && (
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${strengthMeta.className}`}
            >
              {strengthMeta.label}
            </span>
          )}
          {requiresHumanReview && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
              <ShieldAlert className="size-3" aria-hidden="true" />
              Cần con người rà soát
            </span>
          )}
        </div>
      </div>

      {uncertainty?.sensitivity_warning && (
        <p className="flex items-start gap-1.5 text-amber-900">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Thứ hạng phương án nhạy cảm với trọng số tiêu chí; cần cân nhắc kỹ trước khi quyết định.
        </p>
      )}

      {uniqueLimitations.length > 0 && (
        <ul className="list-disc space-y-1 pl-4 text-slate-700">
          {uniqueLimitations.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}

      {missingNotes.length > 0 && (
        <div>
          <p className="font-medium text-amber-900">Dữ liệu còn thiếu:</p>
          <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-slate-700">
            {missingNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {assumptions && assumptions.length > 0 && (
        <div>
          <p className="font-medium text-slate-800">Giả định áp dụng:</p>
          <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-slate-600">
            {assumptions.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
