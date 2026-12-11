import { usePathname } from 'next/navigation'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/api/http'

import { StaffUploadDialog } from './staff-upload-view'

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(() => '/staff/files'),
  useSearchParams: vi.fn(() => new URLSearchParams()),
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const singleDomainContext = {
  user_id: 21,
  username: 'hr_staff_1',
  roles: ['HR_STAFF'],
  domains: [{ domain: 'hr', name: 'Nhân sự' }],
  default_domain: 'hr',
  departments: [
    { department_id: 5, department_code: 'HR', department_name: 'Phòng Tổ chức Nhân sự' },
  ],
  can_upload: true,
  can_resolve_issues: true,
  can_manage_silver: false,
  needs_department_assignment: false,
  accepted_extensions: ['.csv', '.xlsx', '.xlsm'],
  max_file_bytes: 52428800,
  max_records: 1000000,
  note: 'Chỉ người được giao mới được báo đã sửa',
}

const multiDomainContext = {
  ...singleDomainContext,
  roles: ['HR_STAFF', 'ACADEMIC_STAFF'],
  domains: [
    { domain: 'academic', name: 'Đào tạo' },
    { domain: 'hr', name: 'Nhân sự' },
  ],
  default_domain: null,
}

function renderUpload() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <StaffUploadDialog />
      </QueryClientProvider>
    ),
  }
}

