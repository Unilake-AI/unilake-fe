import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { API_ProposeValueMapping } from '@/api/staff/upload'

import { StaffValueIssues } from './staff-value-issues'

vi.mock('@/api/staff/upload', () => ({ API_ProposeValueMapping: vi.fn() }))

it('mở hai vị trí lỗi trong cùng nhóm và gửi một lựa chọn từ ImportContract', async () => {
  const client = new QueryClient()
  const path = '/ingestion/mapping/4/EXCEL/hr_position_catalog'
  const group = {
    field: 'position_level',
    label: 'Cấp chức vụ',
    code: 'IMPORT_VALUE_INVALID',
    kind: 'string',
    value: 'Chuyên viên',
    normalized_value: 'chuyen vien',
    required: false,
    choices: [{ value: 'Staff', label: 'Nhân viên' }],
    can_propose: true,
    affected_rows: 2,
    locations: [
      { locator: 'sheet:Chức vụ:row:2', sheet: 'Chức vụ', row_number: 2 },
      { locator: 'sheet:Chức vụ:row:3', sheet: 'Chức vụ', row_number: 3 },
    ],
  }
  vi.mocked(API_ProposeValueMapping).mockResolvedValue({
    request_id: 7,
    field: group.field,
    source_value: group.value,
    target_value: 'Staff',
    requested_by: '21',
    status: 'PENDING',
    created_at: '2026-12-04',
  })
  render(
    <QueryClientProvider client={client}>
      <StaffValueIssues path={path} groups={[group]} />
    </QueryClientProvider>
  )
  const user = userEvent.setup()
  await user.click(screen.getByText(/Cấp chức vụ · “Chuyên viên” · 2 dòng/))
  expect(screen.getByText('Chức vụ · Dòng 2')).toBeVisible()
  expect(screen.getByText('Chức vụ · Dòng 3')).toBeVisible()
  const button = screen.getByRole('button', { name: 'Gửi đề xuất đến Data Admin' })
  expect(button).toBeDisabled()
  await user.selectOptions(screen.getByRole('combobox'), 'Staff')
  await user.click(button)
  expect(await screen.findByRole('status')).toHaveTextContent('Đã gửi đề xuất #7')
  expect(API_ProposeValueMapping).toHaveBeenCalledExactlyOnceWith(path, {
    field: group.field,
    source_value: group.value,
    target_value: 'Staff',
  })
  client.clear()
})
