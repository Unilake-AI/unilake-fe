'use client'

import { useState } from 'react'

import { AlertCircle, CheckCircle2, Copy, FileSpreadsheet } from 'lucide-react'

import { Button, Card, EmptyState, Tag } from '@/components/page/page-parts'

export type CorrectionLevel = 'AUTO_NORMALIZE' | 'REQUIRE_CONFIRMATION' | 'MANUAL_CORRECTION'

export type CorrectionRow = {
  id: string
  rowNumber?: number | null
  sheet?: string | null
  columnLabel: string
  currentValue?: string | number | null
  issueReason: string
  suggestedValue?: string | null
  suggestionReason?: string | null
  level: CorrectionLevel
  statusLabel: string
  statusTone?: 'slate' | 'amber' | 'emerald' | 'red' | 'sky'
}

const LEVEL_LABELS: Record<CorrectionLevel, string> = {
  AUTO_NORMALIZE: 'Có thể chuẩn hóa',
  REQUIRE_CONFIRMATION: 'Cần xác nhận',
  MANUAL_CORRECTION: 'Đối soát thủ công',
}

export function CorrectionWorkspaceTable({
  filename,
  datasetName,
  totalRecords,
  validRecords,
  rows,
  onConfirmChange,
}: {
  filename: string
  datasetName?: string
  totalRecords?: number
  validRecords?: number
  rows: CorrectionRow[]
  onConfirmChange?: (row: CorrectionRow, nextValue: string) => void
}) {
  const [editedValues, setEditedValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.id, r.suggestedValue ?? '']))
  )
  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({})
  const [copied, setCopied] = useState(false)

  const confirmedCount = Object.values(confirmedIds).filter(Boolean).length
  const total = totalRecords ?? rows.length
  const valid = validRecords ?? Math.max(0, total - rows.length)

  const handleConfirm = (row: CorrectionRow) => {
    const val = (editedValues[row.id] ?? '').trim()
    if (!val) return
    setConfirmedIds((prev) => ({ ...prev, [row.id]: true }))
    onConfirmChange?.(row, val)
  }

  const handleCopyConfirmed = () => {
    const confirmedRows = rows.filter((r) => confirmedIds[r.id])
    const text = confirmedRows
      .map(
        (r) =>
          `Dòng ${r.rowNumber ?? '?'} · ${r.columnLabel}: "${r.currentValue ?? '(Để trống)'}" → "${editedValues[r.id] ?? ''}"`
      )
      .join('\n')
    void navigator.clipboard?.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card>
      <div className="space-y-5 p-4 sm:p-5">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#15803D]">
              <FileSpreadsheet className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033]">{filename}</h2>
              {datasetName && <p className="text-xs text-slate-500">{datasetName}</p>}
            </div>
          </div>
          {rows.length > 0 ? (
            <Tag tone="red">Cần hiệu chỉnh</Tag>
          ) : (
            <Tag tone="emerald">Hợp lệ</Tag>
          )}
        </div>

        {/* 3 Summary Cards */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-xs text-slate-500">Tổng bản ghi</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#172033]">
              {total.toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-xs text-slate-500">Hợp lệ</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#15803D]">
              {valid.toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-xs text-slate-500">Cần hiệu chỉnh</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#DC2626]">
              {rows.length.toLocaleString('vi-VN')}
            </p>
          </div>
        </div>

        {/* Recommendation List */}
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172033]">Đề xuất hiệu chỉnh</h3>
            <span className="text-xs font-medium text-slate-500">
              {confirmedCount}/{rows.length} đã xác nhận
            </span>
          </div>

          {rows.length === 0 ? (
            <EmptyState title="Không có bản ghi nào cần hiệu chỉnh" />
          ) : (
            <div className="space-y-3">
              {rows.map((row) => {
                const isConfirmed = Boolean(confirmedIds[row.id])
                const val = editedValues[row.id] ?? ''
                const hasCurrent =
                  row.currentValue !== null &&
                  row.currentValue !== undefined &&
                  String(row.currentValue) !== ''

                return (
                  <div
                    key={row.id}
                    className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#172033]">
                        {isConfirmed ? (
                          <CheckCircle2 className="size-4 text-[#15803D]" />
                        ) : (
                          <AlertCircle className="size-4 text-[#D97706]" />
                        )}
                        <span>
                          {row.rowNumber != null ? `Dòng ${row.rowNumber}` : 'Cấu trúc'} ·{' '}
                          {row.columnLabel}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {LEVEL_LABELS[row.level]}
                      </span>
                    </div>

                    <p className="text-sm text-slate-700">{row.issueReason}</p>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg bg-[#FFF1F2] p-3">
                        <p className="text-[11px] font-medium text-slate-500">Giá trị hiện tại</p>
                        <p className="mt-1 font-mono text-sm font-semibold text-[#BE123C]">
                          {hasCurrent ? String(row.currentValue) : '(Để trống)'}
                        </p>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                        <label className="block text-[11px] font-medium text-slate-500">
                          Giá trị đề xuất
                          <input
                            type="text"
                            value={val}
                            disabled={isConfirmed}
                            onChange={(e) =>
                              setEditedValues((prev) => ({
                                ...prev,
                                [row.id]: e.target.value,
                              }))
                            }
                            placeholder="Nhập giá trị chính xác"
                            className="mt-1 h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm font-medium text-[#172033] focus:border-[#BE123C] focus:outline-none disabled:bg-slate-100"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-500">
                        {row.suggestionReason ?? 'Đối chiếu lại với dữ liệu nguồn chính thức.'}
                      </p>
                      <Button
                        variant={isConfirmed ? 'outline' : 'primary'}
                        disabled={!val.trim() || isConfirmed}
                        onClick={() => handleConfirm(row)}
                      >
                        {isConfirmed ? 'Đã xác nhận' : 'Xác nhận hiệu chỉnh'}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {rows.length > 0 && (
            <Button
              variant="outline"
              disabled={confirmedCount === 0}
              icon={<Copy className="size-3.5" />}
              onClick={handleCopyConfirmed}
              className="w-full"
            >
              {copied
                ? 'Đã sao chép các thay đổi đã xác nhận'
                : 'Sao chép các thay đổi đã xác nhận'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
