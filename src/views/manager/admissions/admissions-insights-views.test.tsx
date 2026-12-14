import type { ReactNode } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { API_AdmissionsInsights } from '@/api/manager/admissions-insights'
import type { AdmissionInsights, MajorInsight } from '@/api/manager/admissions-insights'

import { AdmissionsAnalysisView, analysisConclusion } from './admissions-analysis-view'
import {
  AdmissionsEnrollmentView,
  defaultYears,
  enrollmentConclusion,
  rateChange,
  rateTable,
} from './admissions-enrollment-view'
import { AdmissionsResultsView, resultsConclusion, scoreChange } from './admissions-results-view'
import { change } from './insights-shell'

vi.mock('@/api/manager/admissions-insights', () => ({ API_AdmissionsInsights: vi.fn() }))
vi.mock('@/api/manager/analytics', () => ({
  API_ManagerDashboard: vi.fn().mockResolvedValue({ filters: [] }),
}))
vi.mock('../report-parts', () => ({
  ManagerGate: ({ children }: { children: (c: unknown) => ReactNode }) =>
    children({ domains: [{ domain: 'admissions' }] }),
}))
vi.mock('recharts', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('recharts')
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 600, height: 300 }}>{children}</div>
    ),
  }
})

const totals = (over: Partial<AdmissionInsights['totals']> = {}) => ({
  applications: 0,
  applicants: 0,
  first_choice: 0,
  decided: 0,
  admitted: 0,
  rejected: 0,
  pending: 0,
  confirmed: 0,
  declined: 0,
  awaiting: 0,
  ...over,
})

function major(code: string, name: string, over: Partial<MajorInsight>): MajorInsight {
  return {
    ...totals(),
    major_code: code,
    major_name: name,
    previous_applications: null,
    min_admitted_score: null,
    previous_min_admitted_score: null,
    previous_confirmation_rate: null,
    ...over,
  }
}

