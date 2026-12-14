import type {
  ViewerContext,
  ViewerDatasetDetail,
  ViewerDatasetMetadata,
  ViewerDomainOverview,
  ViewerIssueItem,
  ViewerMetricItem,
  ViewerOverview,
  ViewerPage,
  ViewerQualityOverview,
} from '@/api/viewer/client'

import type { MockAccount } from './auth'

const NOW = '2026-12-10T07:30:00Z'

export function buildViewerContext(account: MockAccount): ViewerContext {
  return {
    user_id: account.id,
    username: account.username,
    full_name: account.full_name,
    roles: [account.role],
    domains: [
      { domain: 'academic', name: 'Đào tạo' },
      { domain: 'admissions', name: 'Tuyển sinh' },
      { domain: 'hr', name: 'Nhân sự' },
    ],
  }
}

export const MOCK_VIEWER_DOMAINS: Record<string, ViewerDomainOverview> = {
  academic: {
    domain: 'academic',
    status: 'READY',
    name: 'Đào tạo',
    datasets: 5,
    sources: {
      total: 6,
      current: 6,
      not_current: 0,
      datasets_without_scope: 0,
      gold_job_failed: 0,
      sync_failed: 0,
    },
    published_entities: ['student', 'class', 'enrollment', 'course'],
    published_metrics: ['record_count', 'pass_rate', 'grade_completion_rate'],
    last_published_at: NOW,
    highlight_metric: {
      dataset_id: 202,
      scope: '2026-2027',
      entity: 'student',
      value: 25280,
      unit: 'records',
    },
    message: null,
  },
  admissions: {
    domain: 'admissions',
    status: 'READY',
    name: 'Tuyển sinh',
    datasets: 4,
    sources: {
      total: 5,
      current: 4,
      not_current: 1,
      datasets_without_scope: 0,
      gold_job_failed: 0,
      sync_failed: 0,
    },
    published_entities: ['applicant', 'admission', 'major', 'admission_method'],
    published_metrics: ['record_count', 'acceptance_rate', 'confirmation_rate'],
    last_published_at: NOW,
    highlight_metric: {
      dataset_id: 204,
      scope: '2026',
      entity: 'admission',
      value: 14680,
      unit: 'records',
    },
    message: null,
  },
  hr: {
    domain: 'hr',
    status: 'READY',
    name: 'Nhân sự',
    datasets: 3,
    sources: {
      total: 4,
      current: 4,
      not_current: 0,
      datasets_without_scope: 0,
      gold_job_failed: 0,
      sync_failed: 0,
    },
    published_entities: ['employee', 'lecturer', 'department', 'assignment'],
    published_metrics: ['record_count'],
    last_published_at: NOW,
    highlight_metric: {
      dataset_id: 207,
      scope: '2026',
      entity: 'employee',
      value: 1284,
      unit: 'records',
    },
    message: null,
  },
}

export const MOCK_VIEWER_OVERVIEW: ViewerOverview = {
  summary: {
    datasets: 12,
    sources: 15,
    ready_domains: 3,
  },
  domains: [
    MOCK_VIEWER_DOMAINS.academic!,
    MOCK_VIEWER_DOMAINS.admissions!,
    MOCK_VIEWER_DOMAINS.hr!,
  ],
}

export const MOCK_VIEWER_QUALITY_OVERVIEW: ViewerQualityOverview = {
  quality: {
    total: 42,
    assigned: 11,
    pending_verification: 7,
    verified: 24,
  },
  publication: {
    total: 15,
    current: 14,
    not_current: 1,
    datasets_without_scope: 0,
    gold_job_failed: 0,
    sync_failed: 0,
  },
  freshness: {
    academic: NOW,
    admissions: NOW,
    hr: '2026-12-09T15:20:00Z',
  },
}

export const MOCK_VIEWER_QUALITY_ISSUES: ViewerPage<ViewerIssueItem> = {
  items: [
    {
      issue_id: 'iss-2026-001',
      dataset_id: 204,
      department_id: 102,
      domain: 'admissions',
      status: 'ASSIGNED',
      created_at: '2026-12-10T06:45:00Z',
      updated_at: '2026-12-10T07:00:00Z',
    },
    {
      issue_id: 'iss-2026-002',
      dataset_id: 201,
      department_id: 101,
      domain: 'academic',
      status: 'PENDING_VERIFICATION',
      created_at: '2026-12-09T14:20:00Z',
      updated_at: '2026-12-10T06:10:00Z',
    },
    {
      issue_id: 'iss-2026-003',
      dataset_id: 207,
      department_id: 103,
      domain: 'hr',
      status: 'VERIFIED',
      created_at: '2026-12-08T10:00:00Z',
      updated_at: '2026-12-09T11:30:00Z',
    },
  ],
  total: 3,
  limit: 20,
  offset: 0,
}

