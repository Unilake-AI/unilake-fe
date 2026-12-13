import { describe, expect, it } from 'vitest'

import type { StaffWorkboard } from '@/api/staff/dashboard'

import { uploadTodos } from './staff-upload-page-parts'
import { sheetAdvice } from './staff-upload-view'

const dataset = (
  id: number,
  name: string,
  extra: Partial<StaffWorkboard['datasets'][number]> = {}
) => ({
  dataset_id: id,
  dataset_name: name,
  last_success_at: '2026-12-01T00:00:00Z',
  last_success_file: 'a.xlsx',
  last_success_by: 'duc',
  last_success_rows: 10,
  latest_attempt_at: null,
  latest_status: 'SUCCESS',
  has_open_failure: false,
  stale_after_days: 30,
  days_since_success: 3,
  is_stale: false,
  ...extra,
})

const board = (over: Partial<StaffWorkboard>): StaffWorkboard => ({
  domain: 'academic',
  conclusion: [],
  open_failures: [],
  issues: [],
  issues_assigned: 0,
  issues_waiting: 0,
  gaps: [],
  checks_total: 0,
  datasets: [],
  stale_datasets: 0,
  ...over,
})

describe('uploadTodos', () => {
  it('liệt kê tệp lỗi trước, rồi bộ dữ liệu chưa nạp và dữ liệu cũ; không lặp bộ đang lỗi', () => {
    const todos = uploadTodos(
      board({
        open_failures: [
          {
            job_id: 7,
            file_name: '11_Dang_ky.xlsx',
            dataset_id: 20,
            dataset_name: 'Đăng ký học phần',
            uploaded_by: 'duc',
            uploaded_at: null,
            error_code: null,
            error_text: 'Thiếu cột Mã sinh viên',
            action: '',
            fallback_at: null,
          },
        ],
        datasets: [
          dataset(20, 'Đăng ký học phần', { last_success_at: null }),
          dataset(2, 'Khung chương trình', { last_success_at: null }),
          dataset(16, 'Học phần', { is_stale: true, days_since_success: 45 }),
          dataset(14, 'Sinh viên'),
        ],
      })
    )
    expect(todos.map((t) => t.title)).toEqual([
      '11_Dang_ky.xlsx nạp không thành công',
      'Khung chương trình chưa có dữ liệu',
      'Học phần đã 45 ngày chưa cập nhật',
    ])
    // Tệp lỗi chỉ còn nút Xem lỗi; nạp lại không đi qua yêu cầu sửa dữ liệu nên đã bỏ.
    expect(todos[0]?.actions.map((a) => a.href)).toEqual(['/staff/files/7?tab=errors'])
  })

  it('không có việc thì trả về rỗng', () => {
    expect(uploadTodos(board({ datasets: [dataset(14, 'Sinh viên')] }))).toEqual([])
  })
})

describe('sheetAdvice', () => {
  const sheet = (over: Record<string, unknown>) =>
    ({ name: 'S', status: 'skipped', candidates: [], unsupported_workflows: [], ...over }) as never

  it('nói rõ tệp của phòng nào khi không có quyền', () => {
    expect(sheetAdvice(sheet({ status: 'forbidden_domain', foreign_domains: ['hr'] }), [])).toMatch(
      /dữ liệu Nhân sự, tài khoản của bạn không nạp được/
    )
  })

  it('hướng dẫn sửa dòng tiêu đề khi không giống mẫu nào', () => {
    expect(sheetAdvice(sheet({ status: 'manual', reason: 'unrecognized_layout' }), [])).toMatch(
      /Dòng đầu tiên phải là tên cột/
    )
  })

  it('sheet nhận ra được thì không cần gợi ý', () => {
    expect(sheetAdvice(sheet({ status: 'recognized' }), [])).toBeNull()
  })
})