const DATA: AdmissionInsights = {
  selected_year: '2025-2026',
  previous_year: '2024-2025',
  years: ['2024-2025', '2025-2026'],
  data_freshness: null,
  totals: totals({
    applications: 100,
    applicants: 95,
    first_choice: 60,
    decided: 90,
    admitted: 60,
    rejected: 30,
    pending: 10,
    confirmed: 45,
    declined: 5,
    awaiting: 10,
  }),
  previous_totals: totals({ applications: 90, decided: 90, admitted: 45, confirmed: 30 }),
  compare_until: '2025-07-31',
  previous_same_period: 80,
  majors: [
    major('CNTT', 'Công nghệ thông tin', {
      applications: 60,
      previous_applications: 40,
      first_choice: 45,
      decided: 55,
      admitted: 40,
      rejected: 15,
      pending: 5,
      confirmed: 30,
      declined: 4,
      awaiting: 6,
      min_admitted_score: 21.5,
      previous_min_admitted_score: 20,
      previous_confirmation_rate: 60,
    }),
    major('QTKD', 'Quản trị kinh doanh', {
      applications: 40,
      previous_applications: 40,
      first_choice: 15,
      decided: 35,
      admitted: 20,
      rejected: 15,
      pending: 5,
      confirmed: 15,
      declined: 1,
      awaiting: 4,
      min_admitted_score: 18,
    }),
  ],
  methods: [
    {
      method_code: 'THPT',
      method_name: 'Điểm thi THPT',
      applications: 70,
      decided: 60,
      admitted: 40,
    },
    { method_code: 'HB', method_name: 'Xét học bạ', applications: 30, decided: 30, admitted: 20 },
  ],
  method_by_major: [
    { major_code: 'CNTT', method_code: 'THPT', applications: 45 },
    { major_code: 'CNTT', method_code: 'HB', applications: 15 },
    { major_code: 'QTKD', method_code: 'THPT', applications: 25 },
    { major_code: 'QTKD', method_code: 'HB', applications: 15 },
  ],
  provinces: [{ province: 'Đồng Nai', applicants: 30 }],
  province_missing: 65,
  score_methods: [
    {
      method_code: 'THPT',
      method_name: 'Điểm thi THPT',
      max_score: 30,
      bin_width: 1,
      decided: 90,
      admitted: 60,
      min_admitted_score: 18,
      score_missing: 0,
      bins: [
        { score_from: 17, score_to: 18, admitted: 0, rejected: 20, confirmed: 0, declined: 0 },
        { score_from: 18, score_to: 19, admitted: 20, rejected: 10, confirmed: 15, declined: 1 },
        { score_from: 21, score_to: 22, admitted: 40, rejected: 0, confirmed: 30, declined: 4 },
      ],
    },
    {
      method_code: 'DGNL',
      method_name: 'Đánh giá năng lực',
      max_score: 1200,
      bin_width: 50,
      decided: 12,
      admitted: 8,
      min_admitted_score: 905,
      score_missing: 2,
      bins: [
        { score_from: 900, score_to: 950, admitted: 5, rejected: 4, confirmed: 2, declined: 3 },
        { score_from: 950, score_to: 1000, admitted: 3, rejected: 0, confirmed: 3, declined: 0 },
      ],
    },
  ],
  score_missing: 0,
  confirmation_season: [],
  pending_cases: [
    {
      admission_id: 1,
      full_name: 'Nguyễn Văn A',
      major_name: 'Công nghệ thông tin',
      method_name: 'Điểm thi THPT',
      application_date: '2025-06-01',
      admission_score: null,
      days_waiting: 42,
    },
  ],
  awaiting_cases: [
    {
      admission_id: 2,
      full_name: 'Trần Thị B',
      major_name: 'Quản trị kinh doanh',
      method_name: 'Xét học bạ',
      application_date: '2025-06-03',
      admission_score: 24.25,
      days_waiting: 20,
    },
  ],
  major_years: [
    {
      year_label: '2024-2025',
      major_code: 'CNTT',
      major_name: 'Công nghệ thông tin',
      admitted: 10,
      confirmed: 6,
      declined: 4,
    },
    {
      year_label: '2024-2025',
      major_code: 'QTKD',
      major_name: 'Quản trị kinh doanh',
      admitted: 10,
      confirmed: 9,
      declined: 1,
    },
    {
      year_label: '2025-2026',
      major_code: 'CNTT',
      major_name: 'Công nghệ thông tin',
      admitted: 40,
      confirmed: 30,
      declined: 4,
    },
    {
      year_label: '2025-2026',
      major_code: 'QTKD',
      major_name: 'Quản trị kinh doanh',
      admitted: 20,
      confirmed: 15,
      declined: 1,
    },
  ],
}

function renderView(view: ReactNode, data: AdmissionInsights = DATA) {
  vi.mocked(API_AdmissionsInsights).mockResolvedValue(data)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{view}</QueryClientProvider>)
}

describe('change', () => {
  it('ghi dấu tăng giảm và bỏ qua khi không so được', () => {
    expect(change(60, 40)).toBe('+50%')
    expect(change(30, 40)).toBe('−25%')
    expect(change(40, 40)).toBe('0%')
    expect(change(5, 0)).toBeNull()
    expect(change(5, null)).toBeNull()
  })
})

describe('scoreChange', () => {
  it('viết mức thay đổi điểm thành chữ', () => {
    expect(scoreChange(19.81, 18.4)).toEqual({ diff: 1.41, text: 'Tăng 1,41 điểm' })
    expect(scoreChange(18.78, 20.37)?.text).toBe('Giảm 1,59 điểm')
    expect(scoreChange(18, 18)?.text).toBe('Không đổi')
    expect(scoreChange(18, null)).toBeNull()
  })
})

describe('rateChange', () => {
  it('ghi thay đổi tỷ lệ xác nhận theo điểm %', () => {
    expect(rateChange(40, 80)?.text).toBe('▼ 40 điểm % so với năm trước')
    expect(rateChange(75, 60)?.text).toBe('▲ 15 điểm % so với năm trước')
    expect(rateChange(54.6, 50)?.text).toBe('▲ 4,6 điểm % so với năm trước')
    expect(rateChange(50, 50, '2024-2025')?.text).toBe('Bằng năm 2024-2025')
    expect(rateChange(50, null)).toBeNull()
  })
})

