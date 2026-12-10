import type { GovernanceDocument, GovernanceReport } from '@/api/admindata/reports'

const NOW = '2026-12-10T07:30:00Z'

export const MOCK_INGESTION_STATS = {
  total: 148,
  queued: 3,
  running: 2,
  success: 136,
  failed: 5,
  retry_wait: 2,
}

export const MOCK_INGESTION_METRICS = {
  average_wait_seconds: 12.4,
  average_processing_seconds: 46.8,
  failure_rate_percent: 3.38,
  oldest_queued_seconds: 185,
}

export const MOCK_INGESTION_JOBS = [
  {
    ingestion_job_id: 1048,
    data_source_id: 12,
    dataset_id: 201,
    status: 'SUCCESS',
    stage: 'GOLD_SYNCED',
    job_type: 'FILE_UPLOAD',
    source_table: 'bang_diem_hk1_2026_2027.xlsx',
    created_at: '2026-12-10T07:10:00Z',
    started_at: '2026-12-10T07:10:08Z',
    finished_at: '2026-12-10T07:10:52Z',
    requested_by: 'dt.staff@dtu.edu.vn',
    attempt_count: 1,
    error_message: null,
  },
  {
    ingestion_job_id: 1047,
    data_source_id: 15,
    dataset_id: 204,
    status: 'FAILED',
    stage: 'SILVER_CLEANING',
    job_type: 'FILE_UPLOAD',
    source_table: 'ho_so_xet_tuyen_dot2_2026.csv',
    created_at: '2026-12-10T06:42:00Z',
    started_at: '2026-12-10T06:42:11Z',
    finished_at: '2026-12-10T06:43:05Z',
    requested_by: 'ts.staff@dtu.edu.vn',
    attempt_count: 2,
    error_message: 'Phát hiện 18 bản ghi sai định dạng mã phương thức xét tuyển (PTXT).',
  },
  {
    ingestion_job_id: 1046,
    data_source_id: 11,
    dataset_id: 202,
    status: 'RUNNING',
    stage: 'BRONZE_INGEST',
    job_type: 'SCHEDULED_SYNC',
    source_table: 'danh_sach_lop_hoc_phan_hk1.xlsx',
    created_at: '2026-12-10T07:24:00Z',
    started_at: '2026-12-10T07:24:05Z',
    finished_at: null,
    requested_by: 'system_scheduler',
    attempt_count: 1,
    error_message: null,
  },
  {
    ingestion_job_id: 1045,
    data_source_id: 18,
    dataset_id: 207,
    status: 'SUCCESS',
    stage: 'GOLD_SYNCED',
    job_type: 'FILE_UPLOAD',
    source_table: 'danh_sach_nhan_su_q4_2026.xlsx',
    created_at: '2026-12-09T15:20:00Z',
    started_at: '2026-12-09T15:20:06Z',
    finished_at: '2026-12-09T15:20:49Z',
    requested_by: 'ns.staff@dtu.edu.vn',
    attempt_count: 1,
    error_message: null,
  },
  {
    ingestion_job_id: 1044,
    data_source_id: 12,
    dataset_id: 201,
    status: 'QUEUED',
    stage: 'WAITING_WORKER',
    job_type: 'FILE_UPLOAD',
    source_table: 'sinh_vien_k32_bo_sung.xlsx',
    created_at: '2026-12-10T07:27:00Z',
    started_at: null,
    finished_at: null,
    requested_by: 'dt.staff@dtu.edu.vn',
    attempt_count: 0,
    error_message: null,
  },
]

export const MOCK_INGESTION_WORKERS = [
  {
    worker_id: 'worker-ingest-01',
    status: 'HEALTHY',
    current_job_id: 1046,
    last_heartbeat_at: NOW,
  },
  {
    worker_id: 'worker-ingest-02',
    status: 'HEALTHY',
    current_job_id: null,
    last_heartbeat_at: NOW,
  },
  {
    worker_id: 'worker-ingest-03',
    status: 'HEALTHY',
    current_job_id: null,
    last_heartbeat_at: NOW,
  },
  {
    worker_id: 'worker-silver-01',
    status: 'OFFLINE',
    current_job_id: null,
    last_heartbeat_at: '2026-12-10T05:12:00Z',
  },
]

export const MOCK_QUALITY_ISSUE_STATS = {
  total: 42,
  assigned: 11,
  pending_verification: 7,
  verified: 24,
}

export const MOCK_DATASET_STATS = {
  active: 14,
}

export const MOCK_DATA_SOURCES = {
  items: [
    {
      data_source_id: 11,
      name: 'Cổng Đào tạo DTU',
      source_type: 'POSTGRES',
      is_active: true,
    },
  ],
  total: 9,
  page: 1,
  page_size: 10,
}

export const MOCK_QUARANTINE_SUMMARY = {
  total_records: 84,
  by_dataset: [
    { dataset_id: 204, dataset_name: 'Hồ sơ tuyển sinh 2026', count: 38 },
    { dataset_id: 201, dataset_name: 'Điểm học phần HK1', count: 29 },
    { dataset_id: 207, dataset_name: 'Hồ sơ nhân sự giảng viên', count: 17 },
  ],
  by_owner_department: [
    { department_code: 'PTS', count: 38 },
    { department_code: 'PDT', count: 29 },
    { department_code: 'PNS', count: 17 },
  ],
  by_error_code: [
    { error_code: 'INVALID_FORMAT', count: 31 },
    { error_code: 'MISSING_REQUIRED', count: 24 },
    { error_code: 'DUPLICATE_KEY', count: 18 },
    { error_code: 'OUT_OF_RANGE', count: 11 },
  ],
}