describe('StaffUploadDialog', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('ẩn nút nổi trên Dashboard đã có nút nạp dữ liệu', () => {
    vi.mocked(usePathname).mockReturnValueOnce('/staff')
    const { client } = renderUpload()
    try {
      expect(screen.queryByRole('button', { name: 'Nạp dữ liệu' })).not.toBeInTheDocument()
    } finally {
      client.clear()
    }
  })

  it.each([
    // Một sheet nhận ra được: chỉ còn một dòng ngắn thay cho khung chi tiết.
    { kind: 'single', title: /Hệ thống nhận ra/, entries: [['Một', 'academic_major']] },
    {
      kind: 'same',
      title: 'Nhiều sheet cùng công việc',
      entries: [
        ['Một', 'academic_major'],
        ['Hai', 'academic_major'],
      ],
    },
    {
      kind: 'mixed',
      title: 'Nhiều sheet khác công việc',
      entries: [
        ['Một', 'academic_major'],
        ['Khoa', 'academic_faculty'],
      ],
    },
  ])('nhận diện Excel khi vừa chọn tệp ($kind)', async ({ kind, title, entries }) => {
    const file = new File(['original workbook'], 'danh_muc.xlsx')
    const discoveryCalls: FormData[] = []
    const planCalls: FormData[] = []
    const steps = [
      {
        step_id: 1,
        import_type: 'academic_faculty',
        dataset_id: 10,
        sheets: ['Khoa'],
        mapping_revision: 1,
        write_mode: 'INSERT',
        depends_on: [],
        issue_count: 0,
        issues: [],
        reference_counts: { existing: 0, planned: 0, missing: 0, ambiguous: 0 },
      },
      {
        step_id: 2,
        import_type: 'academic_major',
        dataset_id: 11,
        sheets: ['Một'],
        mapping_revision: 3,
        write_mode: 'UPSERT',
        depends_on: [1],
        issue_count: 0,
        issues: [],
        reference_counts: { existing: 0, planned: 1, missing: 0, ambiguous: 0 },
      },
    ]
    const batch = {
      batch_id: 'd2bcb838-2b63-4dd1-99e5-cbd8aa376d86',
      source_filename: file.name,
      status: 'RUNNING',
      steps: [
        { ...steps[0], status: 'PROCESSING', job_id: 41 },
        { ...steps[1], status: 'WAITING', job_id: 42 },
      ],
    }
    const confirms: FormData[] = []
    http.defaults.adapter = (config) => {
      let data: unknown
      switch (`${config.method} ${config.url}`) {
        case 'get /staff/context':
          data = {
            ...singleDomainContext,
            roles: ['ACADEMIC_STAFF'],
            default_domain: 'academic',
            domains: [{ domain: 'academic', name: 'Đào tạo' }],
          }
          break
        case 'get /datasets':
          data = [
            {
              dataset_id: 11,
              dataset_name: 'Ngành đào tạo',
              domain: 'academic',
              upload_import_types: ['academic_major'],
            },
            {
              dataset_id: 10,
              dataset_name: 'Danh mục Khoa',
              domain: 'academic',
              upload_import_types: ['academic_faculty'],
            },
            {
              dataset_id: 12,
              dataset_name: 'Danh mục Khoa bổ sung',
              domain: 'academic',
              upload_import_types: ['academic_faculty'],
            },
          ]
          break
        case 'get /ingestion/import-types':
          data = [
            { import_type: 'academic_major', label: 'Ngành đào tạo' },
            { import_type: 'academic_faculty', label: 'Danh mục Khoa' },
          ].map((workflow) => ({
            ...workflow,
            domain: 'academic',
            version: '1',
            enabled: true,
            fields: [],
          }))
          break
        case 'post /ingestion/imports/workbook-plan': {
          const form = config.data as FormData
          if (form.has('batch_id')) {
            confirms.push(form)
            data = batch
            break
          }
          if (form.has('selections')) {
            planCalls.push(form)
            data =
              planCalls.length > 1
                ? { steps, plan_digest: 'f'.repeat(64), can_confirm: true }
                : {
                    can_confirm: false,
                    steps: [
                      steps[0],
                      {
                        ...steps[1],
                        blocked_by: [1],
                        issue_count: 2,
                        missing_reference_rows: 2,
                        reference_counts: { existing: 0, planned: 1, missing: 2, ambiguous: 0 },
                        reference_problems: [
                          {
                            catalog: 'lecturer',
                            code: 'IMPORT_REFERENCE_SAMPLE_MISSING',
                            unique_values: 1,
                            occurrences: 2,
                            affected_rows: 2,
                            values: [
                              {
                                value: 'GV001',
                                occurrences: 2,
                                affected_rows: 2,
                                locations: [
                                  { locator: 'sheet:Một:row:2', sheet: 'Một', row_number: 2 },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  }
            break
          }
          discoveryCalls.push(form)
          data = {
            kind,
            legacy_relational: false,
            sheets: [
              ...entries.map(([name, workflow]) => ({
                name,
                status: 'recognized',
                candidates: [workflow],
                unsupported_workflows: [],
              })),
              {
                name: 'Phụ lục',
                status: 'skipped',
                reason: 'documentation',
                candidates: [],
                unsupported_workflows: [],
              },
            ],
            groups: kind === 'same' ? [['Một', 'Hai']] : [],
          }
          break
        }
        case 'get /ingestion/imports/workbook-batches/d2bcb838-2b63-4dd1-99e5-cbd8aa376d86':
          data = batch
          break
        default:
          throw new Error(`Unexpected ${config.method} ${config.url}`)
      }
      return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
    }
    const { client } = renderUpload()
    try {
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Nạp dữ liệu' }))
      await user.upload(screen.getByLabelText(/Tệp dữ liệu/), file)
      await waitFor(() => expect(screen.getByText(title)).toBeVisible())
      expect(discoveryCalls[0]?.get('file')).toBe(file)
      expect(
        screen.queryByRole('button', { name: 'Nạp workbook nhiều sheet' })
      ).not.toBeInTheDocument()
      if (kind === 'same') {
        await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Một' })).toBeChecked())
        expect(screen.queryByRole('checkbox', { name: 'Phụ lục' })).not.toBeInTheDocument()
        const selectAll = screen.getByRole('checkbox', { name: 'Chọn tất cả' })
        await user.click(selectAll)
        expect(screen.getByRole('checkbox', { name: 'Một' })).not.toBeChecked()
        await user.click(selectAll)
        expect(screen.getByRole('checkbox', { name: 'Một' })).toBeChecked()
        expect(screen.getByRole('checkbox', { name: 'Hai' })).toBeChecked()
      }
      if (kind === 'mixed') {
        const check = await screen.findByRole('button', { name: 'Kiểm tra kế hoạch' })
        expect(check).toBeDisabled()
        const facultySheet = screen.getByRole('combobox', { name: /Sheet: Khoa/ })
        await user.selectOptions(facultySheet, JSON.stringify(['academic_faculty', 10]))
        await user.click(check)
        expect(
          await screen.findByText('1 mã còn thiếu · 2 lượt tham chiếu thiếu · 2 dòng bị ảnh hưởng')
        ).toBeVisible()
        expect(screen.getByText('Chờ bước trước')).toBeVisible()
        expect(screen.getByText('Thiếu tham chiếu')).toBeVisible()
        const catalog = screen.getByText('Giảng viên', { exact: false, selector: 'summary' })
        const reference = screen.getByText(/GV001 · 2 lượt/, { selector: 'summary' })
        expect(catalog.closest('details')).not.toHaveAttribute('open')
        expect(reference.closest('details')).not.toHaveAttribute('open')
        const submitted = planCalls[0]?.get('selections')
        expect(JSON.parse(typeof submitted === 'string' ? submitted : '[]')).toHaveLength(2)
        await user.click(check)
        expect(await screen.findByText('Chờ bước 1 đồng bộ')).toBeVisible()
        expect(screen.getByText(/Tạo từ workbook 1/)).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Xác nhận và nạp theo kế hoạch' }))
        expect(await screen.findByText(/Chờ bước tiền nhiệm đồng bộ/)).toBeVisible()
        expect(confirms[0]?.get('plan_digest')).toBe('f'.repeat(64))
        expect(
          screen
            .getAllByRole('link', { name: 'Xem chi tiết' })
            .some((link) => link.getAttribute('href') === '/staff/ingestion?jobId=42')
        ).toBe(true)
      }
    } finally {
      client.clear()
    }
  })

  it('đề xuất bộ tiếp nhận từ CSV và dọn công việc khi thay đổi bộ hồ sơ Nhân sự', async () => {
    const file = new File(['Mã NV,Là giảng viên\nNV01,Có'], 'giang_vien.csv')
    http.defaults.adapter = (config) => {
      const workflows = [
        { import_type: 'hr_employee', label: 'Hồ sơ nhân viên kèm giảng viên' },
        { import_type: 'hr_assignment', label: 'Phân công công tác' },
        { import_type: 'hr_qualification', label: 'Bằng cấp nhân viên' },
      ].map((workflow) => ({ ...workflow, domain: 'hr', enabled: true, version: '1', fields: [] }))
      const responses: Record<string, unknown> = {
        '/staff/context': singleDomainContext,
        '/datasets': [
          {
            dataset_id: 7,
            dataset_name: 'Hồ sơ giảng viên',
            domain: 'hr',
            upload_import_types: ['hr_employee'],
          },
          {
            dataset_id: 8,
            dataset_name: 'Tổng hợp Nhân sự',
            domain: 'hr',
            upload_import_types: ['hr_employee', 'hr_assignment'],
          },
          { dataset_id: 9, dataset_name: 'Danh mục cũ', domain: 'hr' },
        ],
        '/ingestion/import-types': workflows,
        '/ingestion/imports/workbook-plan': {
          kind: 'single',
          sheets: [
            {
              name: 'CSV',
              status: 'recognized',
              candidates: ['hr_employee'],
              unsupported_workflows: [],
            },
          ],
          groups: [],
          legacy_relational: false,
        },
      }
      return Promise.resolve({
        data: responses[config.url ?? ''],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }
    const { client } = renderUpload()
    try {
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Nạp dữ liệu' }))
      await user.upload(await screen.findByLabelText(/Tệp dữ liệu/), file)
      const suggestion = await screen.findByRole('option', { name: 'Hồ sơ giảng viên · Đề xuất' })
      const dataset = screen.getByRole('combobox', { name: /Bộ dữ liệu tiếp nhận/ })
      await user.selectOptions(dataset, suggestion)
      expect(screen.queryByLabelText(/Công việc cần thực hiện/)).not.toBeInTheDocument()
      await user.selectOptions(dataset, '8')
      const workflow = screen.getByLabelText(/Công việc cần thực hiện/)
      expect(screen.queryByRole('option', { name: 'Bằng cấp nhân viên' })).not.toBeInTheDocument()
      await user.selectOptions(workflow, 'hr_assignment')
      await user.selectOptions(dataset, '7')
      expect(screen.queryByLabelText(/Công việc cần thực hiện/)).not.toBeInTheDocument()
      await user.selectOptions(dataset, '8')
      expect(screen.getByLabelText(/Công việc cần thực hiện/)).toHaveValue('')
    } finally {
      client.clear()
    }
  })

  it('ẩn nút nạp dữ liệu trên trang Hỏi AI của Staff', () => {
    vi.mocked(usePathname).mockReturnValueOnce('/staff/ask')
    const { client } = renderUpload()
    expect(screen.queryByRole('button', { name: 'Nạp dữ liệu' })).not.toBeInTheDocument()
    client.clear()
  })

  it.each([
    { domain: 'hr', role: 'HR_STAFF', type: 'hr_employee', label: 'Hồ sơ nhân viên' },
    {
      domain: 'academic',
      role: 'ACADEMIC_STAFF',
      type: 'academic_curriculum',
      label: 'Khung chương trình',
    },
    {
      domain: 'admissions',
      role: 'ADMISSIONS_STAFF',
      type: 'admissions_results',
      label: 'Cập nhật kết quả xét tuyển',
    },
  ])(
    'kiểm tra tệp và gửi đúng nghiệp vụ cho $domain',
    async ({ domain, role, type, label }) => {
      let capturedForm: FormData | null = null
      let jobCalls = 0
      const file = new File(['id,name\n1,Nguyen An'], 'employees.csv', { type: 'text/csv' })

      http.defaults.adapter = (config) => {
        const key = `${config.method} ${config.url}`
        if (key === 'get /staff/context') {
          return Promise.resolve({
            data: {
              ...singleDomainContext,
              default_domain: domain,
              roles: [role],
              domains: [{ domain, name: label }],
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          })
        }
        if (key === 'get /datasets') {
          expect(config.params.domain).toBe(domain)
          return Promise.resolve({
            data: [
              {
                dataset_id: 7,
                dataset_code: 'hr_employees',
                dataset_name: 'Bộ dữ liệu kiểm thử',
                domain,
                data_layer_id: 1,
                status: 'ACTIVE',
                created_at: '2026-11-10T09:00:00Z',
              },
            ],
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          })
        }
        if (key === 'get /ingestion/import-types') {
          const workflow = {
            version: '1',
            enabled: true,
            fields: [],
            domain,
            label,
            import_type: type,
          }
          return Promise.resolve({
            data: [
              workflow,
              { ...workflow, domain: 'other', label: 'Nghiệp vụ phòng khác', import_type: 'other' },
            ],
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          })
        }
        if (key === 'post /ingestion/imports/file-layout') {
          expect(config.data.get('file')).toBe(file)
          expect(config.data.get('domain')).toBe(domain)
          return Promise.resolve({
            data: { columns: ['id', 'name'], sheet_names: [], sheet_name: null },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          })
        }
        if (key === 'post /ingestion/imports/analyze') {
          expect(JSON.parse(config.data as string)).toMatchObject({
            domain,
            columns: ['id', 'name'],
            options: { import_type: type },
          })
          return Promise.resolve({
            data: { status: 'MAPPED', field_mapping: {} },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          })
        }
        if (key === 'post /ingestion/uploads') {
          capturedForm = config.data as FormData
          return Promise.resolve({
            data: {
              ingestion_job_id: 88,
              data_source_id: 3,
              dataset_id: 7,
              status: 'QUEUED',
              stage: 'QUEUED',
              job_type: 'UPLOAD_V1',
              import_type: type,
              source_table: 'employees.csv',
              created_at: '2026-11-10T10:00:00Z',
              started_at: null,
              finished_at: null,
              requested_by: '21',
              rows_read: null,
              rows_written: null,
              rows_rejected: null,
              error_message: null,
              output: null,
            },
            status: 202,
            statusText: 'Accepted',
            headers: {},
            config,
          })
        }
        if (key === 'get /ingestion/jobs/88') {
          jobCalls += 1
          return Promise.resolve({
            data: {
              ingestion_job_id: 88,
              data_source_id: 3,
              dataset_id: 7,
              status: jobCalls === 1 ? 'RUNNING' : 'SUCCESS',
              stage: jobCalls === 1 ? 'WRITING' : 'COMMITTING',
              job_type: 'UPLOAD_V1',
              import_type: type,
              source_table: 'employees.csv',
              created_at: '2026-11-10T10:00:00Z',
              started_at: '2026-11-10T10:00:01Z',
              finished_at: jobCalls === 1 ? null : '2026-11-10T10:00:03Z',
              requested_by: '21',
              rows_read: 1,
              rows_written: 1,
              rows_rejected: 0,
              error_message: null,
              output: null,
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          })
        }
        if (key === 'get /ingestion/jobs/88/business-import') {
          return Promise.resolve({
            data: {
              silver_status: 'SUCCESS',
              gold_status: 'SUCCEEDED',
              database_status: 'SYNCED',
              database_committed: true,
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          })
        }
        return Promise.resolve({ data: [], status: 200, statusText: 'OK', headers: {}, config })
      }

      const { client } = renderUpload()
      try {
        const user = userEvent.setup()
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Nạp dữ liệu' }))
        expect(screen.getByRole('dialog', { name: 'Nạp dữ liệu' })).toBeVisible()

        // Chọn bộ dữ liệu tiếp nhận từ dropdown
        const option = await screen.findByRole('option', { name: 'Bộ dữ liệu kiểm thử' })
        const datasetSelect = screen.getByRole('combobox', { name: /Bộ dữ liệu tiếp nhận/ })
        expect(datasetSelect).toHaveValue('')
        await user.selectOptions(datasetSelect, option)
        expect(screen.queryByLabelText(/Công việc cần thực hiện/)).not.toBeInTheDocument()
        expect(
          screen.queryByRole('option', { name: 'Nghiệp vụ phòng khác' })
        ).not.toBeInTheDocument()

        // Chọn file CSV
        const fileInput = screen.getByLabelText(/Tệp dữ liệu/)
        const openPicker = vi.spyOn(fileInput, 'click')
        await user.click(screen.getByText(/^Tệp dữ liệu/))
        expect(openPicker).not.toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Chọn tệp' }))
        expect(openPicker).toHaveBeenCalledOnce()
        await user.upload(fileInput, file)
        expect(screen.getByText(file.name)).toBeVisible()
        openPicker.mockClear()
        await user.click(screen.getByText(file.name))
        expect(openPicker).not.toHaveBeenCalled()

        // Tùy chỉnh CSV parser options (không hiển thị trường Excel)
        await user.click(screen.getByText('Nâng cao'))
        await user.click(screen.getByLabelText(/Tùy chỉnh cấu hình đọc tệp/))
        expect(screen.getByLabelText(/Dấu phân cách/)).toBeInTheDocument()
        expect(screen.queryByLabelText(/Tên sheet/)).not.toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }))
        expect(capturedForm).toBeNull()
        await user.click(await screen.findByRole('button', { name: 'Tải lên' }))

        // Kiểm tra FormData
        await waitFor(() => expect(capturedForm).not.toBeNull())
        expect(capturedForm!.get('file')).toBe(file)
        expect(capturedForm!.get('dataset_id')).toBe('7')
        expect(capturedForm!.get('dataset_name')).toBeNull()
        expect(capturedForm!.get('description')).toBeNull()
        expect(capturedForm!.get('domain')).toBeNull()
        expect(capturedForm!.get('parser_options')).toBe(
          JSON.stringify({ encoding: 'utf-8', delimiter: ',', quote_char: '"', skip_rows: 0 })
        )
        expect(JSON.parse(capturedForm!.get('import_options') as string)).toMatchObject({
          import_type: type,
          version: '1',
        })

        // Kiểm tra UI theo dõi job 202 -> QUEUED -> RUNNING -> SUCCESS
        expect(await screen.findByText('Theo dõi lần nạp')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Xem trong lịch sử nạp dữ liệu' })).toHaveAttribute(
          'href',
          '/staff/ingestion?jobId=88'
        )

        // Chờ lần refetch thủ công hoặc query chuyển sang SUCCESS
        await waitFor(
          () => {
            expect(screen.getByText('Đã lưu vào hệ thống')).toBeInTheDocument()
          },
          { timeout: 6000 }
        )
        expect(screen.queryByText(/Đã lưu Silver/)).not.toBeInTheDocument()
        expect(screen.queryByText(/Đã hoàn tất làm sạch/)).not.toBeInTheDocument()
      } finally {
        client.clear()
      }
    },
    10000
  )

  it('không cho phép STAFF tự tạo bộ dữ liệu mới và yêu cầu chọn bộ dữ liệu trước khi tải lên', async () => {
    const file = new File(['dummy'], 'nhan_su.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })

    http.defaults.adapter = (config) => {
      const key = `${config.method} ${config.url}`
      if (key === 'get /staff/context') {
        return Promise.resolve({
          data: singleDomainContext,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }
      if (key === 'get /ingestion/import-types') {
        return Promise.resolve({ data: [], status: 200, statusText: 'OK', headers: {}, config })
      }
      if (key === 'post /ingestion/imports/workbook-plan') {
        return Promise.resolve({
          data: { kind: 'single', groups: [], sheets: [], legacy_relational: false },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }
      if (key === 'get /datasets') {
        return Promise.resolve({ data: [], status: 200, statusText: 'OK', headers: {}, config })
      }
      return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config })
    }

    const { client } = renderUpload()
    try {
      const user = userEvent.setup()
      const trigger = screen.getByRole('button', { name: 'Nạp dữ liệu' })
      await user.click(trigger)

      // Xác nhận không còn tab hay ô nhập tạo bộ dữ liệu mới
      expect(screen.queryByRole('tab', { name: /Tạo bộ dữ liệu mới/ })).not.toBeInTheDocument()
      expect(screen.queryByLabelText(/Tên bộ dữ liệu mới/)).not.toBeInTheDocument()

      // Tải tệp lên nhưng chưa chọn dataset -> Báo lỗi
      await user.upload(await screen.findByLabelText(/Tệp dữ liệu/), file)
      await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }))

      expect(
        await screen.findByText(/Vui lòng chọn bộ dữ liệu tiếp nhận trước khi tải lên/)
      ).toBeInTheDocument()
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(trigger).toHaveFocus()
    } finally {
      client.clear()
    }
  })

  it('kiểm tra đúng sheet và giữ file tại form khi chọn sai nghiệp vụ hoặc cần ánh xạ lại', async () => {
    const file = new File(['workbook'], 'ket-qua.xlsx')
    const registration = { import_type: 'admissions_registration', label: 'Danh sách đăng ký' }
    const results = { import_type: 'admissions_results', label: 'Cập nhật kết quả xét tuyển' }
    const columns = ['Mã thí sinh', 'Điểm tổng']
    const field = { name: 'admission_score', aliases: ['Điểm xét tuyển'], kind: 'decimal' }
    const job = {
      ingestion_job_id: 27,
      dataset_id: 5,
      status: 'SUCCESS',
      import_type: results.import_type,
    }
    const uploads: FormData[] = []
    const confirmedProfiles: unknown[] = []
    const proposedAliases: unknown[] = []
    let referenceAvailable = false
    let valueAvailable = false
    http.defaults.adapter = (config) => {
      const reply = (data: unknown, status = 200) => ({
        data,
        status,
        statusText: '',
        headers: {},
        config,
      })
      const fail = (details: unknown) =>
        Promise.reject(
          new AxiosError(
            'Invalid layout',
            undefined,
            config,
            undefined,
            reply({ error: { details } }, 422)
          )
        )
      switch (`${config.method} ${config.url}`) {
        case 'get /staff/context':
          return Promise.resolve(
            reply({
              ...singleDomainContext,
              roles: ['ADMISSIONS_STAFF'],
              default_domain: 'admissions',
              domains: [{ domain: 'admissions', name: 'Tuyển sinh' }],
            })
          )
        case 'get /datasets':
          return Promise.resolve(
            reply([{ dataset_id: 5, dataset_name: 'Tuyển sinh', domain: 'admissions' }])
          )
        case 'get /ingestion/import-types':
          return Promise.resolve(
            reply(
              [registration, results].map((item) => ({
                ...item,
                version: '1',
                enabled: true,
                domain: 'admissions',
                fields: [field],
              }))
            )
          )
        case 'post /ingestion/imports/file-layout': {
          const form = config.data as FormData
          const options = JSON.parse(form.get('import_options') as string) as {
            import_type: string
          }
          const sheet = form.has('parser_options') ? 'Kết quả' : null
          if (sheet) expect(form.get('parser_options')).toBe('{"sheet_name":"Kết quả"}')
          return Promise.resolve(
            reply({
              sheet_names: ['Hướng dẫn', 'Kết quả'],
              sheet_name: sheet,
              columns: sheet ? columns : [],
              value_issues:
                sheet && options.import_type === results.import_type && !valueAvailable
                  ? [
                      {
                        code: 'IMPORT_VALUE_INVALID',
                        field: 'admission_score',
                        column: 'Điểm tổng',
                        value: 'Sai định dạng',
                        sheet: 'Kết quả',
                        row_number: 129,
                      },
                      {
                        code: 'IMPORT_VALUE_REQUIRED',
                        field: 'department_type',
                        field_label: 'Loại đơn vị',
                        sheet: 'Kết quả',
                        row_number: 130,
                      },
                    ]
                  : [],
              reference_issues:
                sheet && options.import_type === results.import_type && !referenceAvailable
                  ? [
                      {
                        code: 'IMPORT_REFERENCE_SAMPLE_MISSING',
                        field: 'applicant_code',
                        column: 'Mã thí sinh',
                        value: 'TS09',
                        catalog: 'applicant',
                        sheet: 'Kết quả',
                        row_number: 128,
                      },
                    ]
                  : [],
            })
          )
        }
        case 'post /ingestion/imports/analyze': {
          const { options } = JSON.parse(config.data as string) as {
            options: { import_type: string; field_mapping: Record<string, string> }
          }
          if (options.import_type === registration.import_type) {
            return fail({ field_mapping: {}, issues: [], suggested_workflow: results.label })
          }
          if (options.field_mapping.admission_score !== 'Điểm tổng') {
            return fail({
              field_mapping: { applicant_code: 'Mã thí sinh' },
              issues: [{ code: 'IMPORT_COLUMN_REQUIRED', field: 'admission_score' }],
              suggestions: { 'Điểm tổng': [{ field: 'admission_score', score: 0.8 }] },
              bronze_only: ['Điểm tổng'],
            })
          }
          return Promise.resolve(
            reply({
              status: 'MAPPED',
              field_mapping: options.field_mapping,
              mapping_revision: 0,
            })
          )
        }
        case 'post /ingestion/mapping/5/EXCEL/admissions_results/profiles':
          confirmedProfiles.push(JSON.parse(config.data as string))
          return Promise.resolve(reply({ revision: 1 }))
        case 'post /ingestion/mapping/5/EXCEL/admissions_results/value-requests':
          proposedAliases.push(JSON.parse(config.data as string))
          return Promise.resolve(reply({ request_id: 3, kind: 'HEADER', status: 'PENDING' }, 201))
        case 'post /ingestion/uploads':
          uploads.push(config.data as FormData)
          return Promise.resolve(reply(job, 202))
        case 'get /ingestion/jobs/27':
          return Promise.resolve(reply(job))
        case 'get /ingestion/jobs/27/business-import':
          return Promise.resolve(
            reply({
              bronze_status: 'SUCCESS',
              silver_status: 'SUCCESS',
              gold_status: 'SUCCEEDED',
              database_status: 'BLOCKED',
              database_committed: false,
              error_report: {
                code: 'IMPORT_REQUIRED_FIELD',
                issues: [
                  {
                    code: 'IMPORT_REQUIRED_FIELD',
                    locator: 'sheet:Kết quả:row:128',
                    field: 'department_type',
                    field_label: 'Loại đơn vị',
                  },
                ],
              },
            })
          )
        default:
          throw new Error(`Unexpected request ${config.method} ${config.url}`)
      }
    }

    const { client } = renderUpload()
    const user = userEvent.setup()
    try {
      await user.click(screen.getByRole('button', { name: 'Nạp dữ liệu' }))
      await user.selectOptions(
        screen.getByLabelText(/Bộ dữ liệu tiếp nhận/),
        await screen.findByRole('option', { name: 'Tuyển sinh' })
      )
      const workflow = screen.getByLabelText(/Công việc cần thực hiện/)
      await user.selectOptions(
        workflow,
        await screen.findByRole('option', { name: registration.label })
      )
      await user.upload(screen.getByLabelText(/Tệp dữ liệu/), file)
      await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }))
      await user.click(await screen.findByRole('checkbox', { name: 'Kết quả' }))
      await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }))
      expect(await screen.findByText(/Tệp phù hợp với công việc/)).toBeVisible()
      expect(uploads).toHaveLength(0)

      await user.selectOptions(workflow, results.import_type)
      await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }))
      const source = await screen.findByLabelText('Cột nguồn cho Điểm xét tuyển')
      expect(source).toHaveValue('')
      expect(screen.getByRole('option', { name: 'Điểm tổng (gợi ý)' })).toBeVisible()
      await user.selectOptions(source, 'Điểm tổng')
      await user.click(screen.getByRole('button', { name: 'Kiểm tra lại tham chiếu' }))
      expect(await screen.findByText('TS09')).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Tải lên' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Chỉ lưu Bronze' })).toBeEnabled()
      referenceAvailable = true
      await user.click(screen.getByRole('button', { name: 'Kiểm tra lại tham chiếu' }))
      const valueIssue = await screen.findByText(/Sai định dạng/)
      expect(valueIssue.closest('li')).toHaveTextContent('Sheet Kết quả · Dòng 129')
      const required = screen.getByText('Loại đơn vị', { exact: true })
      expect(required.closest('li')).toHaveTextContent('Thiếu giá trị bắt buộc')
      expect(screen.queryByText('department_type')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Tải lên' })).not.toBeInTheDocument()
      valueAvailable = true
      await user.click(await screen.findByRole('button', { name: 'Kiểm tra lại giá trị' }))
      await user.click(await screen.findByRole('button', { name: 'Đề xuất bí danh “Điểm tổng”' }))
      await waitFor(() =>
        expect(proposedAliases).toEqual([
          {
            kind: 'HEADER',
            field: 'admission_score',
            source_value: 'Điểm tổng',
            target_value: 'admission_score',
          },
        ])
      )
      await user.click(
        await screen.findByRole('button', { name: 'Lưu ánh xạ cho các lần nạp sau' })
      )
      await waitFor(() => expect(confirmedProfiles).toHaveLength(1))
      expect(confirmedProfiles[0]).toMatchObject({
        revision: 0,
        columns,
        options: { field_mapping: { admission_score: 'Điểm tổng' } },
      })
      await user.click(await screen.findByRole('button', { name: 'Tải lên' }))
      expect(await screen.findByText('Chưa lưu được dữ liệu')).toBeVisible()
      // Không còn khung "Đã lưu tệp vào Bronze" riêng: kết luận và các bước nằm chung một khung.
      expect(screen.queryByText('Đã lưu tệp vào Bronze')).not.toBeInTheDocument()
      const steps = screen.getByRole('list', { name: 'Các bước xử lý' })
      expect(steps).toHaveTextContent('Kiểm tra dữ liệu')
      expect(steps).toHaveTextContent('Xong')
      expect(screen.getByText('Cần xử lý lỗi')).toBeVisible()
      expect(screen.queryByText('Thành công', { exact: true })).not.toBeInTheDocument()
      expect(screen.getByText(/Thiếu thông tin “Loại đơn vị”/)).toBeVisible()
      const issue = screen.getByText('Loại đơn vị · Thiếu giá trị bắt buộc')
      await user.click(issue)
      expect(screen.getByText('Sheet Kết quả · Dòng 128')).toBeVisible()
      expect(screen.queryByText('department_type')).not.toBeInTheDocument()
      expect(screen.queryByText('Đã lưu vào hệ thống')).not.toBeInTheDocument()
      expect(uploads).toHaveLength(1)
      expect(uploads[0]?.get('import_options')).toContain('"admission_score":"Điểm tổng"')
      expect(uploads[0]?.get('import_options')).toContain('"mapping_revision":1')
      expect(uploads[0]?.get('import_options')).not.toContain('reference_confirmations')
      expect(uploads[0]?.get('parser_options')).toBe('{"sheet_name":"Kết quả"}')
    } finally {
      client.clear()
    }
  })

  it('áp dụng quy trình do Backend cấu hình cho bộ dữ liệu Đào tạo', async () => {
    http.defaults.adapter = (config) => {
      const mockData: Record<string, unknown> = {
        '/staff/context': multiDomainContext,
        '/datasets': [
          {
            dataset_id: 1,
            dataset_code: 'PDT_SINH_VIEN',
            upload_import_types: ['academic_student'],
            dataset_name: 'Sinh viên',
            domain: 'academic',
          },
          {
            dataset_id: 2,
            dataset_code: 'PDT_NGANH_DAO_TAO',
            upload_import_types: [],
            dataset_name: 'Ngành đào tạo',
            domain: 'academic',
          },
        ],
        '/ingestion/import-types': [
          { import_type: 'academic_student', label: 'Hồ sơ sinh viên' },
          { import_type: 'academic_class', label: 'Danh sách lớp học phần' },
        ].map((workflow) => ({
          ...workflow,
          domain: 'academic',
          enabled: true,
          version: '1',
          fields: [],
        })),
      }
      return Promise.resolve({
        data: mockData[config.url ?? ''],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }

    const { client } = renderUpload()
    try {
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Nạp dữ liệu' }))
      await screen.findByRole('option', { name: 'Sinh viên · Đào tạo' })
      const dataset = screen.getByRole('combobox', { name: /Bộ dữ liệu tiếp nhận/ })

      await user.selectOptions(dataset, '1')
      expect(
        screen.queryByRole('combobox', { name: /Công việc cần thực hiện/ })
      ).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Chọn tệp' })).toBeEnabled()

      await user.selectOptions(dataset, '2')
      expect(await screen.findByRole('status')).toHaveTextContent(
        'Ngành đào tạo hiện chưa hỗ trợ nạp tệp trực tiếp.'
      )
      expect(
        screen.queryByRole('combobox', { name: /Công việc cần thực hiện/ })
      ).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Chọn tệp' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Kiểm tra tệp' })).toBeDisabled()

      await user.selectOptions(dataset, '1')
      expect(
        screen.queryByRole('combobox', { name: /Công việc cần thực hiện/ })
      ).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Chọn tệp' })).toBeEnabled()
      // Chưa chọn tệp thì chưa kiểm tra được.
      expect(screen.getByRole('button', { name: 'Kiểm tra tệp' })).toBeDisabled()
    } finally {
      client.clear()
    }
  })

  it('hiển thị lĩnh vực và đưa bộ dữ liệu từ các trang API tiếp theo vào dropdown', async () => {
    const offsets: number[] = []
    http.defaults.adapter = (config) => {
      const key = `${config.method} ${config.url}`
      if (key === 'get /staff/context') {
        return Promise.resolve({
          data: multiDomainContext,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        })
      }
      if (key === 'get /datasets') {
        const { limit, offset } = config.params as { limit: number; offset: number }
        offsets.push(offset)
        const data =
          offset === 0
            ? Array.from({ length: limit }, (_, index) => ({
                dataset_id: index + 1,
                dataset_name: `Hồ sơ nhân viên ${index + 1}`,
                domain: 'hr',
              }))
            : [{ dataset_id: limit + 1, dataset_name: 'Hồ sơ sinh viên', domain: 'academic' }]
        return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
      }
      return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config })
    }

    const { client } = renderUpload()
    try {
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Nạp dữ liệu' }))
      expect(
        await screen.findByRole('option', { name: 'Hồ sơ sinh viên · Đào tạo' })
      ).toBeInTheDocument()
      expect(
        screen.getByRole('option', { name: 'Hồ sơ nhân viên 1 · Nhân sự' })
      ).toBeInTheDocument()
      expect(offsets).toEqual([0, 100])
    } finally {
      client.clear()
    }
  })
})