export function buildViewerDomainAnalytics(domain: string): ViewerPage<ViewerMetricItem> {
  const byDomain: Record<string, ViewerMetricItem[]> = {
    academic: [
      {
        dataset_id: 202,
        dataset_name: 'Sinh viên chính quy 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        entity: 'student',
        metric: 'record_count',
        dimensions: { faculty: 'Trường Khoa học Máy tính' },
        value: 5840,
        unit: 'sinh viên',
        finished_at: NOW,
      },
      {
        dataset_id: 202,
        dataset_name: 'Sinh viên chính quy 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        entity: 'student',
        metric: 'record_count',
        dimensions: { faculty: 'Trường Kinh tế' },
        value: 5120,
        unit: 'sinh viên',
        finished_at: NOW,
      },
      {
        dataset_id: 202,
        dataset_name: 'Sinh viên chính quy 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        entity: 'student',
        metric: 'record_count',
        dimensions: { faculty: 'Trường Ngoại ngữ - XHNV' },
        value: 4280,
        unit: 'sinh viên',
        finished_at: NOW,
      },
      {
        dataset_id: 202,
        dataset_name: 'Sinh viên chính quy 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        entity: 'student',
        metric: 'record_count',
        dimensions: { faculty: 'Trường Du lịch' },
        value: 3690,
        unit: 'sinh viên',
        finished_at: NOW,
      },
      {
        dataset_id: 202,
        dataset_name: 'Sinh viên chính quy 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        entity: 'student',
        metric: 'record_count',
        dimensions: { faculty: 'Trường Y Dược' },
        value: 3410,
        unit: 'sinh viên',
        finished_at: NOW,
      },
    ],
    admissions: [
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        entity: 'admission',
        metric: 'record_count',
        dimensions: { major: 'Công nghệ thông tin' },
        value: 2840,
        unit: 'hồ sơ',
        finished_at: NOW,
      },
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        entity: 'admission',
        metric: 'record_count',
        dimensions: { major: 'Quản trị kinh doanh' },
        value: 2310,
        unit: 'hồ sơ',
        finished_at: NOW,
      },
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        entity: 'admission',
        metric: 'record_count',
        dimensions: { major: 'Ngôn ngữ Anh' },
        value: 1960,
        unit: 'hồ sơ',
        finished_at: NOW,
      },
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        entity: 'admission',
        metric: 'record_count',
        dimensions: { major: 'Quản trị dịch vụ du lịch' },
        value: 1720,
        unit: 'hồ sơ',
        finished_at: NOW,
      },
    ],
    hr: [
      {
        dataset_id: 207,
        dataset_name: 'Hồ sơ nhân sự 2026',
        domain: 'hr',
        scope: '2026',
        entity: 'employee',
        metric: 'record_count',
        dimensions: { department: 'Khối Phòng ban chức năng' },
        value: 244,
        unit: 'nhân sự',
        finished_at: NOW,
      },
      {
        dataset_id: 207,
        dataset_name: 'Hồ sơ nhân sự 2026',
        domain: 'hr',
        scope: '2026',
        entity: 'employee',
        metric: 'record_count',
        dimensions: { department: 'Trường Khoa học Máy tính' },
        value: 214,
        unit: 'nhân sự',
        finished_at: NOW,
      },
      {
        dataset_id: 207,
        dataset_name: 'Hồ sơ nhân sự 2026',
        domain: 'hr',
        scope: '2026',
        entity: 'employee',
        metric: 'record_count',
        dimensions: { department: 'Trường Kinh tế' },
        value: 196,
        unit: 'nhân sự',
        finished_at: NOW,
      },
      {
        dataset_id: 207,
        dataset_name: 'Hồ sơ nhân sự 2026',
        domain: 'hr',
        scope: '2026',
        entity: 'employee',
        metric: 'record_count',
        dimensions: { department: 'Trường Y Dược' },
        value: 178,
        unit: 'nhân sự',
        finished_at: NOW,
      },
    ],
  }

  const items = byDomain[domain] ?? byDomain.academic!
  return {
    items,
    total: items.length,
    limit: 50,
    offset: 0,
  }
}

export const MOCK_VIEWER_DATASETS: ViewerDatasetMetadata[] = [
  {
    dataset_id: 202,
    dataset_code: 'gold_academic_students',
    dataset_name: 'Sinh viên chính quy 2026-2027',
    domain: 'academic',
    layer: 'GOLD',
    description: 'Tổng hợp số lượng sinh viên theo khoa, ngành và khóa đào tạo.',
    updated_at: NOW,
    last_published_at: NOW,
  },
  {
    dataset_id: 204,
    dataset_code: 'gold_admissions_apps',
    dataset_name: 'Hồ sơ tuyển sinh 2026',
    domain: 'admissions',
    layer: 'GOLD',
    description: 'Tổng hợp hồ sơ xét tuyển, trúng tuyển và xác nhận nhập học.',
    updated_at: NOW,
    last_published_at: NOW,
  },
  {
    dataset_id: 207,
    dataset_code: 'gold_hr_employees',
    dataset_name: 'Hồ sơ nhân sự 2026',
    domain: 'hr',
    layer: 'GOLD',
    description: 'Tổng hợp cơ cấu nhân sự, giảng viên và trình độ chuyên môn.',
    updated_at: NOW,
    last_published_at: NOW,
  },
]

export function buildViewerDatasetDetail(datasetId: number): ViewerDatasetDetail {
  const base =
    MOCK_VIEWER_DATASETS.find((d) => d.dataset_id === datasetId) ?? MOCK_VIEWER_DATASETS[0]!
  return {
    ...base,
    tables: [
      {
        name: `${base.dataset_code}_summary`,
        columns: [
          { name: 'scope', data_type: 'VARCHAR', nullable: false, description: 'Kỳ báo cáo' },
          { name: 'dimension_key', data_type: 'VARCHAR', nullable: false, description: 'Chiều phân tích' },
          { name: 'value', data_type: 'DOUBLE', nullable: false, description: 'Giá trị chỉ số' },
        ],
      },
    ],
  }
}