describe('rateTable', () => {
  it('mặc định chọn năm so sánh và năm đang xem', () => {
    expect(defaultYears({ ...DATA, years: ['2023-2024', '2024-2025', '2025-2026'] })).toEqual([
      '2024-2025',
      '2025-2026',
    ])
  })

  it('tính tỷ lệ từng năm, thay đổi từ năm đầu tới năm cuối và toàn trường', () => {
    const { rows, total, totalChange } = rateTable(DATA, ['2024-2025', '2025-2026'])
    expect(rows.map((r) => [r.name, r.change?.short])).toEqual([
      ['Công nghệ thông tin', '▲ 15 điểm %'],
      ['Quản trị kinh doanh', '▼ 15 điểm %'],
    ])
    expect(total.map((t) => t?.admitted)).toEqual([20, 60])
    expect(totalChange?.short).toBe('Không đổi')
  })

  it('một năm thì không có cột thay đổi', () => {
    const { rows } = rateTable(DATA, ['2025-2026'])
    expect(rows.every((r) => r.change === null)).toBe(true)
  })
})

describe('câu kết luận', () => {
  it('phân tích tuyển sinh so với cùng kỳ năm trước', () => {
    const { healthy, text } = analysisConclusion(DATA)
    expect(healthy).toBe(true)
    expect(text).toContain('100 hồ sơ của 95 thí sinh, tăng 25% so với cùng kỳ năm 2024-2025')
    expect(text).toContain('80 hồ sơ tới 31/07')
    expect(text).toContain('Tăng mạnh nhất: Công nghệ thông tin (+50%)')
    expect(text).toContain('60% hồ sơ chọn ngành làm nguyện vọng 1.')
  })

  it('kết quả xét tuyển nêu hồ sơ chờ lâu nhất', () => {
    const { healthy, text } = resultsConclusion(DATA)
    expect(healthy).toBe(false)
    expect(text).toBe(
      'Đã có kết quả 90/100 hồ sơ (90%). Trúng tuyển 60, tỷ lệ 66,7% (năm 2024-2025: 50%). ' +
        'Còn 10 hồ sơ chưa có kết quả, lâu nhất đã chờ 42 ngày.'
    )
  })

  it('nhập học so tỷ lệ xác nhận với năm trước', () => {
    const { healthy, text } = enrollmentConclusion(DATA)
    expect(healthy).toBe(false)
    expect(text).toBe(
      '60 thí sinh trúng tuyển; 45 đã xác nhận nhập học (75%, năm 2024-2025: 66,7%). ' +
        '5 từ chối hoặc rút. Còn 10 thí sinh chưa trả lời.'
    )
    expect(enrollmentConclusion({ ...DATA, totals: totals({ applications: 5 }) }).text).toBe(
      'Năm 2025-2026 chưa có thí sinh trúng tuyển.'
    )
  })
})

