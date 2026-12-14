import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import { getApiErrorMessage } from '@/api/http'

import { resolutionMissingRows } from './staff-quality-issue-detail-view'

function apiError(status: number, error: Record<string, unknown>) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, undefined, {
    status,
    statusText: '',
    headers: {},
    config,
    data: { success: false, error },
  })
}

describe('resolutionMissingRows', () => {
  it('đọc số dòng thiếu, cách so và dòng mẫu khi bản sửa làm rơi dòng đúng', () => {
    const error = apiError(422, {
      code: 'RESOLUTION_ROWS_MISSING',
      message: 'server text',
      details: { missing_rows: 2, compared_by: 'key', samples: ['101', '102', 7] },
    })
    expect(resolutionMissingRows(error)).toEqual({
      missing: 2,
      comparedBy: 'key',
      samples: ['101', '102'],
    })
    expect(getApiErrorMessage(error, 'fallback')).toContain('thiếu các dòng đúng của file gốc')
  })

  it('bỏ qua lỗi khác hoặc chi tiết không hợp lệ', () => {
    expect(
      resolutionMissingRows(apiError(422, { code: 'INVALID_RESOLUTION_JOB', details: {} }))
    ).toBeNull()
    expect(
      resolutionMissingRows(
        apiError(422, { code: 'RESOLUTION_ROWS_MISSING', details: { missing_rows: 0 } })
      )
    ).toBeNull()
    expect(resolutionMissingRows(new Error('x'))).toBeNull()
  })

  it('mặc định là so nguyên dòng khi máy chủ không nói rõ', () => {
    const error = apiError(422, {
      code: 'RESOLUTION_ROWS_MISSING',
      details: { missing_rows: 1, samples: ['102 | TP | Trưởng phòng'] },
    })
    expect(resolutionMissingRows(error)?.comparedBy).toBe('row')
  })
})
