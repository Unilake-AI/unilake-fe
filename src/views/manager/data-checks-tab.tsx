'use client'

import { AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react'

import type { DataCheckItem, DataChecksResponse } from '@/api/manager/analytics'
import { EmptyState, formatDateTime, formatNumber } from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

export function failingChecks(data: DataChecksResponse | undefined): DataCheckItem[] {
  return (data?.items ?? [])
    .filter((i) => (i.affected ?? 0) > 0)
    .sort((a, b) => shareBad(b) - shareBad(a) || (b.affected ?? 0) - (a.affected ?? 0))
}

function shareBad(item: DataCheckItem): number {
  return item.total ? (item.affected ?? 0) / item.total : 0
}

/** "12/12 học phần chưa gắn chương trình đào tạo" */
export function checkProblemText(item: DataCheckItem): string {
  return `${formatNumber(item.affected ?? 0)}/${formatNumber(item.total ?? 0)} ${item.problem_label}`
}

function CheckRow({ item }: { item: DataCheckItem }) {
  const bad = item.affected ?? 0
  const okShare = item.total ? Math.round(((item.total - bad) * 100) / item.total) : 0
  return (
    <li className="space-y-1.5 px-3.5 py-3" data-testid={`check-${item.check_id}`}>
      <div className="flex items-start gap-2.5">
        <AlertCircle
          className={cn(
            'mt-0.5 size-4 shrink-0',
            okShare < 50 ? 'text-rose-600' : 'text-amber-600'
          )}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-sm font-medium text-[#172033]">{item.title}</p>
          <p className="text-sm text-slate-700">
            <span className="font-semibold text-rose-700">{checkProblemText(item)}</span>
          </p>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-rose-100"
            role="img"
            aria-label={`${okShare}% đạt`}
          >
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${okShare}%` }} />
          </div>
          {item.samples.length > 0 && (
            <p className="text-xs text-slate-600">
              Ví dụ: {item.samples.join(', ')}
              {bad > item.samples.length
                ? `, và ${formatNumber(bad - item.samples.length)} khác`
                : ''}
            </p>
          )}
          <p className="text-xs text-slate-600">
            <span className="font-medium text-slate-700">Ảnh hưởng:</span> {item.impact.join(' · ')}
          </p>
          <p className="text-xs text-slate-600">
            <span className="font-medium text-slate-700">Cách xử lý:</span> {item.fix_hint}
          </p>
        </div>
      </div>
    </li>
  )
}

function Section({
  title,
  items,
  testId,
}: {
  title: string
  items: DataCheckItem[]
  testId: string
}) {
  const failing = items.filter((i) => (i.affected ?? 0) > 0)
  const passed = items.filter((i) => i.affected === 0)
  const unknown = items.filter((i) => i.affected == null)
  return (
    <section className="space-y-2" data-testid={testId}>
      <h3 className="text-sm font-semibold text-[#172033]">
        {title}{' '}
        <span className="font-normal text-slate-500">
          ({passed.length}/{items.length} phép kiểm tra đạt)
        </span>
      </h3>
      {failing.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {failing.map((i) => (
            <CheckRow key={i.check_id} item={i} />
          ))}
        </ul>
      )}
      {passed.length > 0 && (
        <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2" aria-label={`${title}: đã đạt`}>
          {passed.map((i) => (
            <li key={i.check_id} className="flex items-start gap-2 text-xs text-slate-600">
              <CheckCircle2
                className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <span>
                {i.title}{' '}
                <span className="text-slate-400">
                  Đạt {formatNumber(i.total ?? 0)}/{formatNumber(i.total ?? 0)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {unknown.length > 0 && (
        <ul className="space-y-1">
          {unknown.map((i) => (
            <li key={i.check_id} className="flex items-start gap-2 text-xs text-slate-500">
              <HelpCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {i.title} Chưa kiểm tra được lúc này.
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function DataChecksTab({ data }: { data: DataChecksResponse }) {
  if (!data.supported) {
    return (
      <div className="p-4">
        <EmptyState title="Chưa có bộ kiểm tra độ đầy đủ cho phòng ban này" />
      </div>
    )
  }
  const failing = failingChecks(data)
  const completeness = data.items.filter((i) => i.category === 'completeness')
  const consistency = data.items.filter((i) => i.category === 'consistency')
  return (
    <div className="space-y-5 p-4" data-testid="checks-tab">
      <div
        data-testid="checks-conclusion"
        className={cn(
          'flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm',
          failing.length === 0
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        )}
      >
        {failing.length === 0 ? (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
        )}
        <p>
          {failing.length === 0
            ? `Dữ liệu đủ và khớp nhau: đạt cả ${data.items.length} phép kiểm tra.`
            : `${failing.length}/${data.items.length} phép kiểm tra chưa đạt. Từng dòng dữ liệu có thể đúng định dạng nhưng ghép lại vẫn thiếu hoặc không khớp, nên các số liệu ghi ở mục "Ảnh hưởng" có thể chưa đầy đủ.`}
        </p>
      </div>

      <Section title="Dữ liệu có đủ không?" items={completeness} testId="checks-completeness" />
      <Section
        title="Các bộ dữ liệu có khớp nhau không?"
        items={consistency}
        testId="checks-consistency"
      />

      <p className="text-xs text-slate-500">
        Kiểm tra trực tiếp trên dữ liệu đang lưu lúc {formatDateTime(data.checked_at)}; chỉ đọc,
        không thay đổi dữ liệu.
      </p>
    </div>
  )
}