describe('3 trang tuyển sinh', () => {
  it('Phân tích tuyển sinh: so ngành với năm trước và tỉnh', async () => {
    renderView(<AdmissionsAnalysisView />)
    const rows = within(await screen.findByTestId('major-compare')).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('Công nghệ thông tin60+50%')
    expect(rows[1]).toHaveTextContent('Quản trị kinh doanh400%')
    expect(screen.getByText('Đồng Nai')).toBeInTheDocument()
    expect(screen.getByText('65 thí sinh chưa có tỉnh trong hồ sơ.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Năm tuyển sinh' })).toHaveValue('2025-2026')
  })

  it('Kết quả xét tuyển: xếp ngành theo tỷ lệ trúng, bảng hồ sơ chờ', async () => {
    renderView(<AdmissionsResultsView />)
    const rows = within(await screen.findByTestId('results-by-major')).getAllByRole('listitem')
    expect(rows.map((r) => r.textContent)).toEqual([
      'Công nghệ thông tin72,7%trúng',
      'Quản trị kinh doanh57,1%trúng',
    ])
    expect(within(screen.getByTestId('cutoff-rows')).getAllByRole('row')[0]).toHaveTextContent(
      'Công nghệ thông tin2021,5▲ Tăng 1,5 điểm'
    )
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(
      screen.getByText(
        /Thang 30 điểm, mỗi khoảng 1 điểm\. Điểm trúng tuyển thấp nhất năm 2025-2026: 18\./
      )
    ).toBeInTheDocument()
    // Đổi phương thức: trục điểm theo thang 1.200, điểm trúng thấp nhất của phương thức đó.
    fireEvent.change(screen.getByRole('combobox', { name: 'Phương thức xét tuyển' }), {
      target: { value: 'DGNL' },
    })
    expect(screen.getByText(/Thang 1\.200 điểm, mỗi khoảng 50 điểm\./)).toHaveTextContent(
      'Điểm trúng tuyển thấp nhất năm 2025-2026: 905. 2 hồ sơ đã có kết quả nhưng chưa có điểm.'
    )
  })

  it('Phân tích nhập học: xác nhận theo khoảng điểm tách theo phương thức', async () => {
    renderView(<AdmissionsEnrollmentView />)
    const picker = await screen.findByRole('combobox', { name: 'Phương thức xét tuyển' })
    expect(picker).toHaveValue('THPT')
    expect(screen.getByRole('img', { name: /^21–22 điểm: đã xác nhận 30/ })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /^900–950 điểm/ })).not.toBeInTheDocument()
    fireEvent.change(picker, { target: { value: 'DGNL' } })
    expect(
      screen.getByRole('img', { name: '950–1.000 điểm: đã xác nhận 3, từ chối 0, chưa trả lời 0' })
    ).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /^21–22 điểm/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Xác nhận nhập học theo khoảng điểm/).parentElement).toHaveTextContent(
      'Đánh giá năng lực'
    )
  })

  it('Phân tích nhập học: bảng ngành × năm, bật tắt năm', async () => {
    renderView(<AdmissionsEnrollmentView />)
    const table = await screen.findByTestId('enrollment-by-major')
    expect(
      within(table)
        .getAllByRole('row')
        .map((r) => r.textContent)
    ).toEqual([
      'Công nghệ thông tin60%6/1075%30/40▲ 15 điểm %',
      'Quản trị kinh doanh90%9/1075%15/20▼ 15 điểm %',
    ])
    expect(screen.getByText('Toàn trường')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '2024-2025' }))
    expect(screen.getByRole('button', { name: '2024-2025' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
    expect(screen.queryByRole('columnheader', { name: /Thay đổi/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Chưa có chỉ tiêu theo ngành/)).toBeInTheDocument()
    expect(screen.getByText('Trần Thị B')).toBeInTheDocument()
  })

  it('đổi năm gọi lại API với năm đã chọn, trang trống khi không có hồ sơ', async () => {
    renderView(<AdmissionsAnalysisView />)
    fireEvent.change(await screen.findByRole('combobox', { name: 'Năm tuyển sinh' }), {
      target: { value: '2024-2025' },
    })
    expect(vi.mocked(API_AdmissionsInsights)).toHaveBeenLastCalledWith({ year_label: '2024-2025' })
  })

  it('chọn năm so sánh gọi lại API với compare_year', async () => {
    renderView(<AdmissionsAnalysisView />, {
      ...DATA,
      years: ['2023-2024', '2024-2025', '2025-2026'],
    })
    const compare = await screen.findByRole('combobox', { name: 'So với năm' })
    expect(compare).toHaveValue('2024-2025')
    expect(
      within(compare)
        .getAllByRole('option')
        .map((o) => o.textContent)
    ).toEqual(['So với năm 2024-2025', 'So với năm 2023-2024'])
    fireEvent.change(compare, { target: { value: '2023-2024' } })
    expect(vi.mocked(API_AdmissionsInsights)).toHaveBeenLastCalledWith({
      compare_year: '2023-2024',
    })
  })

  it('báo trống khi phạm vi không có hồ sơ', async () => {
    renderView(<AdmissionsEnrollmentView />, { ...DATA, totals: totals() })
    expect(
      await screen.findByText('Chưa có hồ sơ tuyển sinh trong phạm vi đang xem')
    ).toBeInTheDocument()
  })
})
