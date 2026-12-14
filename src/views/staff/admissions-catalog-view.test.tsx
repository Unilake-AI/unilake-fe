import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { YearDetailView } from './admissions-catalog-view'

import type { AxiosAdapter } from 'axios'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

function renderYearDetail() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const onBack = vi.fn()
  return {
    client,
    onBack,
    ...render(
      <QueryClientProvider client={client}>
        <YearDetailView
          yearRow={{
            admission_year_id: 1,
            year_label: '2026–2027',
            start_date: '2026-01-01',
            end_date: '2026-12-31',
            status_code: 'CLOSED',
          }}
          onBack={onBack}
        />
      </QueryClientProvider>
    ),
  }
}

describe('YearDetailView', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('hiển thị header compact, tổng hợp năm, và khám phá theo ngành / phương thức / hồ sơ / nhập học', async () => {
    const capturedCalls: { url?: string; params?: Record<string, unknown> }[] = []
    const adapter: AxiosAdapter = (config) => {
      capturedCalls.push({ url: config.url, params: config.params as Record<string, unknown> })
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /staff/dashboard': {
          domain: 'admissions',
          dataset_id: 5,
          sources: [],
          filters: [],
          metrics: [
            {
              key: 'applicants_count',
              label: 'Số thí sinh duy nhất',
              unit: 'người',
              definition: '',
              value: 20,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applicants', params: {} },
            },
            {
              key: 'applications_count',
              label: 'Tổng hồ sơ xét tuyển',
              unit: 'hồ sơ',
              definition: '',
              value: 20,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: {} },
            },
            {
              key: 'pending_count',
              label: 'Hồ sơ chưa có kết quả',
              unit: 'hồ sơ',
              definition: '',
              value: 20,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: { admission_status: 'APPLIED' } },
            },
            {
              key: 'accepted_count',
              label: 'Hồ sơ trúng tuyển',
              unit: 'hồ sơ',
              definition: '',
              value: 0,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: { admission_status: 'ACCEPTED' } },
            },
            {
              key: 'confirmed_count',
              label: 'Hồ sơ đã xác nhận nhập học',
              unit: 'hồ sơ',
              definition: '',
              value: 0,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'enrollment', params: {} },
            },
          ],
          charts: [
            {
              key: 'by_major',
              label: 'Hồ sơ theo ngành',
              unit: 'hồ sơ',
              points: [
                {
                  label: 'An toàn thông tin',
                  value: 4,
                  drilldown: { entity: 'applications', params: { major_code: 'ATTT' } },
                },
                {
                  label: 'Công nghệ thông tin',
                  value: 4,
                  drilldown: { entity: 'applications', params: { major_code: 'CNTT' } },
                },
                {
                  label: 'Khoa học máy tính',
                  value: 3,
                  drilldown: { entity: 'applications', params: { major_code: 'KHMT' } },
                },
                {
                  label: 'Kỹ thuật phần mềm',
                  value: 3,
                  drilldown: { entity: 'applications', params: { major_code: 'KTPM' } },
                },
                {
                  label: 'Marketing',
                  value: 3,
                  drilldown: { entity: 'applications', params: { major_code: 'MKT' } },
                },
                {
                  label: 'Kế toán',
                  value: 3,
                  drilldown: { entity: 'applications', params: { major_code: 'KT' } },
                },
              ],
            },
            {
              key: 'by_method',
              label: 'Hồ sơ theo phương thức',
              unit: 'hồ sơ',
              points: [
                {
                  label: 'Điểm thi THPT',
                  value: 15,
                  drilldown: { entity: 'applications', params: { admission_method_code: 'THPT' } },
                },
                {
                  label: 'Học bạ',
                  value: 5,
                  drilldown: { entity: 'applications', params: { admission_method_code: 'HB' } },
                },
              ],
            },
          ],
          checks: [],
        },
        'get /staff/business/admissions/methods': { items: [] },
        'get /staff/business/academic/majors': { items: [] },
        'get /staff/business/admissions/applications': { items: [], total: 0 },
        'get /staff/business/admissions/enrollment': { items: [], total: 0 },
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderYearDetail()
    try {
      expect(await screen.findByText('0/20 hồ sơ')).toBeInTheDocument()
      expect(screen.getByText('Đã kết thúc')).toBeInTheDocument()

      // Toàn bộ 6 ngành hiển thị (không cắt Top 5)
      expect(screen.getByRole('link', { name: 'Kế toán' })).toHaveAttribute(
        'href',
        '/staff/admissions/applications?year_label=2026%E2%80%932027&major_code=KT'
      )

      // Tìm kiếm theo ngành
      fireEvent.change(screen.getByLabelText('Tìm kiếm ngành đào tạo'), {
        target: { value: 'Kế toán' },
      })
      expect(screen.queryByRole('link', { name: 'Marketing' })).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Kế toán' })).toBeInTheDocument()

      // Chuyển tab Theo phương thức
      fireEvent.click(screen.getByRole('button', { name: 'Theo phương thức' }))
      expect(await screen.findByText('75.0%')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Điểm thi THPT' })).toHaveAttribute(
        'href',
        '/staff/admissions/applications?year_label=2026%E2%80%932027&method_code=THPT'
      )

      // Chuyển tab Hồ sơ xét tuyển & Xác nhận nhập học
      fireEvent.click(screen.getByRole('button', { name: 'Hồ sơ xét tuyển' }))
      await screen.findByText('Không có hồ sơ phù hợp')
      expect(
        capturedCalls.some(
          (c) =>
            c.url === '/staff/business/admissions/applications' &&
            c.params?.year_label === '2026–2027'
        )
      ).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Xác nhận nhập học' }))
      await screen.findByLabelText('Tình trạng xác nhận')
      await screen.findByText('Chưa có hồ sơ xác nhận nhập học phù hợp')
      expect(
        capturedCalls.some(
          (c) =>
            c.url === '/staff/business/admissions/applications' &&
            c.params?.year_label === '2026–2027' &&
            c.params?.admission_status === 'ACCEPTED'
        )
      ).toBe(true)
    } finally {
      client.clear()
    }
  })
})
