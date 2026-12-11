import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { SystemStatus } from '@/api/admin/system-status'

import { SystemStatusView } from './system-status-view'

const day = (d: string, ok = 0, failed = 0) => ({ day: d, ok, failed, other: 0 })

const STATUS: SystemStatus = {
  checked_at: '2026-12-11T09:00:00Z',
  conclusion: 'Cần xem: dịch vụ nền.',
  healthy: false,
  services: [
    {
      key: 'api',
      name: 'Máy chủ API',
      state: 'up',
      last_seen_at: null,
      detail: null,
      impact: 'Không mở được trang nào.',
    },
    {
      key: 'silver',
      name: 'Tiến trình làm sạch dữ liệu',
      state: 'down',
      last_seen_at: '2026-12-11T07:05:00Z',
      detail: null,
      impact: 'Tệp mới sẽ không được làm sạch.',
    },
  ],
  services_conclusion:
    'Tiến trình làm sạch dữ liệu dừng từ 14:05 11/12, tệp mới sẽ không được làm sạch.',
  ai: {
    conclusion: 'Hỏi AI đang dùng Claude (Anthropic) (claude-opus-5-5).',
    healthy: true,
    mode: 'cloud',
    models: [{ provider: 'anthropic', model: 'claude-opus-5-5', tier: 'premium' }],
    requests_per_day_limit: 1000,
    daily_token_budget: 200000,
    questions_today: 0,
    failed_today: 0,
    last_error_at: '2026-12-10T14:14:41Z',
    last_error_code: 'NLQ_UNAVAILABLE',
    daily: [day('2026-12-10', 0, 1), day('2026-12-11')],
  },
  sessions: {
    access_token_minutes: 900,
    refresh_token_days: 7,
    active_sessions: 14,
    daily_logins: [day('2026-12-11', 3)],
  },
}

vi.mock('@/api/admin/system-status', () => ({
  systemStatusKey: ['admin', 'system-status'],
  getSystemStatus: vi.fn(() => Promise.resolve(STATUS)),
}))

describe('SystemStatusView', () => {
  it('hiện kết luận, dịch vụ bị dừng kèm ảnh hưởng và số liệu thật', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SystemStatusView />
      </QueryClientProvider>
    )

    expect(await screen.findByTestId('system-conclusion')).toHaveTextContent(
      'Cần xem: dịch vụ nền.'
    )
    const silver = screen.getByTestId('service-silver')
    expect(within(silver).getByText('Đã dừng')).toBeInTheDocument()
    expect(within(silver).getByText('Tệp mới sẽ không được làm sạch.')).toBeInTheDocument()
    expect(within(screen.getByTestId('service-api')).getByText('Đang chạy')).toBeInTheDocument()
    expect(screen.queryByText('Tình trạng nạp dữ liệu')).not.toBeInTheDocument()
    expect(screen.getByText('Mô hình AI không phản hồi')).toBeInTheDocument()
    expect(screen.getByText('15 giờ')).toBeInTheDocument()
  })
})
