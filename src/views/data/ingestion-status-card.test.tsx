import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { IngestionStatusCard } from './ingestion-status-card'

vi.mock('@/api/admin/system-status', () => ({
  ingestionStatusKey: ['data', 'ingestion-status'],
  getIngestionStatus: vi.fn(() =>
    Promise.resolve({
      conclusion: '3 lượt đang chờ ở bước làm sạch nhưng tiến trình làm sạch dữ liệu không chạy.',
      healthy: false,
      failed_24h: 1,
      waiting: 3,
      stages: [
        { key: 'ingestion', name: 'Đọc tệp', waiting: 0, oldest_waiting_at: null, failed_24h: 1 },
        { key: 'silver', name: 'Làm sạch', waiting: 3, oldest_waiting_at: null, failed_24h: 0 },
      ],
      daily: [{ day: '2026-12-11', ok: 2, failed: 1, other: 0 }],
    })
  ),
}))

describe('IngestionStatusCard', () => {
  it('hiện kết luận, hàng chờ, lỗi 24 giờ và liên kết sang trang dữ liệu', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <IngestionStatusCard />
      </QueryClientProvider>
    )
    expect(await screen.findByTestId('ingestion-status')).toHaveTextContent(
      '3 lượt đang chờ ở bước làm sạch'
    )
    expect(screen.getByText('3 chờ')).toBeInTheDocument()
    expect(screen.getByText('1 lỗi trong 24 giờ')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem các tệp đã nạp' })).toHaveAttribute(
      'href',
      '/data/files'
    )
  })
})
