import { expect, it } from 'vitest'

import { issuesConclusion } from './reports-view'

it('ưu tiên yêu cầu chờ xác minh trong câu kết luận', () => {
  expect(issuesConclusion({ total: 0 })).toBe(
    'Chưa có yêu cầu sửa dữ liệu nào trong phạm vi phòng phụ trách.'
  )
  expect(issuesConclusion({ total: 5, assigned: 2, pending_verification: 3 })).toBe(
    '3 yêu cầu đã sửa xong đang chờ bạn xác minh; nên xử lý những yêu cầu này trước.'
  )
  expect(issuesConclusion({ total: 5, assigned: 2, pending_verification: 0 })).toBe(
    'Không có yêu cầu chờ xác minh; 2 yêu cầu đang được sửa.'
  )
  expect(issuesConclusion({ total: 5, assigned: 0, pending_verification: 0 })).toBe(
    'Tất cả yêu cầu đã được xác minh xong.'
  )
})
