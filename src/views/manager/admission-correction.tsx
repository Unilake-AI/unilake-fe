'use client'

import { useId, useState } from 'react'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { http } from '@/api/http'
import { filterControlClassName } from '@/components/page/filter-bar'
import { Button } from '@/components/page/page-parts'

const resultStates = {
  APPLIED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  ACCEPTED: 'Trúng tuyển',
  REJECTED: 'Không trúng tuyển',
}
const enrollmentStates = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  DECLINED: 'Từ chối',
  WITHDRAWN: 'Đã rút',
}
const fields: Record<string, string> = {
  admission_score: 'Điểm xét tuyển',
  admission_status: 'Kết quả xét tuyển',
  enrollment_status: 'Xác nhận nhập học',
  enrollment_date: 'Ngày xác nhận',
}
type Preview = {
  fields: string[]
  before: Record<string, string | number | null>
  after: Record<string, string | number | null>
}
type Correction = { correction_id: string; status: string; result: { preview: Preview } }

function valueLabel(value: string | number | null | undefined) {
  if (value == null) return 'Chưa có'
  const statuses: Record<string, string> = { ...resultStates, ...enrollmentStates }
  return statuses[String(value)] ?? String(value)
}

export function AdmissionCorrection({
  datasetId,
  admissionId,
  revision,
  enrollment,
}: {
  datasetId: number
  admissionId: number
  revision: number
  enrollment: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [state, setState] = useState('')
  const [score, setScore] = useState('')
  const [date, setDate] = useState('')
  const client = useQueryClient()
  const preview = useMutation({
    mutationFn: async () =>
      (
        await http.post<Correction>('/admissions/corrections', {
          dataset_id: datasetId,
          admission_id: admissionId,
          expected_revision: revision,
          operation: enrollment ? 'ENROLLMENT_CORRECTION' : 'RESULT_CORRECTION',
          reason: reason.trim(),
          changes: enrollment
            ? { enrollment_status: state, ...(date ? { enrollment_date: date } : {}) }
            : {
                ...(state ? { admission_status: state } : {}),
                ...(score ? { admission_score: score } : {}),
              },
        })
      ).data,
  })
  const apply = useMutation({
    mutationFn: async (request: Correction) => {
      await http.post(
        '/admissions/corrections/' + encodeURIComponent(request.correction_id) + '/apply'
      )
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['staff-workspace-records'] })
      void client.invalidateQueries({ queryKey: ['staff-workspace-relation'] })
    },
  })
  const comparison = preview.data?.result.preview
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        Đính chính hồ sơ
      </Button>
    )
  return (
    <section aria-label="Đính chính hồ sơ" className="space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">Đính chính hồ sơ</h3>
      {apply.isSuccess ? (
        <p role="status">Đã áp dụng đính chính.</p>
      ) : comparison ? (
        <>
          <p>Đối chiếu thay đổi dự kiến trước khi áp dụng.</p>
          <ul className="space-y-1">
            {comparison.fields
              .filter((field) => Object.hasOwn(fields, field))
              .map((field) => (
                <li key={field}>
                  {fields[field]} · {valueLabel(comparison.before[field])} →{' '}
                  {valueLabel(comparison.after[field])}
                </li>
              ))}
          </ul>
          {!comparison.fields.length && <p>Giá trị mới trùng với hồ sơ hiện tại.</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={apply.isPending || !comparison.fields.length}
              onClick={() => preview.data && apply.mutate(preview.data)}
            >
              Xác nhận đính chính
            </Button>
            <Button
              variant="outline"
              disabled={apply.isPending}
              onClick={() => {
                preview.reset()
                apply.reset()
              }}
            >
              Quay lại chỉnh sửa
            </Button>
          </div>
          {apply.isError && (
            <p role="alert">
              Không thể áp dụng đính chính. Mở lại hồ sơ để kiểm tra dữ liệu hiện tại rồi thử lại.
            </p>
          )}
        </>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            preview.mutate()
          }}
        >
          <label htmlFor={id} className="grid gap-1">
            {enrollment ? 'Trạng thái nhập học' : 'Kết quả xét tuyển'}
            <select
              id={id}
              className={filterControlClassName}
              value={state}
              onChange={(e) => setState(e.target.value)}
              required={enrollment}
            >
              <option value="">{enrollment ? 'Chọn trạng thái' : 'Giữ nguyên kết quả'}</option>
              {Object.entries(enrollment ? enrollmentStates : resultStates).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                )
              )}
            </select>
          </label>
          {enrollment ? (
            <label className="grid gap-1">
              Ngày xác nhận
              <input
                className={filterControlClassName}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          ) : (
            <label className="grid gap-1">
              Điểm xét tuyển mới
              <input
                className={filterControlClassName}
                type="number"
                min="0"
                step="0.01"
                value={score}
                onChange={(e) => setScore(e.target.value)}
              />
            </label>
          )}
          <label className="grid gap-1">
            Lý do đính chính
            <textarea
              className={filterControlClassName}
              required
              maxLength={2000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <Button
            type="submit"
            disabled={preview.isPending || !reason.trim() || (!state && !score)}
          >
            Xem trước thay đổi
          </Button>
          {preview.isError && (
            <p role="alert">
              Không thể lập bản xem trước. Kiểm tra điểm, trạng thái và thông tin đang lưu của hồ
              sơ.
            </p>
          )}
        </form>
      )}
    </section>
  )
}
