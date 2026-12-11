import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'

import type { DataCheckItem } from '@/api/manager/analytics'
import type { StaffWorkboard, WorkboardDataset } from '@/api/staff/dashboard'

import { DataQualityBody, datasetState, sourceConclusion } from './staff-data-pages'

const ds = (id: number, name: string, over: Partial<WorkboardDataset> = {}): WorkboardDataset => ({
  dataset_id: id,
  dataset_name: name,
  last_success_at: '2026-12-05T04:43:05Z',
  last_success_file: 'a.xlsx',
  last_success_by: 'duc',
  last_success_rows: 10,
  latest_attempt_at: null,
  latest_status: 'COMPLETED',
  has_open_failure: false,
  stale_after_days: 30,
  days_since_success: 6,
  is_stale: false,
  ...over,
})

it('bộ dữ liệu: lỗi chưa nạp lại đứng trước chưa nạp và lâu chưa cập nhật', () => {
  expect(datasetState(ds(1, 'A', { has_open_failure: true, is_stale: true }))).toBe('failed')
  expect(datasetState(ds(2, 'B', { last_success_at: null }))).toBe('never')
  expect(datasetState(ds(3, 'C', { is_stale: true }))).toBe('stale')
  const all = [
    ds(1, 'Đăng ký học phần', { has_open_failure: true }),
    ds(2, 'Học kỳ'),
    ds(3, 'Khoa', { is_stale: true }),
  ]
  expect(sourceConclusion(all)).toEqual({
    text: '3 bộ dữ liệu: 1 bộ đang dùng bản mới nhất, 1 bộ lỗi chưa nạp lại được (Đăng ký học phần), 1 bộ lâu chưa cập nhật (Khoa).',
    tone: 'problem',
  })
  expect(sourceConclusion([ds(2, 'Học kỳ')]).tone).toBe('ok')
})

const check = (
  id: string,
  affected: number | null,
  total: number | null,
  over = {}
): DataCheckItem => ({
  check_id: id,
  category: 'completeness',
  title: `Câu hỏi ${id}?`,
  problem_label: `vấn đề ${id}`,
  unit: 'bản ghi',
  affected,
  total,
  samples: affected ? ['SV01', 'SV02'] : [],
  impact: ['Trang A'],
  fix_hint: `Sửa ${id}.`,
  fix_dataset: 'Sinh viên',
  ...over,
})

const board = (checks: DataCheckItem[]): StaffWorkboard => ({
  domain: 'academic',
  conclusion: [],
  open_failures: [],
  issues: [],
  issues_assigned: 0,
  issues_waiting: 0,
  gaps: [],
  checks_total: checks.length,
  checks,
  datasets: [ds(14, 'Sinh viên')],
  stale_datasets: 0,
})

it('chất lượng dữ liệu: kết luận, chỗ nặng nhất lên đầu, nút nạp đúng bộ, ví dụ, phép đạt gộp lại', () => {
  render(
    <DataQualityBody
      board={board([
        check('nhe', 1, 100),
        check('nang', 10, 10),
        check('dat', 0, 5),
        check('loi', null, null),
      ])}
    />
  )
  expect(screen.getByTestId('page-conclusion')).toHaveTextContent(
    '1/3 phép kiểm tra đạt. 2 chỗ cần sửa, nặng nhất: 10/10 vấn đề nang.'
  )
  const items = screen.getAllByTestId(/^check-/)
  expect(items.map((el) => el.dataset.testid)).toEqual(['check-nang', 'check-nhe'])
  const worst = within(items[0]!)
  expect(worst.getByRole('link', { name: 'Nạp bộ Sinh viên' })).toHaveAttribute(
    'href',
    '/staff/upload?dataset_id=14'
  )
  fireEvent.click(worst.getByRole('button', { name: 'Xem ví dụ' }))
  expect(worst.getByText('SV01')).toBeVisible()
  expect(worst.getByText('và 8 khác')).toBeVisible()
  expect(screen.getByTestId('passed-checks')).toHaveTextContent('1 phép kiểm tra đạt')
  expect(screen.getByText(/1 phép chưa kiểm tra được/)).toBeInTheDocument()
  expect(screen.getByText('Không có yêu cầu sửa lỗi nào đang chờ bạn.')).toBeVisible()
})

it('chất lượng dữ liệu: mọi phép đạt thì báo xanh, mảng chưa có phép kiểm tra thì nói rõ', () => {
  const { unmount } = render(<DataQualityBody board={board([check('dat', 0, 5)])} />)
  expect(screen.getByTestId('page-conclusion')).toHaveTextContent('Cả 1 phép kiểm tra đều đạt')
  unmount()
  render(<DataQualityBody board={board([])} />)
  expect(screen.getByText('Mảng dữ liệu này chưa có phép kiểm tra chất lượng.')).toBeVisible()
})
