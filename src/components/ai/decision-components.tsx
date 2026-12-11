'use client'

import {
  Activity,
  Award,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  Gauge,
  GitCompare,
  Layers,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react'

import type {
  ActionPlanItem,
  AlternativeEvaluation,
  AlternativeSolution,
  DiagnosticFindingSummary,
  FeasibilityStatus,
  SuccessMetric,
} from '@/types/ai'

const FEASIBILITY_META: Record<FeasibilityStatus, { label: string; className: string }> = {
  FEASIBLE: {
    label: 'Khả thi',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  CONDITIONAL: {
    label: 'Khả thi có điều kiện',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  INFEASIBLE: {
    label: 'Không khả thi',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  INSUFFICIENT_EVIDENCE: {
    label: 'Chưa đủ bằng chứng khả thi',
    className: 'border-slate-200 bg-slate-100 text-slate-700',
  },
  REQUIRES_APPROVAL: {
    label: 'Cần phê duyệt',
    className: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
}

export function DiagnosticFindings({ findings }: { findings?: DiagnosticFindingSummary | null }) {
  if (!findings) return null
  const observed = findings.observed_facts ?? []
  const comparative = findings.comparative_findings ?? []
  const associated = findings.associated_factors ?? []
  const missing = findings.missing_evidence ?? []

  if (
    observed.length === 0 &&
    comparative.length === 0 &&
    associated.length === 0 &&
    missing.length === 0
  ) {
    return null
  }

  return (
    <section
      className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
      data-testid="diagnostic-findings"
    >
      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
        <Activity className="size-3.5 text-primary" aria-hidden="true" />
        Phân tích yếu tố liên quan
      </h3>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {observed.length > 0 && (
          <div className="rounded-lg border border-slate-200/80 bg-white p-2.5">
            <p className="text-xs font-semibold text-slate-800">Dữ liệu quan sát</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-600">
              {observed.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        {comparative.length > 0 && (
          <div className="rounded-lg border border-slate-200/80 bg-white p-2.5">
            <p className="text-xs font-semibold text-slate-800">So sánh nổi bật</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-600">
              {comparative.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        {associated.length > 0 && (
          <div className="rounded-lg border border-slate-200/80 bg-white p-2.5">
            <p className="text-xs font-semibold text-slate-800">Yếu tố liên quan</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-600">
              {associated.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        {missing.length > 0 && (
          <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-2.5">
            <p className="text-xs font-semibold text-amber-900">Bằng chứng còn thiếu</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-amber-800">
              {missing.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

export function FeasibilityDetails({ alternative }: { alternative: AlternativeSolution }) {
  const meta = alternative.feasibility_status
    ? FEASIBILITY_META[alternative.feasibility_status]
    : null
  const preconditions = alternative.preconditions ?? []
  const risks = alternative.potential_risks ?? []
  const missing = alternative.missing_evidence ?? []
  const reasons = alternative.reason_codes ?? []

  if (!meta && preconditions.length === 0 && risks.length === 0 && missing.length === 0) {
    return null
  }

  return (
    <div
      className="mt-2 space-y-1.5 border-t border-slate-100 pt-2 text-xs"
      data-testid="feasibility-details"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {meta && (
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.className}`}
          >
            <ShieldCheck className="size-3" aria-hidden="true" />
            {meta.label}
          </span>
        )}
        {reasons.map((code) => (
          <span
            key={code}
            className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600"
          >
            {code}
          </span>
        ))}
      </div>
      {preconditions.length > 0 && (
        <p className="text-slate-600">
          <span className="font-medium text-slate-700">Điều kiện tiên quyết:</span>{' '}
          {preconditions.join('; ')}
        </p>
      )}
      {risks.length > 0 && (
        <p className="text-amber-800">
          <span className="font-medium">Rủi ro tiềm ẩn:</span> {risks.join('; ')}
        </p>
      )}
      {missing.length > 0 && (
        <p className="text-rose-700">
          <span className="font-medium">Thiếu minh chứng:</span> {missing.join('; ')}
        </p>
      )}
    </div>
  )
}

export function AlternativeComparison({ alternatives }: { alternatives?: AlternativeSolution[] }) {
  if (!alternatives || alternatives.length === 0) return null

  return (
    <section className="space-y-2.5" data-testid="alternative-comparison">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
        <GitCompare className="size-3.5 text-primary" aria-hidden="true" />
        Các phương án giải pháp ({alternatives.length})
      </h3>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {alternatives.map((alt) => (
          <div
            key={alt.alternative_id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-start justify-between gap-1.5">
                <h4 className="text-sm font-semibold text-slate-900">{alt.title}</h4>
                {alt.approval_status === 'EXPERIMENTAL' && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-800"
                    data-testid="experimental-badge"
                  >
                    <FlaskConical className="size-3" aria-hidden="true" />
                    Thử nghiệm (EXPERIMENTAL)
                  </span>
                )}
              </div>
              {alt.description && (
                <p className="text-xs leading-relaxed text-slate-600">{alt.description}</p>
              )}
              {alt.pros && alt.pros.length > 0 && (
                <div className="space-y-0.5 text-xs text-emerald-800">
                  {alt.pros.map((pro, idx) => (
                    <p key={idx} className="flex items-start gap-1">
                      <CheckCircle2 className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                      <span>{pro}</span>
                    </p>
                  ))}
                </div>
              )}
              {alt.cons && alt.cons.length > 0 && (
                <div className="space-y-0.5 text-xs text-rose-700">
                  {alt.cons.map((con, idx) => (
                    <p key={idx} className="flex items-start gap-1">
                      <XCircle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                      <span>{con}</span>
                    </p>
                  ))}
                </div>
              )}
              {alt.suggested_owner_role && (
                <p className="text-[11px] text-slate-500">
                  Đơn vị đề xuất phụ trách:{' '}
                  <span className="font-medium text-slate-700">{alt.suggested_owner_role}</span>
                </p>
              )}
            </div>
            <FeasibilityDetails alternative={alt} />
          </div>
        ))}
      </div>
    </section>
  )
}

export function MCDARanking({ evaluation }: { evaluation?: AlternativeEvaluation | null }) {
  if (!evaluation) return null

  const hasValidRankings =
    evaluation.evaluated === true &&
    Array.isArray(evaluation.rankings) &&
    evaluation.rankings.length > 0
  // Chưa chấm điểm được thì không hiện khối này (chỉ toàn ghi chú kỹ thuật).
  if (!hasValidRankings) return null

  return (
    <section
      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
      data-testid="mcda-ranking"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
          <Award className="size-3.5 text-primary" aria-hidden="true" />
          Xếp hạng phương án
        </h3>
        <span
          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
            hasValidRankings
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {hasValidRankings ? 'Đã đánh giá định lượng' : 'Đánh giá định tính (chưa chấm điểm MCDA)'}
        </span>
      </div>

      {hasValidRankings && evaluation.rankings ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Hạng</th>
                <th className="px-3 py-2 font-medium">Phương án</th>
                <th className="px-3 py-2 font-medium">Điểm tổng hợp</th>
                <th className="px-3 py-2 font-medium">Mức gần phương án lý tưởng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {evaluation.rankings.map((row) => (
                <tr key={row.alternative_id}>
                  <td className="px-3 py-2 font-semibold text-slate-900">#{row.rank}</td>
                  <td className="px-3 py-2 text-slate-700">{row.title ?? row.alternative_id}</td>
                  <td className="px-3 py-2 font-mono text-slate-700">
                    {row.wsm_score != null ? row.wsm_score.toFixed(3) : '—'}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-700">
                    {row.topsis_score != null ? row.topsis_score.toFixed(3) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-1.5 text-xs text-slate-600">
          <p>
            {evaluation.note ||
              evaluation.qualitative_summary ||
              'Chưa đủ dữ liệu định lượng hợp lệ để chấm điểm xếp hạng WSM/TOPSIS. Hệ thống giữ đánh giá định tính và không tạo điểm số mặc định.'}
          </p>
          {evaluation.unmet_conditions && evaluation.unmet_conditions.length > 0 && (
            <div>
              <p className="font-medium text-amber-900">Điều kiện chưa đáp ứng:</p>
              <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-amber-800">
                {evaluation.unmet_conditions.map((cond, idx) => (
                  <li key={idx}>{cond}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export function SensitivityAnalysis({ evaluation }: { evaluation?: AlternativeEvaluation | null }) {
  const sensitivity = evaluation?.sensitivity_analysis
  if (!sensitivity) return null

  return (
    <section
      className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-xs"
      data-testid="sensitivity-analysis"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-slate-700">
          <Gauge className="size-3.5 text-primary" aria-hidden="true" />
          Phân tích độ nhạy (Sensitivity Analysis)
        </h3>
        {sensitivity.stable !== undefined && (
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
              sensitivity.stable
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {sensitivity.stable ? 'Thứ hạng ổn định' : 'Nhạy cảm với trọng số'}
          </span>
        )}
      </div>
      {sensitivity.summary && <p className="text-slate-600">{sensitivity.summary}</p>}
      {sensitivity.rank_reversals && sensitivity.rank_reversals.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-amber-800">
          {sensitivity.rank_reversals.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}
      {sensitivity.notes && sensitivity.notes.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-slate-600">
          {sensitivity.notes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function ActionPlan({ items }: { items?: ActionPlanItem[] }) {
  if (!items || items.length === 0) return null

  return (
    <section className="space-y-2" data-testid="action-plan">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
        <ClipboardList className="size-3.5 text-primary" aria-hidden="true" />
        Kế hoạch hành động ({items.length})
      </h3>
      <ol className="space-y-2">
        {items.map((item, idx) => (
          <li
            key={item.action_id}
            className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-medium text-slate-900">
                {idx + 1}. {item.action_description}
              </p>
              {item.requires_approval && (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                  Cần phê duyệt
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
              <span>
                Phụ trách:{' '}
                <strong className="font-medium text-slate-800">{item.suggested_owner_role}</strong>
                {item.owner_is_suggestion ? ' (gợi ý)' : ''}
              </span>
              <span>
                Thời gian:{' '}
                <strong className="font-medium text-slate-800">{item.timeline_hint}</strong>
                {item.timeline_is_suggestion ? ' (gợi ý)' : ''}
              </span>
              {item.required_resources && (
                <span>
                  Nguồn lực:{' '}
                  <strong className="font-medium text-slate-800">{item.required_resources}</strong>
                </span>
              )}
            </div>
            {item.prerequisites && item.prerequisites.length > 0 && (
              <p className="mt-1 text-[11px] text-slate-500">
                Điều kiện trước: {item.prerequisites.join('; ')}
              </p>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

export function SuccessMetrics({ metrics }: { metrics?: SuccessMetric[] }) {
  if (!metrics || metrics.length === 0) return null

  return (
    <section className="space-y-2" data-testid="success-metrics">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
        <Target className="size-3.5 text-primary" aria-hidden="true" />
        Chỉ số đánh giá hiệu quả
      </h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {metrics.map((m) => (
          <div
            key={m.metric_id}
            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs"
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold text-slate-900">{m.metric_name}</p>
              <span className="font-mono text-[11px] text-slate-500">{m.unit}</span>
            </div>
            <p className="mt-0.5 text-slate-600">{m.definition}</p>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
              <span>
                Hiện tại:{' '}
                <strong className="text-slate-900">
                  {m.baseline_value != null ? m.baseline_value.toLocaleString('vi-VN') : 'Chưa có'}
                </strong>
              </span>
              <span>
                Mục tiêu:{' '}
                <strong className="text-emerald-700">
                  {m.target_value != null ? m.target_value.toLocaleString('vi-VN') : 'Chưa đặt'}
                </strong>
              </span>
              <span>Chu kỳ: {m.evaluation_period}</span>
            </div>
            <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
              <Layers className="size-3" aria-hidden="true" />
              Nguồn: {m.data_source}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
