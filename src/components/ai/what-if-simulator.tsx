'use client'

import { useState } from 'react'

import { useMutation } from '@tanstack/react-query'
import { AlertCircle, Calculator, Play } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_AiWhatIf } from '@/api/shared/ai'
import type { WhatIfResponse } from '@/types/ai'

export type SupportedWhatIfScenarioId =
  'academic_pending_grade_outcome' | 'admissions_pending_processing'

interface ScenarioConfig {
  id: SupportedWhatIfScenarioId
  title: string
  description: string
  paramKey: string
  paramLabel: string
  min: number
  max: number
  step: number
  defaultValue: number
  unit: string
}

const SCENARIO_CONFIGS: Record<SupportedWhatIfScenarioId, ScenarioConfig> = {
  academic_pending_grade_outcome: {
    id: 'academic_pending_grade_outcome',
    title: 'Mô phỏng kết quả học phần đang chờ điểm',
    description:
      'Kiểm tra tác động giả định lên tỷ lệ đạt khi một phần sinh viên đang chờ điểm hoàn tất đạt yêu cầu.',
    paramKey: 'assumed_pass_rate',
    paramLabel: 'Tỷ lệ giả định đạt trong nhóm chờ điểm',
    min: 0,
    max: 1,
    step: 0.05,
    defaultValue: 0.7,
    unit: '%',
  },
  admissions_pending_processing: {
    id: 'admissions_pending_processing',
    title: 'Mô phỏng xử lý hồ sơ tuyển sinh tồn đọng',
    description:
      'Kiểm tra tác động giả định lên số lượng nhập học khi tỷ lệ hồ sơ chờ xử lý được duyệt chuyển đổi.',
    paramKey: 'assumed_conversion_rate',
    paramLabel: 'Tỷ lệ giả định chuyển đổi hồ sơ chờ xử lý',
    min: 0,
    max: 1,
    step: 0.05,
    defaultValue: 0.6,
    unit: '%',
  },
}

function formatVal(val: unknown): string {
  if (val == null) return '—'
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? val.toLocaleString('vi-VN')
      : val.toLocaleString('vi-VN', { maximumFractionDigits: 3 })
  }
  if (typeof val === 'string') return val
  if (typeof val === 'boolean') return val ? 'Có' : 'Không'
  return JSON.stringify(val)
}

export function WhatIfSimulator({
  availableScenarios,
  entityFilters = {},
}: {
  availableScenarios: SupportedWhatIfScenarioId[]
  entityFilters?: Record<string, unknown>
}) {
  const [selectedId, setSelectedId] = useState<SupportedWhatIfScenarioId>(
    availableScenarios[0] ?? 'academic_pending_grade_outcome'
  )
  const config = SCENARIO_CONFIGS[selectedId]
  const [paramValue, setParamValue] = useState<number>(config.defaultValue)
  const [result, setResult] = useState<WhatIfResponse | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const simulate = useMutation({
    mutationFn: () =>
      API_AiWhatIf({
        scenario_id: selectedId,
        entity_filters: entityFilters,
        parameters: { [config.paramKey]: paramValue },
      }),
    onSuccess: (data) => {
      setErrorMsg(null)
      setResult(data)
    },
    onError: (err) => {
      setResult(null)
      setErrorMsg(getApiErrorMessage(err, 'Không thể chạy mô phỏng What-if lúc này.'))
    },
  })

  if (availableScenarios.length === 0) return null

  return (
    <section
      className="space-y-3 rounded-xl border border-indigo-200/80 bg-indigo-50/30 p-3 text-xs"
      data-testid="what-if-simulator"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-indigo-950">
          <Calculator className="size-3.5 text-indigo-600" aria-hidden="true" />
          Mô phỏng giả định (What-if)
        </h3>
        <span className="rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
          Kết quả giả định — không phải dự báo
        </span>
      </div>

      {availableScenarios.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {availableScenarios.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSelectedId(id)
                setParamValue(SCENARIO_CONFIGS[id].defaultValue)
                setResult(null)
                setErrorMsg(null)
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedId === id
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {SCENARIO_CONFIGS[id].title}
            </button>
          ))}
        </div>
      )}

      <p className="text-slate-600">{config.description}</p>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-2.5">
        <div className="min-w-[180px] flex-1 space-y-1">
          <label
            htmlFor={`whatif-${selectedId}`}
            className="flex items-center justify-between font-medium text-slate-700"
          >
            <span>{config.paramLabel}</span>
            <span className="font-mono text-indigo-700">{Math.round(paramValue * 100)}%</span>
          </label>
          <input
            id={`whatif-${selectedId}`}
            type="range"
            min={config.min}
            max={config.max}
            step={config.step}
            value={paramValue}
            onChange={(e) => setParamValue(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </div>
        <button
          type="button"
          disabled={simulate.isPending}
          onClick={() => simulate.mutate()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Play className="size-3" aria-hidden="true" />
          {simulate.isPending ? 'Đang mô phỏng…' : 'Chạy mô phỏng'}
        </button>
      </div>

      {errorMsg && (
        <p className="flex items-start gap-1.5 text-rose-700" role="alert">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {errorMsg}
        </p>
      )}

      {result && (
        <div
          className="space-y-2 rounded-lg border border-indigo-200 bg-white p-3"
          data-testid="what-if-result"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">Trạng thái: {result.status}</span>
            <span className="font-mono text-[10px] text-slate-500">
              Nguồn giá trị: {result.value_source ?? 'SCENARIO_ASSUMPTION'}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <p className="text-[11px] font-semibold text-slate-600">Baseline từ dữ liệu</p>
              {Object.entries(result.baseline_metrics).length > 0 ? (
                <dl className="mt-1 space-y-0.5">
                  {Object.entries(result.baseline_metrics).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="truncate text-slate-500">{k}</dt>
                      <dd className="font-mono font-medium text-slate-800">{formatVal(v)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-1 text-slate-500">Không có baseline</p>
              )}
            </div>

            <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-2">
              <p className="text-[11px] font-semibold text-indigo-900">Kết quả giả định</p>
              {Object.entries(result.computed_results).length > 0 ? (
                <dl className="mt-1 space-y-0.5">
                  {Object.entries(result.computed_results).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="truncate text-slate-600">{k}</dt>
                      <dd className="font-mono font-semibold text-indigo-900">{formatVal(v)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-1 text-slate-500">Không có kết quả</p>
              )}
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2">
              <p className="text-[11px] font-semibold text-emerald-900">Chênh lệch</p>
              {Object.entries(result.differences).length > 0 ? (
                <dl className="mt-1 space-y-0.5">
                  {Object.entries(result.differences).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="truncate text-slate-600">{k}</dt>
                      <dd className="font-mono font-semibold text-emerald-800">{formatVal(v)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-1 text-slate-500">—</p>
              )}
            </div>
          </div>

          {result.assumptions.length > 0 && (
            <div className="text-[11px] text-slate-600">
              <span className="font-medium text-slate-700">Giả định: </span>
              {result.assumptions.join('; ')}
            </div>
          )}

          {result.limitations.length > 0 && (
            <div className="text-[11px] text-amber-800">
              <span className="font-medium">Giới hạn: </span>
              {result.limitations.join('; ')}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
