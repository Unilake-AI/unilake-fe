import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'
import type { SemesterReport } from '@/api/manager/analytics'

import { SemesterReportSection } from './semester-report-section'

import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

const REPORT: SemesterReport = {
  title: 'Báo cáo kết quả học tập học kỳ',
  department: 'Phòng Đào tạo',
  period_label: 'HK1 · 2026-2027',
  faculty_label: null,
  published_at: '2026-12-10T08:00:00Z',
  generated_at: '2026-12-11T01:00:00Z',
  conclusion: [
    'Tỷ lệ đạt chung 83% (83/100 lượt có điểm).',
    '1/3 học phần có tỷ lệ đạt dưới 75% cần rà soát, thấp nhất là Học phần A (A) (62,5%).',
  ],
  kpis: [{ label: 'Tỷ lệ đạt', value: '83%', context: '83/100 lượt có điểm' }],
  sections: [
    {
      key: 'courses',
      title: 'Học phần nào cần rà soát?',
      takeaway: '1/3 học phần có tỷ lệ đạt dưới 75% cần rà soát.',
      bands: [
        { label: 'Đạt 100%', count: 1 },
        { label: 'Dưới 75%', count: 1 },
      ],
      table: {
        title: 'Học phần có sinh viên không đạt',
        columns: ['Học phần', 'Tỷ lệ đạt'],
        rows: [['Học phần A (A)', '62,5%']],
        note: 'và 7 học phần khác',
      },
    },
    {
      key: 'faculties',
      title: 'Khoa nào có tỷ lệ đạt thấp?',
      takeaway: 'Chưa xem được theo khoa.',
      bands: [],
      table: {
        title: 'Theo khoa',
        columns: ['Khoa'],
        rows: [],
        empty_text: 'Chưa có số liệu theo khoa.',
      },
    },
  ],
  data_warnings: ['12/12 học phần chưa gắn chương trình đào tạo: ảnh hưởng tới Số liệu theo khoa.'],
  thresholds_note: 'Các mốc đang ở mức thử nghiệm.',
}

describe('SemesterReportSection', () => {
  const original = http.defaults.adapter
  afterEach(() => {
    http.defaults.adapter = original
    vi.restoreAllMocks()
  })

  it('chọn học kỳ, xem trước báo cáo có kết luận và lưu ý dữ liệu, tải PDF', async () => {
    const calls: InternalAxiosRequestConfig[] = []
    http.defaults.adapter = ((config) => {
      calls.push(config)
      const data =
        config.url === '/manager/academic/course-results'
          ? {
              periods: [
                {
                  academic_year: '2026-2027',
                  semester_code: 'HK1-2026-2027',
                  label: 'HK1 · 2026-2027',
                },
                { academic_year: '2025-2026', semester_code: 'HK2', label: 'HK2 · 2025-2026' },
              ],
              period: {
                academic_year: '2026-2027',
                semester_code: 'HK1-2026-2027',
                label: 'HK1 · 2026-2027',
              },
              faculties: [],
              courses: [],
              classes: [],
            }
          : config.params?.format === 'pdf'
            ? new Blob(['%PDF'])
            : REPORT
      return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
    }) as AxiosAdapter
    const createUrl = vi.fn(() => 'blob:report')
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <SemesterReportSection />
      </QueryClientProvider>
    )

    const period = await screen.findByLabelText('Học kỳ báo cáo')
    expect(period).toHaveValue('2026-2027|HK1-2026-2027')
    expect(screen.getByTestId('report-card-results')).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByText('Sắp có')).not.toBeInTheDocument()

    fireEvent.change(period, { target: { value: '2025-2026|HK2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Xem trước báo cáo' }))
    const report = await screen.findByTestId('semester-report')
    await waitFor(() =>
      expect(
        calls.some(
          (c) => c.url === '/manager/academic/reports/results' && c.params?.semester_code === 'HK2'
        )
      ).toBe(true)
    )
    expect(within(report).getByTestId('report-conclusion')).toHaveTextContent(
      '1/3 học phần có tỷ lệ đạt dưới 75% cần rà soát'
    )
    expect(within(report).getByTestId('report-section-courses')).toHaveTextContent(
      'và 7 học phần khác'
    )
    expect(within(report).getByTestId('report-section-faculties')).toHaveTextContent(
      'Chưa có số liệu theo khoa.'
    )
    expect(within(report).getByTestId('report-warnings')).toHaveTextContent(
      '12/12 học phần chưa gắn chương trình đào tạo'
    )

    fireEvent.click(screen.getByRole('button', { name: 'Tải PDF' }))
    await waitFor(() => expect(createUrl).toHaveBeenCalled())
    expect(calls.at(-1)?.params).toMatchObject({ format: 'pdf', semester_code: 'HK2' })

    // Đổi sang báo cáo Tổ chức giảng dạy: phần xem trước cũ đóng lại, gọi đúng API mới.
    fireEvent.click(screen.getByTestId('report-card-teaching'))
    expect(screen.queryByTestId('semester-report')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xem trước báo cáo' }))
    await screen.findByTestId('semester-report')
    expect(calls.at(-1)?.url).toBe('/manager/academic/reports/teaching')

    // Báo cáo chất lượng dữ liệu không theo học kỳ: ẩn ô chọn kỳ, không gửi tham số kỳ.
    fireEvent.click(screen.getByTestId('report-card-quality'))
    expect(screen.queryByLabelText('Học kỳ báo cáo')).not.toBeInTheDocument()
    expect(screen.getByTestId('report-current-state')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tải PDF' }))
    await waitFor(() => expect(calls.at(-1)?.url).toBe('/manager/academic/reports/quality'))
    expect(calls.at(-1)?.params).toEqual({ format: 'pdf' })
    client.clear()
  })

  it('tô đỏ mức có vấn đề theo đánh dấu của backend, kèm đúng đơn vị', async () => {
    const { SemesterReportPreview } = await import('./semester-report-section')
    render(
      <SemesterReportPreview
        report={{
          ...REPORT,
          sections: [
            {
              key: 'fill',
              title: 'Lớp học phần có đủ sinh viên không?',
              takeaway: '',
              bands: [
                { label: 'Vắng', count: 3, unit: 'lớp', tone: 'bad' },
                { label: 'Vừa đủ', count: 5, unit: 'lớp' },
              ],
            },
          ],
        }}
      />
    )
    const section = screen.getByTestId('report-section-fill')
    expect(section).toHaveTextContent('3 lớp')
    const bars = section.querySelectorAll('span.block')
    expect(bars[0]).toHaveClass('bg-[#BE123C]')
    expect(bars[1]).toHaveClass('bg-slate-400')
  })
})
