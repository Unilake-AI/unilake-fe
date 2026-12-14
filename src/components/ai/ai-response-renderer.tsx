'use client'

import { useState } from 'react'

import { AlertTriangle, Check, Copy, Lightbulb, RefreshCw, Scale, Sparkles } from 'lucide-react'

import { getAvailableWhatIfScenarios } from '@/lib/ai-suggestions'
import { toBusinessList, toBusinessText } from '@/lib/business-text'
import type {
  AIChatResponse,
  AIContextResponse,
  DecisionStatus,
  PriorityLevel,
  RecommendationLevel,
} from '@/types/ai'

import { DecisionCardView } from './decision-card-view'
import {
  ActionPlan,
  AlternativeComparison,
  DiagnosticFindings,
  MCDARanking,
  SensitivityAnalysis,
  SuccessMetrics,
} from './decision-components'
import {
  EvidenceCards,
  EvidenceChart,
  EvidenceReferences,
  Limitations,
} from './evidence-components'
import { MarkdownContent } from './markdown-content'
import { WhatIfSimulator } from './what-if-simulator'

const DECISION_STATUS_META: Record<DecisionStatus, { label: string; className: string }> = {
  AVAILABLE: {
    label: 'Đầy đủ dữ liệu',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  PARTIAL_AVAILABILITY: {
    label: 'Dữ liệu một phần',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  INSUFFICIENT_DATA: {
    label: 'Chưa đủ dữ liệu',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  SOURCE_UNAVAILABLE: {
    label: 'Nguồn dữ liệu gián đoạn',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  NEEDS_CLARIFICATION: {
    label: 'Cần làm rõ câu hỏi',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  FORBIDDEN: {
    label: 'Ngoài phạm vi quyền',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  UNSUPPORTED_USE_CASE: {
    label: 'Chưa hỗ trợ nghiệp vụ này',
    className: 'border-slate-200 bg-slate-100 text-slate-700',
  },
}

const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  HIGH: 'Ưu tiên cao',
  MEDIUM: 'Ưu tiên trung bình',
  LOW: 'Ưu tiên thấp',
  UNKNOWN: 'Chưa xác định mức ưu tiên',
}

const LEVEL_LABELS: Record<RecommendationLevel, string> = {
  LEVEL_1_RULE_BASED: 'Mức 1 · Quy tắc nghiệp vụ',
  LEVEL_2_QUALITATIVE: 'Mức 2 · Đánh giá định tính',
  LEVEL_3_QUANTITATIVE: 'Mức 3 · Đánh giá định lượng',
}

function formatCell(value: unknown): string {
  if (value == null) return '—'
  if (typeof value === 'number') return value.toLocaleString('vi-VN')
  if (typeof value === 'string') return value
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  return JSON.stringify(value)
}

const HIDDEN_TECHNICAL_COLUMNS = new Set([
  'tool_name',
  'status',
  'data',
  'dataset_id',
  'scope',
  'gold_snapshot_id',
  'silver_snapshot_id',
  'recipe_version',
  'finished_at',
  'dimensions',
  'mart_snapshot_id',
  'owner_department_id',
  'evidence_id',
])

const BUSINESS_COLUMN_LABELS_VI: Record<string, string> = {
  entity: 'Đối tượng',
  metric: 'Chỉ số',
  value: 'Số lượng',
  course_code: 'Mã học phần',
  course_name: 'Tên học phần',
  semester_code: 'Học kỳ',
  academic_year: 'Năm học',
  total_enrollments: 'Tổng lượt đăng ký',
  graded_count: 'Đã có điểm',
  passed_count: 'Đạt',
  failed_count: 'Không đạt',
  pending_count: 'Chưa có điểm',
  pass_rate: 'Tỷ lệ đạt (%)',
  failure_rate: 'Tỷ lệ không đạt (%)',
  grade_completion_rate: 'Hoàn tất điểm (%)',
}

function unwrapBusinessRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const result: Record<string, unknown>[] = []
  for (const row of rows) {
    if ('tool_name' in row && 'data' in row) {
      if (Array.isArray(row.data)) {
        for (const item of row.data) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            result.push(item as Record<string, unknown>)
          }
        }
      }
      continue
    }
    result.push(row)
  }
  return result
}

function CompactDataTable({ rows }: { rows: Record<string, unknown>[] }) {
  const businessRows = unwrapBusinessRows(rows)
  if (businessRows.length === 0) return null

  const columns = Object.keys(businessRows[0] ?? {}).filter(
    (col) => !HIDDEN_TECHNICAL_COLUMNS.has(col.toLowerCase())
  )
  // Không hiển thị bảng nếu không có cột nghiệp vụ có ý nghĩa
  if (columns.length < 2) return null

  return (
    <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-600">
          <tr>
            {columns.map((col) => (
              <th key={col} scope="col" className="px-3 py-2 font-medium">
                {BUSINESS_COLUMN_LABELS_VI[col.toLowerCase()] ?? col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {businessRows.slice(0, 50).map((row, idx) => (
            <tr key={idx}>
              {columns.map((col) => (
                <td key={col} className="px-3 py-2 text-slate-700">
                  {formatCell(row[col])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AIResponseRenderer({
  response,
  aiContext,
  onRetry,
  onFollowUp,
  isBusy,
}: {
  response: AIChatResponse
  aiContext?: AIContextResponse | null
  onRetry?: () => void
  onFollowUp?: (question: string) => void
  isBusy?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const ds = response.decision_support ?? null

  const whatIfScenarios = getAvailableWhatIfScenarios(aiContext, ds?.metadata.domain)

  const combinedLimitations = [...(response.limitations ?? []), ...(ds?.limitations ?? [])]

  async function handleCopy() {
    const textParts: string[] = []
    if (response.decision) {
      textParts.push(response.decision.headline)
      for (const fact of response.decision.key_facts ?? []) {
        textParts.push(`- ${fact.label}: ${fact.value}${fact.compare ? ` (${fact.compare})` : ''}`)
      }
    }
    if (ds?.recommended_solution) {
      textParts.push(
        `Khuyến nghị: ${ds.recommended_solution.title}\n${ds.recommended_solution.summary}`
      )
    }
    if (ds?.executive_summary) {
      textParts.push(`Tóm tắt: ${ds.executive_summary}`)
    }
    if (response.answer) {
      textParts.push(response.answer)
    }
    const payload = textParts.join('\n\n').trim() || response.answer
    try {
      await navigator.clipboard.writeText(payload)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  // Tạo gợi ý hành động tiếp theo dựa trên dữ liệu thực tế trả về
  const followUpSuggestions: string[] = [...(response.decision?.follow_up_questions ?? [])]
  if (!followUpSuggestions.length && ds?.problem_identification.affected_targets?.length) {
    const target = ds.problem_identification.affected_targets[0]
    if (target) {
      followUpSuggestions.push(`Phân tích chi tiết hơn về ${target}?`)
    }
  }
  if (!response.decision && ds?.action_plan?.length) {
    followUpSuggestions.push('Các bước triển khai cụ thể và rủi ro cần lưu ý là gì?')
  }

  const card = response.decision ?? null
  const notes = toBusinessList(combinedLimitations).slice(0, 4)
  const problemSummary = toBusinessText(ds?.problem_identification.summary)
  const solutionTitle = toBusinessText(ds?.recommended_solution?.title)
  const solutionSummary = toBusinessText(ds?.recommended_solution?.summary)
  const executiveSummary = toBusinessText(ds?.executive_summary)

  return (
    <div className="space-y-4" data-testid="ai-response-renderer">
      {card ? (
        <>
          <DecisionCardView card={card} evidence={response.evidence} />
          {response.answer && (
            <details className="group rounded-xl border border-slate-200 bg-white px-3 py-2">
              <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lightbulb className="size-3.5 text-primary" aria-hidden="true" />
                Đọc giải thích đầy đủ
              </summary>
              <div className="mt-2">
                <MarkdownContent content={response.answer} />
              </div>
            </details>
          )}
        </>
      ) : ds ? (
        <div className="space-y-4" data-testid="decision-support-view">
          {problemSummary &&
            problemSummary !== solutionSummary &&
            problemSummary !== solutionTitle && (
              <section
                className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3"
                data-testid="problem-identification"
              >
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <AlertTriangle className="size-3.5 text-amber-600" aria-hidden="true" />
                  Vấn đề
                </h3>
                <p className="text-sm leading-relaxed text-slate-700">{problemSummary}</p>
                {(ds.problem_identification.affected_targets?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {ds.problem_identification.affected_targets?.map((target) => (
                      <span
                        key={target}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                      >
                        {target}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            )}
          {(solutionTitle || solutionSummary || executiveSummary) && (
            <section
              className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3.5"
              data-testid="recommended-solution"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>Đề xuất</span>
              </div>
              {solutionTitle && (
                <h3 className="text-sm font-semibold text-slate-900">{solutionTitle}</h3>
              )}
              {solutionSummary && solutionSummary !== solutionTitle && (
                <p className="text-sm leading-relaxed text-slate-700">{solutionSummary}</p>
              )}
              {executiveSummary &&
                executiveSummary !== solutionSummary &&
                executiveSummary !== solutionTitle && (
                  <p className="text-sm leading-relaxed text-slate-700">{executiveSummary}</p>
                )}
            </section>
          )}
          <ActionPlan items={ds.action_plan} />
          {response.answer && response.answer !== ds.executive_summary && (
            <details className="rounded-xl border border-slate-200 bg-white px-3 py-2">
              <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lightbulb className="size-3.5 text-primary" aria-hidden="true" />
                Đọc giải thích đầy đủ
              </summary>
              <div className="mt-2">
                <MarkdownContent content={response.answer} />
              </div>
            </details>
          )}
        </div>
      ) : (
        <div className="space-y-3" data-testid="statistical-response-view">
          {response.answer && <MarkdownContent content={response.answer} />}
          {response.presentation?.show_table !== false && (
            <CompactDataTable rows={response.domain_results} />
          )}
          {toBusinessList(response.findings).length > 0 && (
            <section
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
              data-testid="statistical-findings"
            >
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <AlertTriangle className="size-3.5 text-amber-600" aria-hidden="true" />
                Điểm cần chú ý
              </h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {toBusinessList(response.findings).map((finding) => (
                  <li key={finding}>{finding}</li>
                ))}
              </ul>
            </section>
          )}
          {Array.isArray(response.recommendations) && response.recommendations.length > 0 && (
            <section
              className="space-y-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3.5"
              data-testid="statistical-recommendations"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>Đề xuất</span>
              </div>
              <div className="space-y-2.5">
                {response.recommendations.map((rec, idx) => {
                  const title = toBusinessText(typeof rec.title === 'string' ? rec.title : null)
                  const summary = toBusinessText(
                    typeof rec.summary === 'string'
                      ? rec.summary
                      : typeof rec.finding === 'string'
                        ? rec.finding
                        : null
                  )
                  const actions = toBusinessList(
                    Array.isArray(rec.recommended_actions)
                      ? rec.recommended_actions.filter((a): a is string => typeof a === 'string')
                      : []
                  )
                  if (!title && !summary && actions.length === 0) return null
                  return (
                    <div key={idx} className="space-y-1">
                      {title && <h4 className="text-sm font-semibold text-slate-900">{title}</h4>}
                      {summary && (
                        <p className="text-sm leading-relaxed text-slate-700">{summary}</p>
                      )}
                      {actions.length > 0 && (
                        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                          {actions.map((action) => (
                            <li key={action}>{action}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {ds && whatIfScenarios.length > 0 && <WhatIfSimulator availableScenarios={whatIfScenarios} />}

      {notes.length > 0 && (
        <section
          className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2.5 text-xs text-amber-900"
          data-testid="business-notes"
        >
          <p className="mb-1 font-semibold">Lưu ý khi đọc kết quả</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Chi tiết kỹ thuật: khi đã có thẻ thì thẻ đủ nội dung, khối này chỉ hiện ở chế độ kỹ thuật. */}
      {(!card || response.presentation?.show_technical_metadata) && (
        <details
          className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2"
          data-testid="technical-details"
        >
          <summary className="cursor-pointer text-xs font-semibold text-slate-600">
            Chi tiết phân tích (dành cho cán bộ dữ liệu)
          </summary>
          <div className="mt-3 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {ds && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${DECISION_STATUS_META[ds.status].className}`}
                >
                  {DECISION_STATUS_META[ds.status].label}
                </span>
              )}
              {ds && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {LEVEL_LABELS[ds.metadata.recommendation_level]}
                </span>
              )}
              {ds?.problem_identification.problem_priority && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {PRIORITY_LABELS[ds.problem_identification.problem_priority]}
                </span>
              )}
              {response.fallback_used && (
                <span
                  className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                  data-testid="fallback-badge"
                >
                  Chế độ dự phòng
                </span>
              )}
            </div>
            {toBusinessText(ds?.business_impact.scope_description) && (
              <p className="text-xs text-slate-600">
                {toBusinessText(ds?.business_impact.scope_description)}
              </p>
            )}
            <EvidenceCards businessImpact={ds?.business_impact} evidence={response.evidence} />
            {!card?.chart && (
              <EvidenceChart domainResults={response.domain_results} evidence={response.evidence} />
            )}
            {ds && (
              <>
                <DiagnosticFindings findings={ds.diagnostic_findings} />
                <AlternativeComparison alternatives={ds.alternative_solutions} />
                <MCDARanking evaluation={ds.alternative_evaluation} />
                <SensitivityAnalysis evaluation={ds.alternative_evaluation} />
                {ds.recommendation_rationale.observed_basis?.length ||
                ds.recommendation_rationale.computed_basis?.length ||
                ds.recommendation_rationale.rule_basis?.length ? (
                  <section
                    className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                    data-testid="recommendation-rationale"
                  >
                    <h3 className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <Scale className="size-3.5 text-primary" aria-hidden="true" />
                      Lý do đề xuất
                    </h3>
                    <ul className="list-disc space-y-0.5 pl-4 text-slate-600">
                      {toBusinessList([
                        ...(ds.recommendation_rationale.observed_basis ?? []),
                        ...(ds.recommendation_rationale.computed_basis ?? []),
                        ...(ds.recommendation_rationale.rule_basis ?? []),
                      ]).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}
                <SuccessMetrics metrics={ds.success_metrics} />
              </>
            )}
            <Limitations
              limitations={combinedLimitations}
              uncertainty={ds?.uncertainty}
              assumptions={ds?.assumptions}
              requiresHumanReview={response.requires_human_review || ds?.requires_human_review}
            />
            <EvidenceReferences
              supportingEvidence={ds?.supporting_evidence}
              evidence={response.evidence}
              showTechnicalMetadata={Boolean(response.presentation?.show_technical_metadata)}
            />
          </div>
        </details>
      )}

      {/* Footer actions: Copy, Retry, Suggested follow-ups */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={isBusy}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Thử lại
            </button>
          )}
        </div>
      </div>

      {onFollowUp && followUpSuggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {followUpSuggestions.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isBusy}
              onClick={() => onFollowUp(q)}
              className="rounded-lg border border-primary/20 bg-accent/60 px-2.5 py-1 text-xs font-medium text-accent-foreground transition-colors hover:border-primary/40 hover:bg-accent disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
