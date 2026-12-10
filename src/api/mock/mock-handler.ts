import type { NextRequest } from 'next/server'

import type { DomainName } from '@/api/manager/analytics'

import {
  MOCK_ACCOUNTS,
  buildMockLoginResponse,
  findMockAccount,
  getAccountFromToken,
} from './auth'
import {
  MOCK_APPROVAL_OVERVIEW,
  MOCK_DATA_SOURCES,
  MOCK_DATASET_STATS,
  MOCK_GOVERNANCE_REPORTS,
  MOCK_GOVERNANCE_REPORTS_LIST,
  MOCK_INGESTION_JOBS,
  MOCK_INGESTION_METRICS,
  MOCK_INGESTION_STATS,
  MOCK_INGESTION_WORKERS,
  MOCK_QUALITY_ISSUE_STATS,
  MOCK_QUARANTINE_SUMMARY,
} from './data-admin'
import {
  MOCK_TEACHING_COURSES,
  MOCK_TEACHING_LECTURERS,
  MOCK_TEACHING_SECTIONS,
  buildManagerAnalytics,
  buildManagerContext,
  buildManagerDashboard,
  buildManagerOverview,
  buildManagerQualityDatasets,
} from './manager'
import {
  MOCK_ACADEMIC_ENROLLMENTS_PAGE,
  MOCK_ACADEMIC_GRADES_PAGE,
  MOCK_ADMISSIONS_FILES,
  buildStaffContext,
  buildStaffDashboard,
} from './staff'
import {
  MOCK_VIEWER_DATASETS,
  MOCK_VIEWER_DOMAINS,
  MOCK_VIEWER_OVERVIEW,
  MOCK_VIEWER_QUALITY_ISSUES,
  MOCK_VIEWER_QUALITY_OVERVIEW,
  buildViewerContext,
  buildViewerDatasetDetail,
  buildViewerDomainAnalytics,
} from './viewer'

const NOW = '2026-12-10T07:30:00Z'

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function parseDomain(value: string | null | undefined, fallback: DomainName = 'academic'): DomainName {
  if (value === 'academic' || value === 'admissions' || value === 'hr') return value
  return fallback
}

const MOCK_QUALITY_ISSUES = [
  {
    issue_id: 'iss-2026-001',
    dataset_id: 204,
    dataset_name: 'Hồ sơ tuyển sinh 2026',
    department_id: 102,
    department_name: 'Phòng Tuyển sinh',
    domain: 'admissions',
    title: 'Sai định dạng mã phương thức xét tuyển (18 hồ sơ)',
    message: 'Phát hiện 18 bản ghi có mã PTXT không khớp danh mục chuẩn.',
    severity: 'HIGH',
    status: 'ASSIGNED',
    assignee_name: 'Võ Thị Mai Lan',
    created_at: '2026-12-10T06:45:00Z',
    updated_at: '2026-12-10T07:00:00Z',
  },
  {
    issue_id: 'iss-2026-002',
    dataset_id: 201,
    dataset_name: 'Bảng điểm học phần HK1 2026-2027',
    department_id: 101,
    department_name: 'Phòng Đào tạo',
    domain: 'academic',
    title: 'Thiếu điểm tổng kết cho 12 sinh viên lớp CS311',
    message: '12 bản ghi có điểm thành phần nhưng chưa có điểm tổng kết.',
    severity: 'MEDIUM',
    status: 'PENDING_VERIFICATION',
    assignee_name: 'Đỗ Thanh Tùng',
    created_at: '2026-12-09T14:20:00Z',
    updated_at: '2026-12-10T06:10:00Z',
  },
  {
    issue_id: 'iss-2026-003',
    dataset_id: 207,
    dataset_name: 'Hồ sơ nhân sự & giảng viên 2026',
    department_id: 103,
    department_name: 'Phòng Tổ chức - Nhân sự',
    domain: 'hr',
    title: 'Trùng mã giảng viên trong danh sách phân công',
    message: 'Đã hiệu chỉnh 4 bản ghi trùng khóa nghiệp vụ.',
    severity: 'LOW',
    status: 'VERIFIED',
    assignee_name: 'Huỳnh Gia Bảo',
    created_at: '2026-12-08T10:00:00Z',
    updated_at: '2026-12-09T11:30:00Z',
  },
]

const MOCK_NOTIFICATIONS = {
  items: [
    {
      event_id: 501,
      issue_id: 'iss-2026-001',
      title: 'Cảnh báo lỗi nạp hồ sơ tuyển sinh đợt 2',
      message: 'Phát hiện 18 bản ghi sai định dạng mã phương thức xét tuyển.',
      is_read: false,
      created_at: '2026-12-10T06:45:00Z',
      event_type: 'ISSUE_ASSIGNED',
    },
    {
      event_id: 502,
      issue_id: 'iss-2026-002',
      title: 'Yêu cầu xác minh hiệu chỉnh bảng điểm HK1',
      message: 'Nhân viên Đào tạo đã gửi lại dữ liệu chờ xác minh.',
      is_read: false,
      created_at: '2026-12-10T06:10:00Z',
      event_type: 'ISSUE_PENDING_VERIFICATION',
    },
  ],
  total: 2,
  unread_count: 2,
  limit: 20,
  offset: 0,
}