export const MOCK_APPROVAL_OVERVIEW = {
  pending: 4,
  total: 18,
  items: [
    {
      profile_id: 31,
      dataset_id: 204,
      dataset_name: 'Hồ sơ tuyển sinh 2026',
      status: 'PENDING_APPROVAL',
      updated_at: NOW,
    },
  ],
}

export const MOCK_GOVERNANCE_REPORTS_LIST: GovernanceReport[] = [
  { code: 'overview', title: 'Xu hướng tiếp nhận dữ liệu', chart: true },
  { code: 'department-quality', title: 'Khối lượng kiểm tra theo phòng ban', chart: true },
  { code: 'errors', title: 'Phân bố nhóm lỗi thường gặp', chart: true },
  { code: 'synchronization-status', title: 'Kết quả cập nhật dữ liệu nghiệp vụ', chart: true },
]

export const MOCK_GOVERNANCE_REPORTS: Record<string, GovernanceDocument> = {
  overview: {
    report: { code: 'overview', title: 'Xu hướng tiếp nhận dữ liệu', chart: true },
    created_at: NOW,
    columns: ['Kỳ báo cáo', 'Số lượt tiếp nhận', 'Thành công', 'Thất bại'],
    rows: [
      ['2026-07', 18, 17, 1],
      ['2026-08', 24, 22, 2],
      ['2026-09', 31, 30, 1],
      ['2026-10', 27, 26, 1],
      ['2026-11', 22, 22, 0],
      ['2026-12', 26, 25, 1],
    ],
    chart_rows: [
      ['2026-07', 18],
      ['2026-08', 24],
      ['2026-09', 31],
      ['2026-10', 27],
      ['2026-11', 22],
      ['2026-12', 26],
    ],
    summary: [
      ['Tổng lượt tiếp nhận', 148],
      ['Thành công', 136],
      ['Thất bại', 5],
      ['Đang xử lý', 7],
    ],
    status: 'READY',
    note: null,
    total: 6,
    offset: 0,
  },
  'department-quality': {
    report: { code: 'department-quality', title: 'Khối lượng kiểm tra theo phòng ban', chart: true },
    created_at: NOW,
    columns: ['Phòng ban', 'Bản ghi đã kiểm tra', 'Hợp lệ', 'Cần xử lý'],
    rows: [
      ['Phòng Đào tạo', 48620, 48310, 310],
      ['Phòng Tuyển sinh', 32450, 31980, 470],
      ['Phòng Tổ chức - Nhân sự', 14280, 14195, 85],
      ['Phòng Khảo thí & ĐBCL', 9640, 9580, 60],
    ],
    chart_rows: [
      ['Phòng Đào tạo', 48620],
      ['Phòng Tuyển sinh', 32450],
      ['Phòng Tổ chức - Nhân sự', 14280],
      ['Phòng Khảo thí & ĐBCL', 9640],
    ],
    summary: [
      ['Phạm vi', 'Toàn trường'],
      ['Tổng bản ghi kiểm tra', 104990],
      ['Tỷ lệ hợp lệ', '99,12%'],
      ['Bản ghi cần hiệu chỉnh', 925],
      ['Phòng ban tham gia', 4],
    ],
    status: 'READY',
    note: null,
    total: 4,
    offset: 0,
  },
  errors: {
    report: { code: 'errors', title: 'Phân bố nhóm lỗi thường gặp', chart: true },
    created_at: NOW,
    columns: ['Nhóm lỗi', 'Số bản ghi phát hiện'],
    rows: [
      ['Sai định dạng mã ngành / PTXT', 312],
      ['Thiếu trường bắt buộc (CCCD / Email)', 248],
      ['Trùng lặp khóa nghiệp vụ', 184],
      ['Giá trị ngoài ngưỡng hợp lệ (Điểm / Hệ số)', 116],
      ['Không khớp danh mục tham chiếu', 65],
    ],
    chart_rows: [
      ['Sai định dạng mã ngành / PTXT', 312],
      ['Thiếu trường bắt buộc (CCCD / Email)', 248],
      ['Trùng lặp khóa nghiệp vụ', 184],
      ['Giá trị ngoài ngưỡng hợp lệ (Điểm / Hệ số)', 116],
      ['Không khớp danh mục tham chiếu', 65],
    ],
    summary: [
      ['Tổng lỗi ghi nhận', 925],
      ['Nhóm lỗi chính', 'Sai định dạng mã ngành / PTXT'],
    ],
    status: 'READY',
    note: null,
    total: 5,
    offset: 0,
  },
  'synchronization-status': {
    report: {
      code: 'synchronization-status',
      title: 'Kết quả cập nhật dữ liệu nghiệp vụ',
      chart: true,
    },
    created_at: NOW,
    columns: ['Trạng thái đồng bộ', 'Số bộ dữ liệu'],
    rows: [
      ['Đã đồng bộ Gold', 11],
      ['Đang xử lý Silver', 2],
      ['Chờ phê duyệt quy tắc', 3],
      ['Cần kiểm tra lại', 1],
    ],
    chart_rows: [
      ['Đã đồng bộ Gold', 11],
      ['Đang xử lý Silver', 2],
      ['Chờ phê duyệt quy tắc', 3],
      ['Cần kiểm tra lại', 1],
    ],
    summary: [
      ['Tổng bộ dữ liệu', 17],
      ['Đã đồng bộ Gold', 11],
    ],
    status: 'READY',
    note: null,
    total: 4,
    offset: 0,
  },
}
