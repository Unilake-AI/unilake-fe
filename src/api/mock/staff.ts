import type { StaffDashboard } from '@/api/staff/dashboard'

import type { MockAccount } from './auth'

const NOW = '2026-12-10T07:30:00Z'

export function buildStaffContext(account: MockAccount) {
  const domain = account.domain ?? 'academic'
  const domainNames: Record<string, string> = {
    academic: 'Đào tạo',
    admissions: 'Tuyển sinh',
    hr: 'Nhân sự',
  }
  const deptMap: Record<
    string,
    { department_id: number; department_code: string; department_name: string }
  > = {
    academic: { department_id: 101, department_code: 'PDT', department_name: 'Phòng Đào tạo' },
    admissions: { department_id: 102, department_code: 'PTS', department_name: 'Phòng Tuyển sinh' },
    hr: {
      department_id: 103,
      department_code: 'PNS',
      department_name: 'Phòng Tổ chức - Nhân sự',
    },
  }

  return {
    user_id: account.id,
    username: account.username,
    roles: [account.role],
    domains: [{ code: domain, name: domainNames[domain] }],
    default_domain: domain,
    departments: [deptMap[domain]],
    can_upload: true,
    can_resolve_issues: true,
    can_manage_silver: true,
    needs_department_assignment: false,
    accepted_extensions: ['.xlsx', '.xls', '.csv'],
  }
}

