import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/api/http'
import type { IngestionDatasetStatus, IngestionSummaryResponse } from '@/api/manager/analytics'

import { IngestionTab, agoText, datasetState } from './ingestion-tab'

import type { AxiosAdapter } from 'axios'

const dataset = (over: Partial<IngestionDatasetStatus>): IngestionDatasetStatus => ({
  dataset_id: 1,
  dataset_name: 'Ngành đào tạo',
  last_success_at: '2026-12-08T09:50:00Z',
  last_success_file: '02_Nganh_moi.xlsx',
  last_success_by: 'duc',
  last_success_rows: 3,
  latest_attempt_at: '2026-12-08T09:50:00Z',
  latest_status: 'COMPLETED',
  has_open_failure: false,
  stale_after_days: 30,
  days_since_success: 2,
  is_stale: false,
  ...over,
})

const SUMMARY: IngestionSummaryResponse = {
  window_days: 7,
  uploads_recent: 75,
  succeeded_recent: 56,
  failed_recent: 19,
  uploaders_recent: 2,
  open_failures: [
    {
      job_id: 7,
      file_name: '11_Dang_ky.xlsx',
      dataset_id: 2,
      dataset_name: 'Đăng ký học phần',
      uploaded_by: 'duc',
      uploaded_at: '2026-12-08T03:11:00Z',
      error_code: 'AUTO_PIPELINE_PROCESSING_FAILED',
      error_text: 'Bước xử lý tự động bị lỗi giữa chừng.',
      action: 'Báo quản trị viên kiểm tra, sau đó nhân viên nhập lại tệp.',
      fallback_at: '2026-12-05T04:43:00Z',
    },
  ],
  datasets: [
    dataset({ dataset_id: 2, dataset_name: 'Đăng ký học phần', has_open_failure: true }),
    dataset({}),
  ],
  conclusion: [
    '11/12 bộ dữ liệu nhập thành công ở lần gần nhất; Đăng ký học phần nhập lỗi ngày 08/12, hệ thống vẫn dùng dữ liệu ngày 05/12.',
  ],
}

describe('IngestionTab', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
  })

  it('nêu lỗi còn treo kèm việc cần làm, lỗi đã khắc phục trong nhật ký để xám', async () => {
    http.defaults.adapter = ((config) => {
      const data =
        config.url === '/manager/ingestion/summary'
          ? SUMMARY
          : {
              items: [
                {
                  job_id: 3,
                  file_name: '02_Nganh.xlsx',
                  dataset_id: 1,
                  dataset_name: 'Ngành đào tạo',
                  domain: 'academic',
                  uploaded_by: 'duc',
                  uploaded_at: '2026-12-08T09:34:00Z',
                  processing_status: 'FAILED',
                  quality_summary: {},
                  synchronization_status: {},
                  processing_error: 'IMPORT_FACULTY_REIMPORT_REQUIRED',
                  error_text: 'Danh mục Khoa đã thay đổi.',
                  resolved_at: '2026-12-08T09:50:00Z',
                },
              ],
              total: 1,
              limit: 25,
              offset: 0,
            }
      return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
    }) as AxiosAdapter

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <IngestionTab domain="academic" />
      </QueryClientProvider>
    )

    expect(await screen.findByTestId('ingestion-conclusion')).toHaveTextContent(
      'Đăng ký học phần nhập lỗi ngày 08/12'
    )
    const kpis = screen.getByRole('group', { name: 'Chỉ số nhập liệu' })
    expect(kpis).toHaveTextContent('56 thành công · 19 lỗi')

    const todo = screen.getByTestId('ingestion-open-failures')
    expect(todo).toHaveTextContent('Bước xử lý tự động bị lỗi giữa chừng.')
    expect(todo).toHaveTextContent('Việc cần làm: Báo quản trị viên kiểm tra')
    expect(todo).toHaveTextContent('Hệ thống vẫn đang dùng dữ liệu nhập lúc')

    const table = screen.getByTestId('ingestion-datasets')
    expect(within(table).getByText('Lần nhập mới nhất bị lỗi')).toBeInTheDocument()
    expect(within(table).getByText('Ổn')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/SYNCED|Chưa đánh giá/)

    // Nhật ký chỉ tải khi mở ra.
    expect(screen.queryByTestId('ingestion-log')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Xem tất cả lượt nhập/ }))
    const log = await screen.findByTestId('ingestion-log')
    expect(await within(log).findByText('Lỗi, đã khắc phục')).toBeInTheDocument()
    expect(within(log).queryByText('Danh mục Khoa đã thay đổi.')).not.toBeInTheDocument()
    client.clear()
  })

  it('tình trạng bộ dữ liệu chỉ tô màu khi có vấn đề', () => {
    expect(datasetState(dataset({})).tone).toBeNull()
    expect(datasetState(dataset({ is_stale: true, days_since_success: 40 })).label).toBe(
      'Quá mốc 30 ngày'
    )
    expect(datasetState(dataset({ last_success_at: null, is_stale: true })).label).toBe(
      'Chưa có dữ liệu'
    )
    expect(agoText(null)).toBe('Chưa từng nhập thành công')
    expect(agoText(1)).toBe('Hôm qua')
  })
})
