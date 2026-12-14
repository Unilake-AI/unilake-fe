'use client'

import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'

const STEPS = [
  { id: 1, title: 'Chọn bộ dữ liệu' },
  { id: 2, title: 'Tải tệp & Cấu trúc' },
  { id: 3, title: 'Kiểm tra & Ánh xạ' },
  { id: 4, title: 'Xác nhận nhập' },
  { id: 5, title: 'Xử lý & Đồng bộ' },
]

export function IngestionWizardStepper({ currentStep }: { currentStep: number }) {
  return (
    <nav aria-label="Quy trình nhập dữ liệu" className="rounded-xl border border-slate-200 bg-white p-4">
      <ol className="grid gap-3 sm:grid-cols-5">
        {STEPS.map((step) => {
          const done = step.id < currentStep
          const active = step.id === currentStep
          return (
            <li
              key={step.id}
              className={cn(
                'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                active
                  ? 'border-[#BE123C] bg-[#FFF1F2] text-[#BE123C]'
                  : done
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                    : 'border-slate-200 bg-slate-50/60 text-slate-500'
              )}
            >
              <span
                className={cn(
                  'grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold',
                  active
                    ? 'bg-[#BE123C] text-white'
                    : done
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                )}
              >
                {done ? <Check className="size-3" /> : step.id}
              </span>
              <span className="truncate">{step.title}</span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