export function buildStaffDashboard(domain: string): StaffDashboard {
  if (domain === 'admissions') {
    return {
      domain: 'admissions',
      dataset_id: 204,
      sources: [
        { value: 204, label: 'Hồ sơ tuyển sinh đại học chính quy 2026' },
        { value: 205, label: 'Danh mục ngành & chỉ tiêu tuyển sinh 2026' },
      ],
      filters: [
        {
          key: 'year_label',
          label: 'Đợt tuyển sinh',
          options: [
            { value: '2026-D1', label: 'Đợt 1 · 2026' },
            { value: '2026-D2', label: 'Đợt 2 · 2026' },
          ],
        },
        {
          key: 'method_code',
          label: 'Phương thức',
          options: [
            { value: 'HOCBA', label: 'Xét tuyển học bạ' },
            { value: 'THPT', label: 'Điểm thi THPT' },
            { value: 'DGNL', label: 'Đánh giá năng lực' },
          ],
        },
      ],
      metrics: [
        {
          key: 'applicants',
          label: 'Thí sinh đăng ký',
          unit: 'thí sinh',
          definition: 'Số thí sinh duy nhất đã nộp hồ sơ hợp lệ.',
          value: 9842,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'applicants', params: {} },
        },
        {
          key: 'applications',
          label: 'Tổng hồ sơ xét tuyển',
          unit: 'hồ sơ',
          definition: 'Tổng số nguyện vọng / hồ sơ xét tuyển đã tiếp nhận.',
          value: 14680,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'applications', params: {} },
        },
        {
          key: 'admitted',
          label: 'Hồ sơ trúng tuyển',
          unit: 'hồ sơ',
          definition: 'Số hồ sơ đạt điểm chuẩn xét tuyển.',
          value: 8420,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'applications', params: { status: 'ADMITTED' } },
        },
        {
          key: 'confirmed',
          label: 'Xác nhận nhập học',
          unit: 'hồ sơ',
          definition: 'Số hồ sơ trúng tuyển đã hoàn tất xác nhận nhập học.',
          value: 6890,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'applications', params: { status: 'CONFIRMED' } },
        },
      ],
      charts: [
        {
          key: 'applications_by_major',
          label: 'Top ngành có nhiều hồ sơ nhất',
          unit: 'hồ sơ',
          points: [
            {
              label: 'Công nghệ thông tin',
              value: 2840,
              drilldown: { entity: 'applications', params: { major_code: '7480201' } },
            },
            {
              label: 'Quản trị kinh doanh',
              value: 2310,
              drilldown: { entity: 'applications', params: { major_code: '7340101' } },
            },
            {
              label: 'Ngôn ngữ Anh',
              value: 1960,
              drilldown: { entity: 'applications', params: { major_code: '7220201' } },
            },
            {
              label: 'Quản trị dịch vụ du lịch & lữ hành',
              value: 1720,
              drilldown: { entity: 'applications', params: { major_code: '7810103' } },
            },
            {
              label: 'Kỹ thuật phần mềm',
              value: 1640,
              drilldown: { entity: 'applications', params: { major_code: '7480103' } },
            },
            {
              label: 'Y khoa',
              value: 1490,
              drilldown: { entity: 'applications', params: { major_code: '7720101' } },
            },
          ],
        },
        {
          key: 'applications_by_method',
          label: 'Hồ sơ theo phương thức xét tuyển',
          unit: 'hồ sơ',
          points: [
            {
              label: 'Xét tuyển học bạ THPT',
              value: 6420,
              drilldown: { entity: 'applications', params: { method_code: 'HOCBA' } },
            },
            {
              label: 'Điểm thi tốt nghiệp THPT',
              value: 5380,
              drilldown: { entity: 'applications', params: { method_code: 'THPT' } },
            },
            {
              label: 'Đánh giá năng lực ĐHQG',
              value: 2140,
              drilldown: { entity: 'applications', params: { method_code: 'DGNL' } },
            },
            {
              label: 'Xét tuyển thẳng & Ưu tiên',
              value: 740,
              drilldown: { entity: 'applications', params: { method_code: 'TUYENTHANG' } },
            },
          ],
        },
      ],
      checks: [
        {
          label: 'Hồ sơ chưa có kết quả xét tuyển',
          action: 'Kiểm tra danh sách',
          value: 760,
          unit: 'hồ sơ',
          drilldown: { entity: 'applications', params: { status: 'PENDING' } },
        },
        {
          label: 'Hồ sơ thiếu giấy chứng nhận ưu tiên',
          action: 'Rà soát hồ sơ',
          value: 42,
          unit: 'hồ sơ',
          drilldown: { entity: 'applications', params: { missing_docs: 'true' } },
        },
      ],
    }
  }

  if (domain === 'hr') {
    return {
      domain: 'hr',
      dataset_id: 207,
      sources: [{ value: 207, label: 'Hồ sơ nhân sự & giảng viên 2026' }],
      filters: [
        {
          key: 'department_code',
          label: 'Đơn vị',
          options: [
            { value: 'CNTT', label: 'Trường Khoa học Máy tính' },
            { value: 'KT', label: 'Trường Kinh tế' },
            { value: 'YD', label: 'Trường Y Dược' },
          ],
        },
      ],
      metrics: [
        {
          key: 'employees',
          label: 'Tổng nhân sự',
          unit: 'nhân sự',
          definition: 'Số nhân sự hiện có trong danh mục tổ chức.',
          value: 1284,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'employees', params: {} },
        },
        {
          key: 'lecturers',
          label: 'Đội ngũ giảng viên',
          unit: 'giảng viên',
          definition: 'Số giảng viên cơ hữu và thỉnh giảng.',
          value: 864,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'employees', params: { role: 'LECTURER' } },
        },
        {
          key: 'departments',
          label: 'Đơn vị trực thuộc',
          unit: 'đơn vị',
          definition: 'Số khoa, viện, phòng ban đang hoạt động.',
          value: 28,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'departments', params: {} },
        },
        {
          key: 'assignments',
          label: 'Phân công đang hiệu lực',
          unit: 'lượt',
          definition: 'Số quyết định phân công chức vụ và đơn vị.',
          value: 1420,
          state: 'AVAILABLE',
          updated_at: NOW,
          drilldown: { entity: 'assignments', params: {} },
        },
      ],
      charts: [
        {
          key: 'employees_by_department',
          label: 'Nhân sự theo đơn vị công tác',
          unit: 'nhân sự',
          points: [
            {
              label: 'Khối Phòng ban chức năng',
              value: 244,
              drilldown: { entity: 'employees', params: { department_code: 'KHOI_PHONG' } },
            },
            {
              label: 'Trường Khoa học Máy tính',
              value: 214,
              drilldown: { entity: 'employees', params: { department_code: 'CNTT' } },
            },
            {
              label: 'Trường Kinh tế',
              value: 196,
              drilldown: { entity: 'employees', params: { department_code: 'KT' } },
            },
            {
              label: 'Trường Y Dược',
              value: 178,
              drilldown: { entity: 'employees', params: { department_code: 'YD' } },
            },
            {
              label: 'Trường Ngoại ngữ - XHNV',
              value: 162,
              drilldown: { entity: 'employees', params: { department_code: 'NN' } },
            },
          ],
        },
        {
          key: 'lecturers_by_degree',
          label: 'Trình độ chuyên môn giảng viên',
          unit: 'giảng viên',
          points: [
            {
              label: 'Thạc sĩ',
              value: 526,
              drilldown: { entity: 'qualifications', params: { degree: 'THS' } },
            },
            {
              label: 'Tiến sĩ',
              value: 248,
              drilldown: { entity: 'qualifications', params: { degree: 'TS' } },
            },
            {
              label: 'Chuyên khoa II / CKI',
              value: 52,
              drilldown: { entity: 'qualifications', params: { degree: 'CKII' } },
            },
            {
              label: 'Đại học / Trợ giảng',
              value: 38,
              drilldown: { entity: 'qualifications', params: { degree: 'DH' } },
            },
          ],
        },
      ],
      checks: [
        {
          label: 'Hồ sơ chưa cập nhật văn bằng mới nhất',
          action: 'Kiểm tra hồ sơ',
          value: 19,
          unit: 'nhân sự',
          drilldown: { entity: 'qualifications', params: { incomplete: 'true' } },
        },
      ],
    }
  }

  // Academic staff dashboard
  return {
    domain: 'academic',
    dataset_id: 201,
    sources: [
      { value: 201, label: 'Bảng điểm học phần HK1 2026-2027' },
      { value: 202, label: 'Danh sách sinh viên chính quy 2026-2027' },
    ],
    filters: [
      {
        key: 'semester_code',
        label: 'Học kỳ',
        options: [
          { value: 'HK1-2627', label: 'HK1 · 2026-2027' },
          { value: 'HK2-2526', label: 'HK2 · 2025-2026' },
        ],
      },
      {
        key: 'faculty_code',
        label: 'Khoa / Trường',
        options: [
          { value: 'CNTT', label: 'Trường Khoa học Máy tính' },
          { value: 'KT', label: 'Trường Kinh tế' },
          { value: 'NN', label: 'Trường Ngoại ngữ - XHNV' },
        ],
      },
    ],
    metrics: [
      {
        key: 'students',
        label: 'Sinh viên đang học',
        unit: 'sinh viên',
        definition: 'Tổng số sinh viên đang theo học trong kỳ.',
        value: 23840,
        state: 'AVAILABLE',
        updated_at: NOW,
        drilldown: { entity: 'students', params: {} },
      },
      {
        key: 'classes',
        label: 'Lớp học phần đang mở',
        unit: 'lớp',
        definition: 'Số lớp học phần được tổ chức trong học kỳ.',
        value: 1842,
        state: 'AVAILABLE',
        updated_at: NOW,
        drilldown: { entity: 'classes', params: {} },
      },
      {
        key: 'enrollments',
        label: 'Lượt đăng ký học phần',
        unit: 'lượt',
        definition: 'Tổng lượt đăng ký học phần của sinh viên.',
        value: 98450,
        state: 'AVAILABLE',
        updated_at: NOW,
        drilldown: { entity: 'enrollments', params: {} },
      },
      {
        key: 'graded',
        label: 'Lượt đã nhập điểm',
        unit: 'lượt',
        definition: 'Số lượt đăng ký đã có điểm tổng kết.',
        value: 91320,
        state: 'AVAILABLE',
        updated_at: NOW,
        drilldown: { entity: 'grades', params: {} },
      },
    ],
    charts: [
      {
        key: 'students_by_faculty',
        label: 'Sinh viên theo khoa / trường',
        unit: 'sinh viên',
        points: [
          {
            label: 'Trường Khoa học Máy tính',
            value: 5840,
            drilldown: { entity: 'students', params: { faculty_code: 'CNTT' } },
          },
          {
            label: 'Trường Kinh tế',
            value: 5120,
            drilldown: { entity: 'students', params: { faculty_code: 'KT' } },
          },
          {
            label: 'Trường Ngoại ngữ - XHNV',
            value: 4280,
            drilldown: { entity: 'students', params: { faculty_code: 'NN' } },
          },
          {
            label: 'Trường Du lịch',
            value: 3690,
            drilldown: { entity: 'students', params: { faculty_code: 'DL' } },
          },
          {
            label: 'Trường Y Dược',
            value: 3410,
            drilldown: { entity: 'students', params: { faculty_code: 'YD' } },
          },
        ],
      },
    ],
    checks: [
      {
        label: 'Lớp học phần chưa hoàn tất nhập điểm',
        action: 'Mở danh sách lớp',
        value: 64,
        unit: 'lớp',
        drilldown: { entity: 'classes', params: { ungraded: 'true' } },
      },
      {
        label: 'Lớp học phần chưa phân công giảng viên',
        action: 'Kiểm tra phân công',
        value: 12,
        unit: 'lớp',
        drilldown: { entity: 'classes', params: { unassigned: 'true' } },
      },
    ],
  }
}