export async function handleMockRequest(
  request: NextRequest,
  apiPath: string,
  token?: string
): Promise<Response> {
  const method = request.method.toUpperCase()
  const params = request.nextUrl.searchParams
  const account = getAccountFromToken(token)

  // --- AUTH ---
  if (apiPath === '/auth/login' && method === 'POST') {
    const contentType = request.headers.get('content-type') ?? ''
    let username = 'data_admin'
    if (contentType.includes('application/json')) {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
      if (typeof body.username === 'string' && body.username.trim()) {
        username = body.username.trim()
      }
    } else {
      const form = await request.formData().catch(() => null)
      const val = form?.get('username')
      if (typeof val === 'string' && val.trim()) username = val.trim()
    }
    const matched = findMockAccount(username)
    return json(buildMockLoginResponse(matched))
  }

  if (apiPath === '/auth/refresh' && method === 'POST') {
    return json(buildMockLoginResponse(account))
  }

  if (apiPath === '/auth/logout' && method === 'POST') {
    return json({ ok: true })
  }

  if (apiPath === '/auth/sessions' && method === 'GET') {
    return json([
      {
        session_id: 'mock-session-1',
        created_at: NOW,
        last_seen_at: NOW,
        ip_address: '127.0.0.1',
        user_agent: 'Mock Preview Browser',
        is_current: true,
      },
    ])
  }

  // --- NOTIFICATIONS ---
  if (apiPath === '/notifications' && method === 'GET') {
    return json(MOCK_NOTIFICATIONS)
  }
  if (apiPath.startsWith('/notifications') && method === 'POST') {
    return json({ ok: true })
  }

  // --- DATA ADMIN / INGESTION / GOVERNANCE ---
  if (apiPath === '/ingestion/jobs/stats') return json(MOCK_INGESTION_STATS)
  if (apiPath === '/ingestion/jobs/metrics') return json(MOCK_INGESTION_METRICS)
  if (apiPath === '/ingestion/jobs') {
    const limit = Number(params.get('limit') ?? 20)
    return json(MOCK_INGESTION_JOBS.slice(0, limit))
  }
  if (/^\/ingestion\/jobs\/\d+\/retry$/.test(apiPath) && method === 'POST') {
    return json({ ...MOCK_INGESTION_JOBS[1], status: 'QUEUED' })
  }
  if (/^\/ingestion\/jobs\/\d+$/.test(apiPath)) {
    const id = Number(apiPath.split('/').pop())
    return json(MOCK_INGESTION_JOBS.find((j) => j.ingestion_job_id === id) ?? MOCK_INGESTION_JOBS[0])
  }
  if (/^\/ingestion\/jobs\/\d+\/attempts$/.test(apiPath)) {
    return json([])
  }
  if (apiPath === '/ingestion/workers') return json(MOCK_INGESTION_WORKERS)

  if (apiPath === '/data-quality-issues/stats') return json(MOCK_QUALITY_ISSUE_STATS)
  if (apiPath === '/data-quality-issues') return json(MOCK_QUALITY_ISSUES)

  if (apiPath === '/datasets/stats') return json(MOCK_DATASET_STATS)
  if (apiPath === '/datasets') {
    return json(MOCK_VIEWER_DATASETS)
  }
  if (apiPath === '/datasources') return json(MOCK_DATA_SOURCES)

  if (apiPath === '/quarantine-records/summary') return json(MOCK_QUARANTINE_SUMMARY)
  if (apiPath === '/quarantine-records') return json([])

  if (apiPath === '/pipeline/profiles/approval-overview') return json(MOCK_APPROVAL_OVERVIEW)
  if (apiPath === '/pipeline/profiles/review-queue') {
    return json({ items: [], total: 0 })
  }

  if (apiPath === '/governance/reports') return json(MOCK_GOVERNANCE_REPORTS_LIST)
  if (apiPath.startsWith('/governance/reports/')) {
    const code = decodeURIComponent(apiPath.replace('/governance/reports/', ''))
    return json(MOCK_GOVERNANCE_REPORTS[code] ?? MOCK_GOVERNANCE_REPORTS.overview)
  }

  // --- MANAGER ---
  if (apiPath === '/manager/context') return json(buildManagerContext(account))
  if (apiPath === '/manager/dashboard') {
    const domain = parseDomain(params.get('domain'), account.domain ?? 'academic')
    return json(buildManagerDashboard(domain, params))
  }
  if (apiPath === '/manager/quality/datasets') {
    const domain = parseDomain(params.get('domain'), account.domain ?? 'academic')
    return json(buildManagerQualityDatasets(domain))
  }
  if (apiPath === '/manager/issues/stats') return json(MOCK_QUALITY_ISSUE_STATS)
  if (apiPath === '/manager/issues') return json(MOCK_QUALITY_ISSUES)
  if (apiPath === '/manager/overview') {
    const domain = parseDomain(params.get('domain'), account.domain ?? 'academic')
    return json(buildManagerOverview(domain))
  }
  if (apiPath === '/manager/analytics') {
    const domain = parseDomain(params.get('domain'), account.domain ?? 'academic')
    return json(buildManagerAnalytics(domain))
  }
  if (apiPath === '/manager/analysis-options') {
    return json([
      { entity: 'student', metrics: [{ metric: 'record_count', name: 'Số sinh viên' }] },
      { entity: 'admission', metrics: [{ metric: 'record_count', name: 'Số hồ sơ' }] },
      { entity: 'employee', metrics: [{ metric: 'record_count', name: 'Số nhân sự' }] },
    ])
  }
  if (apiPath === '/manager/catalog') {
    return json({ items: MOCK_VIEWER_DATASETS, total: MOCK_VIEWER_DATASETS.length, limit: 20, offset: 0 })
  }
  if (apiPath === '/manager/ingestion') {
    return json({ items: [], total: 0, limit: 20, offset: 0 })
  }
  if (apiPath === '/manager/ai-capabilities') {
    return json({ configured: true, max_rows: 1000, data_layer: 'GOLD', note: 'Mock AI mode' })
  }
  if (apiPath === '/manager/academic/teaching/courses') return json(MOCK_TEACHING_COURSES)
  if (apiPath === '/manager/academic/teaching/lecturers') return json(MOCK_TEACHING_LECTURERS)
  if (apiPath === '/manager/academic/teaching/sections') return json(MOCK_TEACHING_SECTIONS)

  // --- STAFF ---
  if (apiPath === '/staff/context') return json(buildStaffContext(account))
  if (apiPath === '/staff/dashboard') {
    const domain = params.get('domain') || account.domain || 'academic'
    return json(buildStaffDashboard(domain))
  }
  if (apiPath === '/staff/business/academic/grades') return json(MOCK_ACADEMIC_GRADES_PAGE)
  if (apiPath === '/staff/business/academic/enrollments') return json(MOCK_ACADEMIC_ENROLLMENTS_PAGE)
  if (apiPath === '/staff/files/admissions') return json(MOCK_ADMISSIONS_FILES)
  if (apiPath === '/staff/business/admissions/methods') {
    return json({
      items: [
        { method_code: 'HOCBA', method_name: 'Xét tuyển học bạ THPT' },
        { method_code: 'THPT', method_name: 'Điểm thi tốt nghiệp THPT' },
        { method_code: 'DGNL', method_name: 'Đánh giá năng lực ĐHQG' },
        { method_code: 'TUYENTHANG', method_name: 'Xét tuyển thẳng & Ưu tiên' },
      ],
      total: 4,
    })
  }
  if (apiPath.startsWith('/staff/business/') || apiPath.startsWith('/staff/batches/')) {
    return json({ items: [], total: 0, limit: 20, offset: 0 })
  }

  // --- VIEWER ---
  if (apiPath === '/viewer/context') return json(buildViewerContext(account))
  if (apiPath === '/viewer/overview') return json(MOCK_VIEWER_OVERVIEW)
  if (apiPath === '/viewer/quality/overview') return json(MOCK_VIEWER_QUALITY_OVERVIEW)
  if (apiPath === '/viewer/quality/issues') return json(MOCK_VIEWER_QUALITY_ISSUES)
  if (apiPath === '/viewer/datasets') {
    const domain = params.get('domain')
    const filtered = domain
      ? MOCK_VIEWER_DATASETS.filter((d) => d.domain === domain)
      : MOCK_VIEWER_DATASETS
    return json({ items: filtered, total: filtered.length, limit: 20, offset: 0 })
  }
  const viewerDatasetMatch = apiPath.match(/^\/viewer\/datasets\/(\d+)$/)
  if (viewerDatasetMatch) {
    return json(buildViewerDatasetDetail(Number(viewerDatasetMatch[1])))
  }
  const viewerDomainOverviewMatch = apiPath.match(/^\/viewer\/domains\/([^/]+)\/overview$/)
  if (viewerDomainOverviewMatch) {
    const d = decodeURIComponent(viewerDomainOverviewMatch[1]!)
    return json(MOCK_VIEWER_DOMAINS[d] ?? MOCK_VIEWER_DOMAINS.academic)
  }
  const viewerDomainAnalyticsMatch = apiPath.match(/^\/viewer\/domains\/([^/]+)\/analytics$/)
  if (viewerDomainAnalyticsMatch) {
    const d = decodeURIComponent(viewerDomainAnalyticsMatch[1]!)
    return json(buildViewerDomainAnalytics(d))
  }

  // --- ADMIN ---
  if (apiPath === '/admin/users' || apiPath === '/users') {
    return json(
      MOCK_ACCOUNTS.map((a) => ({
        user_id: a.id,
        id: a.id,
        username: a.username,
        email: a.email,
        full_name: a.full_name,
        role: a.role,
        roles: [a.role],
        is_active: true,
        created_at: NOW,
      }))
    )
  }

  // Fallback for any other endpoint in mock preview mode
  return json({ items: [], total: 0, ok: true })
}
