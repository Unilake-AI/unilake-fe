import { describe, expect, it } from 'vitest'

import type { DatasetQualitySummaryItem } from '@/api/manager/analytics'

import { datasetProblems, neverImported } from './manager-supervision-view'

function dataset(over: Partial<DatasetQualitySummaryItem>): DatasetQualitySummaryItem {
  return {
    dataset_id: 1,
    dataset_code: 'ADM_RESULT',
    dataset_name: 'Kết quả xét tuyển',
    domain: 'admissions',
    evaluated_records: null,
    valid_records: null,
    invalid_records: null,
    quarantined_records: null,
    open_issues: 0,
    verified_issues: 0,
    last_evaluation_time: null,
    publication_status: 'DRAFT',
    gold_sync_status: 'NONE',
    gold_updated: false,
    stale_after_days: 30,
    days_since_evaluation: null,
    is_stale: true,
    ...over,
  }
}

describe('bộ dữ liệu chưa từng nhập', () => {
  it('chỉ báo "Chưa từng nhập dữ liệu", không báo chưa kiểm tra hay chưa công bố', () => {
    const row = dataset({})
    expect(neverImported(row)).toBe(true)
    expect(datasetProblems(row)).toEqual(['Chưa từng nhập dữ liệu'])
    expect(datasetProblems(dataset({ open_issues: 2 }))).toEqual([
      'Chưa từng nhập dữ liệu',
      '2 phiếu lỗi đang mở',
    ])
  })

  it('bộ đã nhập vẫn liệt kê đủ các vấn đề', () => {
    const row = dataset({
      evaluated_records: 20,
      valid_records: 18,
      invalid_records: 2,
      last_evaluation_time: '2026-12-01T00:00:00Z',
      days_since_evaluation: 40,
    })
    expect(neverImported(row)).toBe(false)
    expect(datasetProblems(row)).toEqual([
      '2 dòng lỗi',
      'Chưa công bố cho báo cáo và AI',
      '40 ngày chưa cập nhật (mốc 30 ngày)',
    ])
  })
})
