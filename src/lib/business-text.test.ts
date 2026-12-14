import { describe, expect, it } from 'vitest'

import { toBusinessList, toBusinessText } from './business-text'

describe('business-text', () => {
  it('bỏ mã kỹ thuật trong ngoặc và đổi tên bảng, tên mảng', () => {
    expect(toBusinessText('Chưa có dữ liệu chuyên cần của sinh viên (attendance).')).toBe(
      'Chưa có dữ liệu chuyên cần của sinh viên.'
    )
    expect(toBusinessText("Phạm vi phân tích thuộc domain 'academic' trên 0 mục kết quả.")).toBe(
      'Phạm vi phân tích thuộc mảng Đào tạo trên 0 mục kết quả.'
    )
  })

  it('bỏ hẳn câu chỉ toàn thuật ngữ kỹ thuật', () => {
    expect(toBusinessText('Phase 7.2 đánh giá định tính; chưa xếp hạng WSM/TOPSIS.')).toBeNull()
    expect(toBusinessText('Nguồn gold.course_performance ghi nhận giá trị định lượng=26.')).toBe(
      'Nguồn dữ liệu đã công bố ghi nhận giá trị định lượng=26.'
    )
    expect(toBusinessText('record_count theo snapshot')).toBeNull()
    expect(toBusinessList(['A.', 'A.', null, 'gold_snapshot_id lỗi'])).toEqual(['A.'])
  })
})
