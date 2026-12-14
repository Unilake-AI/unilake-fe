import { useState } from 'react'

import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'

import { getApiErrorMessage } from '@/api/http'
import { API_ProposeValueMapping } from '@/api/staff/upload'
import type { ValueIssueGroup } from '@/types/staff-upload'

import { formatIssueMessage } from './staff-business-import'

const kinds: Record<string, string> = {
  string: 'Văn bản',
  integer: 'Số nguyên',
  decimal: 'Số',
  date: 'Ngày',
  boolean: 'Có hoặc Không',
}

const CHOICE_VI_LABELS: Record<string, string> = {
  Draft: 'Bản nháp',
  DRAFT: 'Bản nháp',
  Active: 'Đang hoạt động',
  ACTIVE: 'Đang hoạt động',
  Retired: 'Ngừng hoạt động',
  RETIRED: 'Ngừng hoạt động',
  Inactive: 'Ngừng hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  Open: 'Đang mở',
  OPEN: 'Đang mở',
  Closed: 'Đã đóng',
  CLOSED: 'Đã đóng',
  Resigned: 'Đã nghỉ việc',
  RESIGNED: 'Đã nghỉ việc',
}

function choiceDisplayLabel(choice: { value: string; label: string }) {
  return CHOICE_VI_LABELS[choice.value] ?? CHOICE_VI_LABELS[choice.label] ?? choice.label
}

function findSemanticSuggestion(
  rawValue: string | null | undefined,
  choices: { value: string; label: string }[]
) {
  if (!rawValue) return null
  const norm = rawValue.trim().toLowerCase()
  return (
    choices.find((c) => {
      const vi = choiceDisplayLabel(c).trim().toLowerCase()
      return vi === norm || c.value.trim().toLowerCase() === norm || c.label.trim().toLowerCase() === norm
    }) ?? null
  )
}

function ValueIssue({ group, path }: { group: ValueIssueGroup; path: string }) {
  const [target, setTarget] = useState('')
  const propose = useMutation({
    mutationFn: () =>
      API_ProposeValueMapping(path, {
        field: group.field,
        source_value: group.value ?? '',
        target_value: target,
      }),
    onSuccess: (request) => toast.success(`Đã gửi đề xuất #${request.request_id} đến Data Admin`),
    onError: (error) => toast.error(getApiErrorMessage(error, 'Không gửi được đề xuất.')),
  })
  const hasBounds = group.minimum != null || group.maximum != null
  const suggested = findSemanticSuggestion(group.value, group.choices)
  return (
    <details className="rounded border border-rose-200 p-2">
      <summary className="cursor-pointer font-medium">
        {group.label}
        {group.value != null && ` · “${group.value}”`} · {group.affected_rows} dòng
      </summary>
      <div className="mt-2 space-y-2">
        {suggested && (
          <div className="grid gap-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 text-xs sm:grid-cols-2">
            <div>
              <span className="text-slate-500">Giá trị trong tệp: </span>
              <span className="font-semibold text-[#172033]">{group.value}</span>
            </div>
            <div>
              <span className="text-slate-500">Giá trị hệ thống đề xuất: </span>
              <span className="font-semibold text-[#15803D]">{choiceDisplayLabel(suggested)}</span>
            </div>
            <p className="sm:col-span-2 text-slate-600">
              Giá trị nguồn có ý nghĩa tương ứng với danh mục chuẩn của hệ thống.
            </p>
          </div>
        )}
        <p>{formatIssueMessage(group.code)}</p>
        <p>
          {kinds[group.kind] ?? group.kind} ·{' '}
          {group.required ? 'Bắt buộc khi tạo mới' : 'Có thể để trống'}
          {group.max_length != null && ` · Tối đa ${group.max_length} ký tự`}
        </p>
        {hasBounds && (
          <p>
            Giới hạn hợp lệ {group.minimum != null && `từ ${group.minimum}`}{' '}
            {group.maximum != null && `đến ${group.maximum}`}
          </p>
        )}
        {group.can_propose && (
          <div className="space-y-2">
            <label className="grid gap-1">
              Giá trị chuẩn cho {group.label}
              <select
                className="rounded border px-2 py-1"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                disabled={propose.isPending || propose.isSuccess}
              >
                <option value="">Chọn sau khi đối chiếu nghiệp vụ</option>
                {group.choices.map((choice) => {
                  const display = choiceDisplayLabel(choice)
                  const isSuggested = suggested?.value === choice.value
                  return (
                    <option key={choice.value} value={choice.value}>
                      {isSuggested ? `${display} (Đề xuất của hệ thống)` : display}
                    </option>
                  )
                })}
              </select>
            </label>
            <button
              type="button"
              className="rounded border px-2 py-1 disabled:opacity-50"
              disabled={!target || propose.isPending || propose.isSuccess}
              onClick={() => propose.mutate()}
            >
              {propose.isPending
                ? 'Đang gửi…'
                : propose.isSuccess
                  ? 'Đã gửi đề xuất'
                  : 'Gửi đề xuất đến Data Admin'}
            </button>
            {propose.isSuccess && (
              <p role="status">
                Đã gửi đề xuất #{propose.data.request_id}. Kiểm tra lại tệp sau khi Data Admin
                duyệt.
              </p>
            )}
            {propose.isError && (
              <p role="alert">{getApiErrorMessage(propose.error, 'Không gửi được đề xuất.')}</p>
            )}
          </div>
        )}
        {!group.can_propose && (
          <p>Đối chiếu ô nguồn với kiểu dữ liệu và quy tắc trên rồi kiểm tra lại.</p>
        )}
        <ul className="list-disc pl-5">
          {group.locations.map((location) => (
            <li key={location.locator}>
              {location.sheet ? `${location.sheet} · ` : ''}
              {location.row_number != null ? `Dòng ${location.row_number}` : location.locator}
            </li>
          ))}
        </ul>
        {group.affected_rows > group.locations.length && (
          <p>Còn {group.affected_rows - group.locations.length} dòng.</p>
        )}
      </div>
    </details>
  )
}

export function StaffValueIssues({
  groups,
  path,
  truncated,
}: {
  groups: ValueIssueGroup[]
  path: string
  truncated?: boolean
}) {
  return (
    <section aria-label="Lỗi giá trị" className="space-y-2 rounded border p-3 text-sm">
      <h3 className="font-semibold">Cần kiểm tra các giá trị sau</h3>
      {groups.map((group) => (
        <ValueIssue
          key={JSON.stringify([path, group.field, group.normalized_value, group.code])}
          group={group}
          path={path}
        />
      ))}
      {truncated && <p>Chỉ hiển thị 100 nhóm đầu tiên.</p>}
    </section>
  )
}
