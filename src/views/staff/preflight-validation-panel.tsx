'use client'

import { useState } from 'react'

import { AlertCircle, Copy, Lightbulb } from 'lucide-react'

import { Button, Card, Tag } from '@/components/page/page-parts'

export type PreflightErrorItem = {
  sheet?: string | null
  row?: number | null
  column?: string | null
  field?: string | null
  value?: string | number | null
  code?: string | null
  message: string
  suggestion?: string | null
}

function getSuggestion(item: PreflightErrorItem): string {
  if (item.suggestion) return item.suggestion
  const code = (item.code ?? '').toUpperCase()
  if (code.includes('MISSING') || code.includes('REQUIRED')) {
    return 'Bổ sung giá trị bắt buộc từ hồ sơ nguồn chính thức.'
  }
  if (code.includes('REF') || code.includes('NOT_FOUND')) {
    return 'Đối chiếu lại danh mục tham chiếu được cấp quyền trước khi nạp.'
  }
  if (code.includes('DUP') || code.includes('CONFLICT')) {
    return 'Đối chiếu các dòng có cùng mã để xác định bản ghi trùng hoặc xung đột.'
  }
  if (code.includes('FORMAT') || code.includes('INVALID')) {
    return 'Kiểm tra lại định dạng và danh sách giá trị hợp lệ theo biểu mẫu.'
  }
  return 'Kiểm tra lại giá trị tại dòng và cột tương ứng trong tệp nguồn.'
}

export function PreflightValidationPanel({
  filename,
  datasetName,
  totalRows,
  validRows,
  invalidRows,
  errors,
}: {
  filename: string
  datasetName: string
  totalRows: number
  validRows: number
  invalidRows: number
  errors: PreflightErrorItem[]
}) {
  const [filterCode, setFilterCode] = useState('')
  const [copied, setCopied] = useState(false)

  const validPct = totalRows > 0 ? Math.round((validRows / totalRows) * 1000) / 10 : 0
  const errorCodes = Array.from(new Set(errors.map((e) => e.code).filter(Boolean))) as string[]
  const filtered = filterCode ? errors.filter((e) => e.code === filterCode) : errors

  const handleCopy = () => {
    const text = filtered
      .map(
        (e) =>
          `[${e.sheet || 'Sheet 1'}] Dòng ${e.row ?? '?'} · ${e.field || e.column || '—'}: ${e.message} (Giá trị: ${e.value ?? 'Trống'})`
      )
      .join('\n')
    void navigator.clipboard?.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card
      title="Kết quả kiểm tra tệp"
      subtitle={`${filename} · ${datasetName}`}
      right={
        invalidRows > 0 ? (
          <Tag tone="red">Có lỗi cần sửa</Tag>
        ) : (
          <Tag tone="emerald">Hợp lệ</Tag>
        )
      }
    >
      <div className="space-y-5 p-4">
        {/* 3 Summary Cards */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-xs text-slate-500">Tổng số dòng</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#172033]">
              {totalRows.toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-xs text-slate-500">Hợp lệ</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#15803D]">
              {validRows.toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-xs text-slate-500">Không hợp lệ</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#DC2626]">
              {invalidRows.toLocaleString('vi-VN')}
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="bg-[#15803D]" style={{ width: `${validPct}%` }} />
            <div className="bg-[#DC2626]" style={{ width: `${Math.max(0, 100 - validPct)}%` }} />
          </div>
          <p className="text-xs text-slate-500">
            {validPct.toLocaleString('vi-VN')}% bản ghi đạt kiểm tra.
          </p>
        </div>

        {/* Error Detail List */}
        {errors.length > 0 && (
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#172033]">Chi tiết lỗi dữ liệu</h3>
              {errorCodes.length > 0 && (
                <select
                  aria-label="Lọc theo loại lỗi"
                  value={filterCode}
                  onChange={(e) => setFilterCode(e.target.value)}
                  className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
                >
                  <option value="">Tất cả lỗi</option>
                  {errorCodes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-3">
              {filtered.map((err, idx) => (
                <div key={idx} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#172033]">
                      <AlertCircle className="size-4 shrink-0 text-[#DC2626]" />
                      <span>
                        {err.row != null ? `Dòng ${err.row}` : 'Lỗi cấu trúc'}
                        {err.field || err.column ? ` · ${err.field || err.column}` : ''}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{err.sheet || 'Sheet 1'}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">Giá trị nguồn</span>
                    <span className="font-mono font-semibold text-[#DC2626]">
                      {err.value !== null && err.value !== undefined && String(err.value) !== ''
                        ? String(err.value)
                        : '(Trống)'}
                    </span>
                  </div>

                  <p className="text-sm text-[#172033]">{err.message}</p>

                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
                      <Lightbulb className="size-3.5 text-[#D97706]" />
                      <span>Đề xuất xử lý</span>
                    </div>
                    <p>{getSuggestion(err)}</p>
                  </div>
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              icon={<Copy className="size-3.5" />}
              onClick={handleCopy}
            >
              {copied ? 'Đã sao chép báo cáo lỗi' : 'Sao chép báo cáo lỗi'}
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}