// 100 realistic sample scores for AcademicPerformanceAnalytics bucket distribution
const SAMPLE_SCORES = [
  3.1, 3.5, 3.8, 2.9, 3.6, 3.9, 4.2, 4.5, 4.8, 5.0, 5.2, 5.3, 4.7, 4.9, 5.1, 5.4, 5.6, 5.8, 6.0,
  6.1, 6.2, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 5.7, 5.9, 6.3, 6.5, 6.7, 6.8, 6.9, 7.0, 7.1, 7.2, 7.3,
  7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 8.0, 8.1, 8.2, 8.3, 8.4, 7.2, 7.4, 7.5, 7.6, 7.8, 7.9, 8.0, 8.1,
  8.2, 8.3, 8.4, 7.3, 7.5, 7.7, 7.8, 7.9, 8.0, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 9.0,
  9.1, 9.2, 9.3, 9.4, 9.5, 8.6, 8.7, 8.8, 8.9, 9.0, 9.1, 9.2, 9.3, 9.6, 8.5, 8.7, 8.8, 9.0, 9.1,
  7.6, 7.8, 8.0, 6.4, 5.8,
]

export const MOCK_ACADEMIC_GRADES_PAGE = {
  items: SAMPLE_SCORES.map((score, i) => ({
    grade_id: 9000 + i,
    student_code: `262112${String(1000 + i)}`,
    course_code: i % 2 === 0 ? 'CS 311' : 'MGT 301',
    total_score: score,
    letter_grade: score >= 8.5 ? 'A' : score >= 7 ? 'B' : score >= 5.5 ? 'C' : score >= 4 ? 'D' : 'F',
  })),
  total: 91320,
}

export const MOCK_ACADEMIC_ENROLLMENTS_PAGE = {
  items: [
    {
      enrollment_id: 1,
      student_code: '2621121000',
      course_code: 'CS 311',
      semester_code: 'HK1-2627',
    },
  ],
  total: 98450,
}

export const MOCK_ADMISSIONS_FILES = {
  items: [
    {
      ingestion_job_id: 1047,
      file_name: 'ho_so_xet_tuyen_dot2_2026.csv',
      status: 'FAILED',
      uploaded_at: '2026-12-10T06:42:00Z',
      dataset_id: 204,
      dataset_name: 'Hồ sơ tuyển sinh 2026',
      row_count: 1840,
      valid_rows: 1822,
      invalid_rows: 18,
    },
    {
      ingestion_job_id: 1039,
      file_name: 'ho_so_xet_tuyen_dot1_2026.xlsx',
      status: 'SUCCESS',
      uploaded_at: '2026-12-08T09:15:00Z',
      dataset_id: 204,
      dataset_name: 'Hồ sơ tuyển sinh 2026',
      row_count: 12840,
      valid_rows: 12840,
      invalid_rows: 0,
    },
  ],
  total: 2,
}
