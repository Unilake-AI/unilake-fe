import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/api/http'
import type { StaffWorkboard } from '@/api/staff/dashboard'

import { StaffWorkboardView, buildTasks, workboardDatasetState } from './staff-workboard'

const dataset = {
  dataset_id: 7,
  dataset_name: 'Đăng ký học phần',
  last_success_at: '2026-12-05T04:43:00Z',
  last_success_file: '03_Khoi_tao.xlsx',
  last_success_by: 'duc',
  last_success_rows: 300,
  latest_attempt_at: '2026-12-08T03:11:00Z',
  latest_status: 'FAILED',
  has_open_failure: true,
  stale_after_days: 30,
  days_since_success: 6,
  is_stale: false,
}

const BOARD: StaffWorkboard = {
  domain: 'academic',
  conclusion: ['1 bộ dữ liệu đang lỗi cần nạp lại: Đăng ký học phần.'],
  open_failures: [
    {
      job_id: 94,
      file_name: '11_Dang_ky.xlsx',
      dataset_id: 7,
      dataset_name: 'Đăng ký học phần',
      uploaded_by: 'duc',
      uploaded_at: '2026-12-08T03:11:00Z',
      error_code: 'AUTO_PIPELINE_PROCESSING_FAILED',
      error_text: 'Bước xử lý tự động bị lỗi giữa chừng.',
      action: 'Báo quản trị viên kiểm tra, sau đó nạp lại tệp.',
      fallback_at: '2026-12-05T04:43:00Z',
    },
  ],
  issues: [
    {
      issue_id: 'i-2',
      title: 'Chờ xác minh mã lớp',
      dataset_name: null,
      status: 'PENDING_VERIFICATION',
      created_at: null,
    },
  ],
  issues_assigned: 0,
  issues_waiting: 1,
  gaps: [
    {
      check_id: 'course_without_curriculum',
      problem_label: 'học phần chưa gắn chương trình đào tạo',
      affected: 12,
      total: 12,
      unit: 'học phần',
      fix_hint: 'Nhập bộ Khung chương trình có danh sách học phần.',
      impact: ['Tỷ lệ đạt theo khoa'],
    },
  ],
  checks_total: 14,
  datasets: [
    dataset,
    {
      ...dataset,
      dataset_id: 8,
      dataset_name: 'Khoa',
      has_open_failure: false,
      days_since_success: 2,
    },
  ],
  stale_datasets: 0,
}

describe('StaffWorkboardView', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
  })

  it('hiện kết luận, việc cần làm theo thứ tự ưu tiên và bảng bộ dữ liệu', async () => {
    http.defaults.adapter = (config) =>
      Promise.resolve({ data: BOARD, status: 200, statusText: 'OK', headers: {}, config })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <StaffWorkboardView domain="academic" name="Đào tạo" />
      </QueryClientProvider>
    )

    expect(await screen.findByTestId('workboard-conclusion')).toHaveTextContent(
      'đang lỗi cần nạp lại: Đăng ký học phần'
    )
    expect(screen.getByRole('link', { name: 'Lần nạp lỗi chưa khắc phục: 1' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Phiếu lỗi giao cho tôi: 0' })).toHaveAttribute(
      'href',
      '/staff/quality-issues'
    )

    const failure = screen.getByTestId('task-failure-94')
    expect(within(failure).getByRole('link', { name: 'Xem lỗi' })).toHaveAttribute(
      'href',
      '/staff/files/94?tab=errors'
    )
    expect(within(failure).queryByRole('link', { name: 'Nạp lại' })).not.toBeInTheDocument()
    expect(within(failure).getByText(/Báo quản trị viên kiểm tra/)).toBeInTheDocument()

    const table = screen.getByTestId('workboard-datasets')
    expect(within(table).getByText('Lần nạp mới nhất bị lỗi')).toBeInTheDocument()
    expect(within(table).getByText('Ổn')).toBeInTheDocument()
    client.clear()
  })

  it('xếp việc: nạp lỗi, thiếu dữ liệu, rồi phiếu chờ xác minh', () => {
    expect(buildTasks(BOARD).map((t) => t.kind)).toEqual([
      'Nạp lỗi',
      'Thiếu dữ liệu',
      'Chờ xác minh',
    ])
  })

  it('chỉ tô đỏ bộ dữ liệu có vấn đề', () => {
    expect(workboardDatasetState(dataset)).toEqual({ label: 'Lần nạp mới nhất bị lỗi', bad: true })
    expect(workboardDatasetState({ ...dataset, has_open_failure: false, is_stale: true })).toEqual({
      label: 'Quá mốc 30 ngày',
      bad: true,
    })
    expect(workboardDatasetState({ ...dataset, has_open_failure: false }).bad).toBe(false)
  })
})
