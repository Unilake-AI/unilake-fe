import { expect, it } from 'vitest'

import type { StaffWorkboard } from '@/api/staff/dashboard'

import { classConclusion, classSourceNote, classStudentRows } from './academic-class-students'

const enrollment = (id: number, code: string, program: string, status = 'Registered') => ({
  enrollment_id: id,
  student_code: code,
  full_name: `SV ${code}`,
  enrollment_status: status,
  program_code: program,
  program_name: `CT ${program}`,
})
const grade = (id: number, code: string, total: number | null) => ({
  enrollment_id: id,
  student_code: code,
  class_code: 'L1',
  midterm_score: 5,
  final_score: total,
  total_score: total,
  letter_grade: total == null ? null : total >= 4 ? 'C' : 'F',
})

it('ghép đăng ký với điểm, trạng thái tiếng Việt, sinh viên có vấn đề lên đầu', () => {
  const rows = classStudentRows(
    [
      enrollment(1, 'SV1', 'P1'),
      enrollment(2, 'SV2', 'P1'),
      enrollment(3, 'SV3', 'P2'),
      enrollment(4, 'SV4', 'P1', 'Dropped'),
      enrollment(5, 'SV5', 'P3'),
    ],
    [grade(1, 'SV1', 8), grade(2, 'SV2', 3.5), grade(3, 'SV3', 7)],
    new Set(['P1']),
    new Set(['P1', 'P2'])
  )
  expect(rows.map((r) => r.student_code)).toEqual(['SV2', 'SV5', 'SV3', 'SV1', 'SV4'])
  const [failed, missing, outside, ok, dropped] = rows
  expect(failed).toMatchObject({ failed: true, total: 3.5, status: 'Đã đăng ký' })
  expect(missing).toMatchObject({ missing: true, outside: null }) // P3 chưa có khung
  expect(outside).toMatchObject({ outside: true, failed: false })
  expect(ok).toMatchObject({ outside: false, failed: false, missing: false })
  expect(dropped).toMatchObject({ cancelled: true, missing: false, status: 'Đã hủy' })
})

it('kết luận: đếm điểm, không đạt, ngoài khung; chưa đến hạn thì không báo đỏ vì thiếu điểm', () => {
  const rows = classStudentRows(
    [enrollment(1, 'SV1', 'P1'), enrollment(2, 'SV2', 'P2')],
    [grade(1, 'SV1', 8)],
    new Set(['P1']),
    new Set(['P1', 'P2'])
  )
  expect(classConclusion(rows, 40, false)).toEqual({
    text: '2 sinh viên đăng ký (sức chứa 40). 1/2 đã có điểm tổng kết, tất cả đều đạt. 1 sinh viên học phần này không nằm trong khung chương trình của họ.',
    bad: true,
  })
  const inside = classStudentRows(
    [enrollment(1, 'SV1', 'P1')],
    [],
    new Set(['P1']),
    new Set(['P1'])
  )
  expect(classConclusion(inside, null, false)).toEqual({
    text: '1 sinh viên đăng ký. Chưa đến hạn nhập điểm.',
    bad: false,
  })
  expect(classConclusion(inside, null, true)).toEqual({
    text: '1 sinh viên đăng ký. Chưa sinh viên nào có điểm tổng kết.',
    bad: true,
  })
})

it('dòng nguồn: chỉ các bộ của lớp, ngày cập nhật mới nhất, lần nạp lỗi đang treo', () => {
  const ds = (id: number, name: string, at: string | null) => ({
    dataset_id: id,
    dataset_name: name,
    last_success_at: at,
    last_success_file: null,
    last_success_by: null,
    last_success_rows: null,
    latest_attempt_at: null,
    latest_status: null,
    has_open_failure: false,
    stale_after_days: 30,
    days_since_success: null,
    is_stale: false,
  })
  const board = {
    datasets: [
      ds(18, 'Lớp học phần', '2026-12-05T04:43:05Z'),
      ds(20, 'Đăng ký học phần', '2026-12-06T01:00:00Z'),
      ds(14, 'Sinh viên', '2026-12-09T01:00:00Z'),
    ],
    open_failures: [
      { job_id: 94, dataset_id: 20, dataset_name: 'Đăng ký học phần', uploaded_at: 'x' },
      { job_id: 7, dataset_id: 14, dataset_name: 'Sinh viên', uploaded_at: 'y' },
    ],
  } as unknown as StaffWorkboard
  const note = classSourceNote(board)!
  expect(note.count).toBe(2)
  expect(note.latest).toBe('2026-12-06T01:00:00Z')
  expect(note.failures.map((f) => f.job_id)).toEqual([94])
})
