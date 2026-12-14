import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  API_AdmissionsExports,
  API_AdmissionsInsights,
  API_AdmissionsList,
  API_AdmissionsListExcel,
  API_AdmissionsReport,
} from '@/api/manager/admissions-insights'
import type { AdmissionInsights } from '@/api/manager/admissions-insights'

import { AdmissionsReports } from './admissions-reports-view'

vi.mock('@/api/manager/admissions-insights', () => ({
  API_AdmissionsExports: vi.fn(),
  API_AdmissionsInsights: vi.fn(),
  API_AdmissionsList: vi.fn(),
  API_AdmissionsListExcel: vi.fn(),
  API_AdmissionsReport: vi.fn(),
  API_AdmissionsReportPdf: vi.fn(),
}))
vi.mock('@/api/manager/analytics', () => ({
  API_ManagerDashboard: vi.fn().mockResolvedValue({ filters: [] }),
}))
vi.mock('../semester-report-section', () => ({
  SemesterReportPreview: ({ report }: { report: { title: string; conclusion: string[] } }) => (
    <div data-testid="report-preview">
      {report.title}: {report.conclusion[0]}
    </div>
  ),
}))

const totals = {
  applications: 180,
  applicants: 180,
  first_choice: 109,
  decided: 136,
  admitted: 87,
  rejected: 49,
  pending: 44,
  confirmed: 54,
  declined: 13,
  awaiting: 20,
}

const insights = {
  selected_year: '2026-2027',
  previous_year: '2025-2026',
  years: ['2025-2026', '2026-2027'],
  totals,
} as unknown as AdmissionInsights

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <AdmissionsReports />
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.mocked(API_AdmissionsExports).mockResolvedValue({ items: [] })
  vi.mocked(API_AdmissionsInsights).mockResolvedValue(insights)
  vi.mocked(API_AdmissionsList).mockResolvedValue({
    report: { code: 'applications', title: 'Hồ sơ xét tuyển' },
    department: 'Phòng Tuyển sinh',
    created_at: '2026-12-11T10:00:00+07:00',
    filters: {},
    status: 'READY',
    note: null,
    columns: ['Thí sinh', 'Ngày nộp', 'Điểm'],
    rows: [['Thí sinh A', '2026-06-30', 27.69]],
    total: 180,
    offset: 0,
  })
  vi.mocked(API_AdmissionsReport).mockResolvedValue({
    title: 'Báo cáo nhập học',
    conclusion: ['87 thí sinh trúng tuyển'],
  } as never)
})

describe('AdmissionsReports', () => {
  it('đếm trước số hồ sơ của mỗi danh sách theo năm đang xem', async () => {
    renderView()
    expect(await screen.findByRole('radio', { name: 'Hồ sơ xét tuyển, 180 hồ sơ' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Hồ sơ chờ kết quả, 44 hồ sơ' })).toBeTruthy()
    expect(screen.getByText(/Sẽ xuất/).textContent).toContain('180')
    // Ngày ISO hiển thị kiểu Việt Nam, điểm giữ dấu phẩy.
    expect(await screen.findByText('30/06/2026')).toBeTruthy()
    expect(API_AdmissionsList).toHaveBeenCalledWith('applications', {
      year_label: '2026-2027',
      limit: 20,
      offset: 0,
    })

    fireEvent.click(screen.getByRole('radio', { name: 'Trúng tuyển chưa trả lời, 20 hồ sơ' }))
    expect(screen.getByText(/Sẽ xuất/).textContent).toContain('20')
    await waitFor(() =>
      expect(API_AdmissionsList).toHaveBeenLastCalledWith('awaiting', {
        year_label: '2026-2027',
        limit: 20,
        offset: 0,
      })
    )
  })

  it('chỉ lập báo cáo tổng hợp sau khi chọn loại báo cáo', async () => {
    renderView()
    await screen.findByRole('radiogroup', { name: 'Loại báo cáo' })
    expect(API_AdmissionsReport).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Tải PDF' })).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: /Báo cáo nhập học/ }))
    expect((await screen.findByTestId('report-preview')).textContent).toContain(
      '87 thí sinh trúng tuyển'
    )
    expect(API_AdmissionsReport).toHaveBeenCalledWith('enrollment', { year_label: '2026-2027' })
    expect(screen.getByRole('button', { name: 'Tải PDF' })).toBeTruthy()
  })

  it('báo khi chưa có năm tuyển sinh nào', async () => {
    vi.mocked(API_AdmissionsInsights).mockResolvedValue({ ...insights, years: [] })
    renderView()
    expect(await screen.findByText('Chưa có hồ sơ tuyển sinh để lập báo cáo')).toBeTruthy()
  })

  it('lịch sử xuất cho tạo lại tệp với đúng bộ lọc đã dùng', async () => {
    vi.mocked(API_AdmissionsExports).mockResolvedValue({
      items: [
        {
          export_id: 5,
          export_kind: 'list',
          code: 'awaiting',
          title: 'Trúng tuyển chưa trả lời',
          file_format: 'xlsx',
          params: { year_label: '2025-2026', major_code: 'CNTT' },
          scope_label: 'Năm 2025-2026 · Ngành Công nghệ thông tin',
          row_count: 7,
          created_at: '2026-12-11T14:00:00Z',
          exported_by: 'Trần Tú',
          mine: false,
        },
      ],
    })
    vi.mocked(API_AdmissionsListExcel).mockResolvedValue(new Blob(['x']))
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    renderView()
    expect(await screen.findByText(/Trần Tú/)).toBeTruthy()
    expect(screen.getByText(/7 hồ sơ/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Tạo lại Trúng tuyển chưa trả lời/ }))
    await waitFor(() =>
      expect(API_AdmissionsListExcel).toHaveBeenCalledWith('awaiting', {
        year_label: '2025-2026',
        major_code: 'CNTT',
      })
    )
  })

  it('chưa xuất lần nào thì nói rõ', async () => {
    renderView()
    expect(await screen.findByText(/Chưa có lần xuất nào/)).toBeTruthy()
  })
})
