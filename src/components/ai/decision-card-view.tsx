'use client'

import { CalendarClock, CheckCircle2, Eye, ListChecks, ShieldCheck, UserRound } from 'lucide-react'

import { toBusinessList, toBusinessText } from '@/lib/business-text'
import type { AnyEvidenceItem, DecisionCard, DecisionVerdict } from '@/types/ai'

import { DecisionChartView } from './decision-chart'
import { EvidenceReferences } from './evidence-components'

export const VERDICT_STYLES: Record<DecisionVerdict, string> = {
  ACT_NOW: 'border-rose-200 bg-rose-50 text-rose-800',
  MONITOR: 'border-amber-200 bg-amber-50 text-amber-800',
  NO_ACTION: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  NEED_DATA: 'border-sky-200 bg-sky-50 text-sky-800',
}

const CONFIDENCE_STYLES: Record<string, string> = {
  Cao: 'text-emerald-700',
  'Trung bình': 'text-amber-700',
  Thấp: 'text-rose-700',
}

const NO_PROPOSAL_TEXT: Record<DecisionVerdict, string> = {
  ACT_NOW: 'Chưa có đề xuất cụ thể; người phụ trách cần xem lại số liệu ở trên.',
  MONITOR: 'Chưa cần can thiệp; tiếp tục theo dõi ở đợt công bố điểm tiếp theo.',
  NO_ACTION: 'Chưa cần hành động gì lúc này.',
  NEED_DATA: 'Cần bổ sung dữ liệu trước khi đề xuất cách xử lý.',
}

function Step({
  n,
  title,
  testId,
  children,
}: {
  n: number
  title: string
  testId: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-2.5" data-testid={testId}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <span className="flex size-5 items-center justify-center rounded-full bg-slate-900 text-[11px] text-white">
          {n}
        </span>
        {title}
      </h3>
      <div className="space-y-3 pl-7">{children}</div>
    </section>
  )
}

/**
 * Thẻ hỗ trợ quyết định theo đúng mạch suy nghĩ của người quản lý:
 * 1. Vấn đề — câu hỏi và kết luận; 2. Minh chứng — số liệu, biểu đồ, nguồn;
 * 3. Đề xuất — phương án, bước tiếp theo, chỉ số theo dõi.
 */
export function DecisionCardView({
  card,
  evidence,
}: {
  card: DecisionCard
  evidence?: AnyEvidenceItem[]
}) {
  const facts = (card.key_facts ?? []).filter((f) => f.label && f.value)
  const options = card.options ?? []
  const steps = (card.next_steps ?? []).filter((s) => toBusinessText(s.action))
  const reasons = toBusinessList(card.confidence.reasons)

  return (
    <article className="space-y-5" data-testid="decision-card">
      <Step n={1} title="Vấn đề" testId="decision-problem">
        <p className="text-sm text-slate-600">{card.decision_question}</p>
        <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${VERDICT_STYLES[card.verdict] ?? VERDICT_STYLES.NEED_DATA}`}
          >
            {card.verdict_label}
          </span>
          <p className="text-[15px] font-medium leading-relaxed text-slate-900">{card.headline}</p>
        </div>
      </Step>

      <Step n={2} title="Minh chứng" testId="decision-evidence">
        {facts.length > 0 && (
          <div>
            <dl className="grid gap-2 sm:grid-cols-2">
              {facts.map((fact) => (
                <div
                  key={`${fact.label}:${fact.value}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                >
                  <dt className="text-xs text-slate-600">{fact.label}</dt>
                  <dd className="mt-0.5 text-base font-semibold text-slate-900">{fact.value}</dd>
                  {fact.compare && (
                    <dd className="mt-0.5 text-xs text-slate-500">{fact.compare}</dd>
                  )}
                </div>
              ))}
            </dl>
          </div>
        )}

        {card.chart && <DecisionChartView chart={card.chart} />}
        <EvidenceReferences evidence={evidence} />
        <div className="space-y-1 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Độ tin cậy:{' '}
            <span className={`font-semibold ${CONFIDENCE_STYLES[card.confidence.level] ?? ''}`}>
              {card.confidence.level}
            </span>
          </p>
          {reasons.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5">
              {reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
        </div>
      </Step>

      <Step n={3} title="Đề xuất cách giải quyết" testId="decision-proposal">
        {options.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-semibold text-slate-600">Các phương án</h4>
            <ul className="space-y-2">
              {options.map((option) => (
                <li
                  key={option.option_id}
                  className={`rounded-xl border px-3 py-2.5 ${option.recommended ? 'border-primary/30 bg-primary/5' : 'border-slate-200 bg-white'}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{option.title}</p>
                    {option.recommended && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        Nên cân nhắc trước
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                      {option.feasibility}
                    </span>
                  </div>
                  {toBusinessText(option.description) && (
                    <p className="mt-1 text-sm text-slate-700">
                      {toBusinessText(option.description)}
                    </p>
                  )}
                  {toBusinessText(option.why) && (
                    <p className="mt-1 text-xs text-slate-600">
                      Lý do: {toBusinessText(option.why)}
                    </p>
                  )}
                  {toBusinessList(option.needs).length > 0 && (
                    <p className="mt-1 text-xs text-slate-600">
                      Cần có trước: {toBusinessList(option.needs).join('; ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {steps.length > 0 && (
          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <ListChecks className="size-3.5 text-primary" aria-hidden="true" />
              Bước tiếp theo
            </h4>
            <ol className="space-y-2">
              {steps.map((step, index) => (
                <li key={step.action} className="flex gap-2.5 text-sm text-slate-800">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p>{toBusinessText(step.action)}</p>
                    {(step.owner || step.timing) && (
                      <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                        {step.owner && (
                          <span className="inline-flex items-center gap-1">
                            <UserRound className="size-3" aria-hidden="true" />
                            {step.owner}
                          </span>
                        )}
                        {step.timing && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="size-3" aria-hidden="true" />
                            {step.timing}
                          </span>
                        )}
                        {step.requires_approval && <span>Cần phê duyệt</span>}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {options.length === 0 && steps.length === 0 && (
          <p className="text-sm text-slate-700">{NO_PROPOSAL_TEXT[card.verdict]}</p>
        )}
        {card.watch_metric && (
          <p className="flex items-start gap-1.5 text-xs text-slate-600">
            <Eye className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>Theo dõi tiếp: {card.watch_metric}</span>
          </p>
        )}
        {card.requires_human_review && (
          <p className="text-xs text-slate-500">
            Đây là gợi ý để tham khảo, người phụ trách cần xem lại trước khi quyết định.
          </p>
        )}
      </Step>
    </article>
  )
}
