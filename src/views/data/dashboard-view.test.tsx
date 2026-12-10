import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/api/http'

import { DataDashboardView } from './dashboard-view'

import type { InternalAxiosRequestConfig } from 'axios'

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <DataDashboardView />
      </QueryClientProvider>
    ),
  }
}

describe('DataDashboardView', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
  })

  it('hiển thị đầy đủ thống kê từ API thực tế và không bịa phần trăm chất lượng tổng', async () => {
    let finishRecentJobs: () => void = () => undefined
    const recentJobs = new Promise<void>((resolve) => {
      finishRecentJobs = resolve
    })
    http.defaults.adapter = (config) => {
      const key = `${config.method} ${config.url}`
      const map: Record<string, unknown> = {
        'get /ingestion/jobs/stats': {
          total: 25,
          queued: 2,
          running: 1,
          success: 18,
          failed: 3,
          retry_wait: 1,
        },
        'get /ingestion/jobs/metrics': {
          average_wait_seconds: 3.4,
          average_processing_seconds: 12.1,
          failure_rate_percent: 12.0,
          oldest_queued_seconds: 8.0,
        },
        'get /ingestion/jobs': [],
        'get /ingestion/workers': [
          {
            worker_id: 'w-1',
            status: 'HEALTHY',
            current_job_id: 99,
            last_heartbeat_at: '2026-11-10T10:00:00Z',
          },
          {
            worker_id: 'w-2',
            status: 'OFFLINE',
            current_job_id: null,
            last_heartbeat_at: '2026-11-10T09:00:00Z',
          },
        ],
        'get /data-quality-issues/stats': {
          total: 9,
          assigned: 4,
          pending_verification: 2,
          verified: 3,
        },
        'get /cleaning-runs': [],
      }
      const response = { data: map[key], status: 200, statusText: 'OK', headers: {}, config }
      return key === 'get /ingestion/jobs'
        ? recentJobs.then(() => response)
        : Promise.resolve(response)
    }

    const { client, container } = renderDashboard()
    try {
      expect(screen.getByText('Đang tải thống kê lượt nạp…')).toBeInTheDocument()
      expect(container.querySelector('.database-loader')).not.toBeInTheDocument()
      expect(await screen.findByText('25')).toBeInTheDocument()
      expect(screen.getByText('12%')).toBeInTheDocument()
      expect(screen.getByText('1 (1 đang chạy job)')).toBeInTheDocument()
      expect(screen.getByText('9')).toBeInTheDocument()
      expect(screen.queryByText(/96,8%/)).not.toBeInTheDocument()
      expect(screen.getByText('Đang tải các lần nạp gần đây…')).toBeInTheDocument()
      finishRecentJobs()
      expect(await screen.findByText('Chưa có lần nạp dữ liệu nào')).toBeInTheDocument()
      expect(screen.queryByText('Đang tải các lần nạp gần đây…')).not.toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it('dùng các kỳ từ báo cáo tiếp nhận và giữ giá trị 0 theo thứ tự thời gian', async () => {
    http.defaults.adapter = (config) =>
      Promise.resolve({
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data:
          config.url === '/governance/reports/overview'
            ? {
                chart_rows: [
                  ['2026-12-03', 12],
                  ['2026-12-01', 0],
                  ['2026-12-02', null],
                ],
                columns: ['Ngày', 'Lượt tiếp nhận'],
              }
            : undefined,
      })

    const { client } = renderDashboard()
    try {
      expect(
        screen.getByRole('heading', { name: 'Xu hướng tiếp nhận dữ liệu' })
      ).toBeInTheDocument()
      expect(
        screen.getByText('Số lượt nạp dữ liệu theo kỳ, bao gồm cả lượt thành công và thất bại.')
      ).toBeInTheDocument()
      const dateSummary = await screen.findByText(
        '01/12/2026: 0 lượt nạp. 02/12/2026: —. 03/12/2026: 12 lượt nạp'
      )
      expect(dateSummary.tagName).toBe('FIGCAPTION')
    } finally {
      client.clear()
    }
  })

  it.each([
    { total: 5, hasShare: true },
    { total: 6, hasShare: false },
  ])('chỉ tính tỷ trọng đồng bộ khi số liệu khớp tổng $total', async ({ total, hasShare }) => {
    http.defaults.adapter = (config) =>
      Promise.resolve({
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data:
          config.url === '/governance/reports/synchronization-status'
            ? {
                columns: ['Trạng thái đồng bộ', 'Số bộ dữ liệu'],
                chart_rows: [
                  ['Thành công', 3],
                  ['Thất bại', 2],
                ],
                summary: [['Tổng bộ dữ liệu', total]],
                status: 'READY',
                offset: 0,
                total: 2,
              }
            : undefined,
      })

    const { client } = renderDashboard()
    try {
      const heading = await screen.findByRole('heading', {
        name: 'Kết quả cập nhật dữ liệu nghiệp vụ',
      })
      const section = within(heading.closest('section')!)
      if (hasShare) {
        expect(await section.findByText('60%')).toBeInTheDocument()
      } else {
        expect(
          await section.findByText('Thành công: 3 bộ dữ liệu. Thất bại: 2 bộ dữ liệu')
        ).toBeInTheDocument()
        expect(section.queryByText('60%')).not.toBeInTheDocument()
      }
    } finally {
      client.clear()
    }
  })

  it('hiển thị trạng thái lỗi khi backend trả 503', async () => {
    http.defaults.adapter = (config: InternalAxiosRequestConfig) =>
      Promise.reject(
        new AxiosError('err', 'ERR_BAD_RESPONSE', config, undefined, {
          status: 503,
          statusText: 'Unavailable',
          headers: new AxiosHeaders(),
          config,
          data: {},
        })
      )

    const { client } = renderDashboard()
    try {
      const alerts = await screen.findAllByRole('alert')
      expect(alerts.length).toBeGreaterThan(0)
    } finally {
      client.clear()
    }
  })
})
