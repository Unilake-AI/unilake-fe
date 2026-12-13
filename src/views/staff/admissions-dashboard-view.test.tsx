import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { AdmissionsDashboard } from './admissions-dashboard-view'

import type { AxiosAdapter } from 'axios'

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <AdmissionsDashboard />
      </QueryClientProvider>
    ),
  }
}

describe('AdmissionsDashboard', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('hiển thị đầy đủ 4 KPI, tiến độ xét tuyển, 2 biểu đồ cho phép và ẩn 3 chart trùng lặp', async () => {
    const adapter: AxiosAdapter = (config) => {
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
              label: 'Tổng thí sinh duy nhất',
              unit: 'người',
              definition: 'Số thí sinh duy nhất',
              value: 45,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applicants', params: {} },
            },
            {
              key: 'applications_count',
              label: 'Hồ sơ xét tuyển',
              unit: 'hồ sơ',
              definition: 'Tổng hồ sơ',
              value: 60,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: {} },
            },
            {
              key: 'pending_count',
              label: 'Chưa có kết quả',
              unit: 'hồ sơ',
              definition: 'Hồ sơ chờ kết quả',
              value: 15,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: { admission_status: 'APPLIED' } },
            },
            {
              key: 'accepted_count',
              label: 'Trúng tuyển',
              unit: 'hồ sơ',
              definition: 'Hồ sơ trúng tuyển',
              value: 35,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: { admission_status: 'ACCEPTED' } },
            },
            {
              key: 'rejected_count',
              label: 'Không trúng tuyển',
              unit: 'hồ sơ',
              definition: 'Hồ sơ không trúng tuyển',
              value: 10,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: { admission_status: 'REJECTED' } },
            },
            {
              key: 'confirmed_count',
              label: 'Hồ sơ đã xác nhận nhập học',
              unit: 'hồ sơ',
              definition: 'Hồ sơ xác nhận nhập học',
              value: 28,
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
                  label: 'Công nghệ thông tin',
                  value: 35,
                  drilldown: { entity: 'applications', params: { major_code: 'CNTT' } },
                },
                {
                  label: 'Kỹ thuật phần mềm',
                  value: 25,
                  drilldown: { entity: 'applications', params: { major_code: 'KTPM' } },
                },
              ],
            },
            {
              key: 'by_method',
              label: 'Hồ sơ theo phương thức',
              unit: 'hồ sơ',
              points: [
                {
                  label: 'Học bạ',
                  value: 40,
                  drilldown: { entity: 'applications', params: { admission_method_code: 'HB' } },
                },
                {
                  label: 'Điểm THPT',
                  value: 20,
                  drilldown: { entity: 'applications', params: { admission_method_code: 'THPT' } },
                },
              ],
            },
            {
              key: 'admission_progress',
              label: 'Tiến độ hồ sơ xét tuyển',
              unit: 'hồ sơ',
              points: [
                { label: 'APPLIED', value: 15, drilldown: { entity: 'applications', params: {} } },
              ],
            },
            {
              key: 'final_results',
              label: 'Kết quả xét tuyển đã chốt',
              unit: 'hồ sơ',
              points: [],
            },
            {
              key: 'enrollment_confirmation',
              label: 'Xác nhận của hồ sơ trúng tuyển',
              unit: 'hồ sơ',
              points: [],
            },
            {
              key: 'registration_trend',
              label: 'Xu hướng tiếp nhận hồ sơ theo thời gian',
              unit: 'hồ sơ',
              points: [],
            },
          ],
          checks: [],
        },
        'get /staff/files/admissions': { items: [], total: 0 },
        'get /data-quality-issues': [],
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderDashboard()
    try {
      const confirmedLabels = await screen.findAllByText('Hồ sơ đã xác nhận nhập học')
      expect(confirmedLabels.length).toBeGreaterThanOrEqual(2)
      expect(screen.getAllByText('45').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('28').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('Hồ sơ theo ngành')).toBeInTheDocument()
      expect(screen.getByText('Hồ sơ theo phương thức')).toBeInTheDocument()
      expect(screen.getByText('66,67%').parentElement).toHaveTextContent('40 hồ sơ')

      // Không render 3 chart trùng lặp hoặc chart xu hướng trên Dashboard chính
      expect(screen.queryByText('Tiến độ hồ sơ xét tuyển')).not.toBeInTheDocument()
      expect(screen.queryByText('Kết quả xét tuyển đã chốt')).not.toBeInTheDocument()
      expect(screen.queryByText('Xác nhận của hồ sơ trúng tuyển')).not.toBeInTheDocument()
      expect(screen.queryByText('Xu hướng tiếp nhận hồ sơ theo thời gian')).not.toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('hiển thị thông báo compact khi dữ liệu chưa phát sinh kết quả và không tạo card rỗng lớn', async () => {
    const adapter: AxiosAdapter = (config) => {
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
              label: 'Tổng thí sinh',
              unit: 'người',
              definition: '',
              value: 20,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applicants', params: {} },
            },
            {
              key: 'applications_count',
              label: 'Hồ sơ xét tuyển',
              unit: 'hồ sơ',
              definition: '',
              value: 20,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: {} },
            },
            {
              key: 'pending_count',
              label: 'Chưa có kết quả',
              unit: 'hồ sơ',
              definition: '',
              value: 20,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: { admission_status: 'APPLIED' } },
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
              key: 'admission_progress',
              label: 'Tiến độ hồ sơ xét tuyển',
              unit: 'hồ sơ',
              points: [
                { label: 'APPLIED', value: 20, drilldown: { entity: 'applications', params: {} } },
              ],
            },
            {
              key: 'final_results',
              label: 'Kết quả xét tuyển đã chốt',
              unit: 'hồ sơ',
              points: [],
            },
            {
              key: 'enrollment_confirmation',
              label: 'Xác nhận của hồ sơ trúng tuyển',
              unit: 'hồ sơ',
              points: [],
            },
          ],
          checks: [],
        },
        'get /staff/business/admissions/applications': { items: [], total: 0 },
        'get /staff/business/admissions/methods': { items: [] },
        'get /staff/files/admissions': { items: [], total: 0 },
        'get /data-quality-issues': [],
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderDashboard()
    try {
      expect(await screen.findByText('20 hồ sơ chưa có kết quả cuối.')).toBeInTheDocument()
      expect(
        await screen.findByText('Chưa có số liệu phân bổ hồ sơ theo ngành.')
      ).toBeInTheDocument()
      expect(screen.getByText('Chưa có số liệu theo phương thức xét tuyển.')).toBeInTheDocument()
      expect(screen.queryByText('Kết quả xét tuyển đã chốt')).not.toBeInTheDocument()
      expect(screen.queryByText('Xác nhận của hồ sơ trúng tuyển')).not.toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('không tự tổng hợp từ 1 trang pagination khi dữ liệu vượt quá 100 hồ sơ và API chưa trả chart', async () => {
    const adapter: AxiosAdapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /staff/dashboard': {
          domain: 'admissions',
          dataset_id: 5,
          sources: [],
          filters: [],
          metrics: [
            {
              key: 'applications_count',
              label: 'Hồ sơ xét tuyển',
              unit: 'hồ sơ',
              definition: '',
              value: 150,
              state: 'AVAILABLE',
              updated_at: null,
              drilldown: { entity: 'applications', params: {} },
            },
          ],
          charts: [],
          checks: [],
        },
        'get /staff/business/admissions/applications': {
          items: Array.from({ length: 100 }, (_, i) => ({
            admission_id: i + 1,
            major_name: 'CNTT',
            method_name: 'Học bạ',
          })),
          total: 150,
        },
        'get /staff/business/admissions/methods': { items: [] },
        'get /staff/files/admissions': { items: [], total: 0 },
        'get /data-quality-issues': [],
      }
      return Promise.resolve({ data: map[key], status: 200, statusText: 'OK', headers: {}, config })
    }
    http.defaults.adapter = adapter

    const { client } = renderDashboard()
    try {
      expect(
        await screen.findByText(
          'Dữ liệu vượt quá 100 hồ sơ; API chưa trả thống kê tổng hợp theo ngành.'
        )
      ).toBeInTheDocument()
      expect(
        screen.getByText(
          'Dữ liệu vượt quá 100 hồ sơ; API chưa trả thống kê theo phương thức xét tuyển.'
        )
      ).toBeInTheDocument()
    } finally {
      client.clear()
    }
  })
})
