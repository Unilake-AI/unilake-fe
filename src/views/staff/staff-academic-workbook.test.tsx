import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  API_ConfirmAcademicWorkbook,
  AcademicCatalogConflict,
  API_GetStaffImportReport,
  API_PreviewAcademicWorkbook,
  API_UploadIngestion,
} from '@/api/staff/upload'
import type { DatasetItem } from '@/types/datasets'
import type { IngestionJob } from '@/types/ingestion'
import type { StaffImportReport } from '@/types/staff-upload'

import { StaffAcademicWorkbook } from './staff-academic-workbook'

vi.mock('@/api/staff/upload', () => ({
  API_ConfirmAcademicWorkbook: vi.fn(),
  API_GetStaffImportReport: vi.fn(),
  AcademicCatalogConflict: class extends Error {
    constructor(readonly issues: string[]) {
      super('Catalog conflict')
    }
  },
  API_PreviewAcademicWorkbook: vi.fn(),
  API_UploadIngestion: vi.fn(),
}))

async function previewAndSubmit() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <StaffAcademicWorkbook
        datasets={['student', 'class', 'enrollment'].map(
          (kind, index) =>
            ({
              dataset_id: index + 2,
              dataset_name: kind,
              upload_import_types: [`academic_${kind}`],
            }) as DatasetItem
        )}
        onRunningChange={() => undefined}
      />
    </QueryClientProvider>
  )
  fireEvent.change(screen.getByLabelText('Workbook Đào tạo'), {
    target: { files: [new File(['fixture'], 'academic.xlsx')] },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Xem trước workbook' }))
  expect(await screen.findByRole('combobox', { name: 'Bộ tiếp nhận cho student' })).toHaveValue('2')
  expect(screen.getByRole('combobox', { name: 'Bộ tiếp nhận cho class' })).toHaveValue('3')
  expect(screen.getByRole('combobox', { name: 'Bộ tiếp nhận cho enrollment' })).toHaveValue('4')
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận nạp workbook' }))
  return client
}

describe('nạp workbook Đào tạo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const plan = {
      catalog: { to_create: [], unchanged: [], created: [], conflicts: [] },
      steps: ['student', 'class', 'enrollment'].map((sheet, index) => ({
        sheet,
        dataset_id: index + 2,
        import_type: `academic_${sheet}`,
        label: sheet,
        rows: 1,
        csv: 'field\nvalue\n',
      })),
    }
    vi.mocked(API_PreviewAcademicWorkbook).mockResolvedValue(plan)
    vi.mocked(API_ConfirmAcademicWorkbook).mockResolvedValue(plan)
    let job = 0
    vi.mocked(API_UploadIngestion).mockImplementation(() =>
      Promise.resolve({ ingestion_job_id: ++job } as IngestionJob)
    )
  })

  it('chỉ gửi bước sau khi bước trước xác nhận đã ghi DB', async () => {
    let commitFirst: ((report: StaffImportReport) => void) | undefined
    vi.mocked(API_GetStaffImportReport)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            commitFirst = resolve
          })
      )
      .mockResolvedValue({ database_committed: true, database_status: 'SYNCED' })
    const client = await previewAndSubmit()
    await waitFor(() => expect(API_GetStaffImportReport).toHaveBeenCalledWith(1))
    expect(API_UploadIngestion).toHaveBeenCalledTimes(1)
    expect(API_ConfirmAcademicWorkbook).toHaveBeenCalledWith(expect.any(File), {
      academic_student: 2,
      academic_class: 3,
      academic_enrollment: 4,
    })
    commitFirst?.({ database_committed: true, database_status: 'SYNCED' })
    await waitFor(() => expect(screen.getAllByText('Đã ghi vào cơ sở dữ liệu')).toHaveLength(3))
    expect(
      vi
        .mocked(API_UploadIngestion)
        .mock.calls.map(([request]) => [
          request.importOptions?.import_type,
          request.mode === 'existing' && request.datasetId,
        ])
    ).toEqual([
      ['academic_student', 2],
      ['academic_class', 3],
      ['academic_enrollment', 4],
    ])
    client.clear()
  })

  it('giữ bước sau ở trạng thái chưa nạp nếu ghi DB thất bại', async () => {
    vi.mocked(API_GetStaffImportReport).mockResolvedValue({
      database_committed: false,
      database_status: 'FAILED',
    })
    const client = await previewAndSubmit()
    expect(await screen.findByText(/Các bước sau chưa được gửi/)).toBeInTheDocument()
    expect(API_UploadIngestion).toHaveBeenCalledTimes(1)
    expect(screen.getAllByText('Chưa nạp')).toHaveLength(2)
    client.clear()
  })

  it('không gửi job nếu danh mục đổi sau khi xem trước', async () => {
    vi.mocked(API_ConfirmAcademicWorkbook).mockRejectedValue(
      new AcademicCatalogConflict(['Sheet course, dòng 2: credit_hours (DB: 3; tệp: 4).'])
    )
    const client = await previewAndSubmit()
    expect(await screen.findByText(/credit_hours/)).toBeInTheDocument()
    expect(API_UploadIngestion).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Xác nhận nạp workbook' })).toBeDisabled()
    client.clear()
  })
})
