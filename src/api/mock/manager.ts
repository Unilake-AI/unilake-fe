import type {
  DatasetQualitySupervisionResponse,
  DomainName,
  ManagerDashboardResponse,
  ManagerMetricValue,
  TeachingCoursesResponse,
  TeachingLecturersResponse,
  TeachingSectionsResponse,
} from '@/api/manager/analytics'

import type { MockAccount } from './auth'

const NOW = '2026-12-10T07:30:00Z'

function makeMetric(
  metric_key: string,
  business_label: string,
  value: number | null,
  unit_label: string,
  counting_unit: string,
  availability_status: ManagerMetricValue['availability_status'] = 'AVAILABLE',
  note?: string | null
): ManagerMetricValue {
  return {
    metric_key,
    business_label,
    business_definition: `${business_label} (dữ liệu tổng hợp tầng Gold).`,
    counting_unit,
    unit_label,
    data_source: 'gold_unilake',
    aggregation_formula: 'COUNT / RATIO',
    supported_filters: ['academic_year', 'semester_code', 'faculty_code'],
    required_permissions: ['manager:read'],
    value,
    availability_status,
    data_freshness: NOW,
    note: note ?? null,
  }
}

export function buildManagerContext(account: MockAccount) {
  const domain: DomainName = account.domain ?? 'academic'
  const domainLabels: Record<DomainName, string> = {
    academic: 'Đào tạo',
    admissions: 'Tuyển sinh',
    hr: 'Nhân sự',
  }
  const deptMap: Record<DomainName, { department_id: number; department_code: string; department_name: string }> = {
    academic: { department_id: 101, department_code: 'PDT', department_name: 'Phòng Đào tạo' },
    admissions: { department_id: 102, department_code: 'PTS', department_name: 'Phòng Tuyển sinh' },
    hr: { department_id: 103, department_code: 'PNS', department_name: 'Phòng Tổ chức - Nhân sự' },
  }

  return {
    user_id: account.id,
    roles: [account.role],
    domains: [{ code: domain, name: domainLabels[domain] }],
    departments: [deptMap[domain]],
    default_domain: domain,
    needs_department_assignment: false,
    needs_department_configuration: false,
  }
}

export function buildManagerDashboard(
  domain: DomainName,
  params: URLSearchParams
): ManagerDashboardResponse {
  const facultyFilter = params.get('faculty_code') ?? ''

  if (domain === 'admissions') {
    return {
      domain: 'admissions',
      dataset_id: 204,
      data_freshness: NOW,
      filters: [
        {
          key: 'year_label',
          label: 'Năm tuyển sinh',
          options: [
            { value: '2026', label: 'Năm 2026' },
            { value: '2025', label: 'Năm 2025' },
          ],
        },
        {
          key: 'method_code',
          label: 'Phương thức',
          options: [
            { value: 'THPT', label: 'Điểm thi tốt nghiệp THPT' },
            { value: 'HOCBA', label: 'Xét tuyển học bạ' },
            { value: 'DGNL', label: 'Đánh giá năng lực' },
            { value: 'TUYENTHANG', label: 'Xét tuyển thẳng' },
          ],
        },
        {
          key: 'admission_status',
          label: 'Trạng thái hồ sơ',
          options: [
            { value: 'ADMITTED', label: 'Trúng tuyển' },
            { value: 'CONFIRMED', label: 'Đã xác nhận nhập học' },
            { value: 'PENDING', label: 'Đang xét duyệt' },
          ],
        },
      ],
      metrics: [
        makeMetric('unique_applicants', 'Thí sinh duy nhất', 9842, 'thí sinh', 'applicant'),
        makeMetric('total_applications', 'Tổng hồ sơ xét tuyển', 14680, 'hồ sơ', 'application'),
        makeMetric('decided_count', 'Hồ sơ đã có kết quả', 13920, 'hồ sơ', 'application'),
        makeMetric('admitted_count', 'Hồ sơ trúng tuyển', 8420, 'hồ sơ', 'application'),
        makeMetric('rejected_count', 'Hồ sơ không trúng tuyển', 5500, 'hồ sơ', 'application'),
        makeMetric('pending_count', 'Hồ sơ chờ kết quả', 760, 'hồ sơ', 'application'),
        makeMetric('acceptance_rate', 'Tỷ lệ trúng tuyển', 60.5, '%', 'rate'),
        makeMetric('confirmed_count', 'Xác nhận nhập học', 6890, 'hồ sơ', 'application'),
        makeMetric('confirmation_rate', 'Tỷ lệ xác nhận nhập học', 81.8, '%', 'rate'),
        makeMetric(
          'admission_quota',
          'Chỉ tiêu tuyển sinh',
          7500,
          'chỉ tiêu',
          'quota',
          'AVAILABLE'
        ),
      ],
      charts: [
        {
          chart_id: 'breakdown_by_major',
          label: 'Hồ sơ xét tuyển theo ngành',
          counting_unit: 'application',
          unit_label: 'hồ sơ',
          data_source: 'gold_admissions',
          items: [
            { key: '7480201', label: 'Công nghệ thông tin', value: 2840 },
            { key: '7340101', label: 'Quản trị kinh doanh', value: 2310 },
            { key: '7220201', label: 'Ngôn ngữ Anh', value: 1960 },
            { key: '7810103', label: 'Quản trị dịch vụ du lịch & lữ hành', value: 1720 },
            { key: '7480103', label: 'Kỹ thuật phần mềm', value: 1640 },
            { key: '7720101', label: 'Y khoa', value: 1490 },
            { key: '7340301', label: 'Kế toán', value: 1380 },
            { key: '7580101', label: 'Kiến trúc', value: 1340 },
          ],
        },
        {
          chart_id: 'breakdown_by_method',
          label: 'Cơ cấu phương thức xét tuyển',
          counting_unit: 'application',
          unit_label: 'hồ sơ',
          data_source: 'gold_admissions',
          items: [
            { key: 'HOCBA', label: 'Xét tuyển học bạ THPT', value: 6420 },
            { key: 'THPT', label: 'Điểm thi tốt nghiệp THPT', value: 5380 },
            { key: 'DGNL', label: 'Đánh giá năng lực ĐHQG', value: 2140 },
            { key: 'TUYENTHANG', label: 'Xét tuyển thẳng & Ưu tiên', value: 740 },
          ],
        },
        {
          chart_id: 'registration_trend',
          label: 'Xu hướng đăng ký hồ sơ theo tháng',
          counting_unit: 'application',
          unit_label: 'hồ sơ',
          data_source: 'gold_admissions',
          items: [
            { key: '2026-03', label: '2026-03', value: 820 },
            { key: '2026-04', label: '2026-04', value: 1640 },
            { key: '2026-05', label: '2026-05', value: 2980 },
            { key: '2026-06', label: '2026-06', value: 4120 },
            { key: '2026-07', label: '2026-07', value: 3460 },
            { key: '2026-08', label: '2026-08', value: 1660 },
          ],
        },
      ],
    }
  }

  if (domain === 'hr') {
    return {
      domain: 'hr',
      dataset_id: 207,
      data_freshness: NOW,
      filters: [
        {
          key: 'department_code',
          label: 'Đơn vị công tác',
          options: [
            { value: 'CNTT', label: 'Trường Khoa học Máy tính' },
            { value: 'KT', label: 'Trường Kinh tế' },
            { value: 'NN', label: 'Trường Ngoại ngữ - XHNV' },
            { value: 'YD', label: 'Trường Y Dược' },
          ],
        },
        {
          key: 'employee_status',
          label: 'Trạng thái công tác',
          options: [
            { value: 'ACTIVE', label: 'Đang công tác' },
            { value: 'PROBATION', label: 'Thử việc' },
            { value: 'ON_LEAVE', label: 'Tạm hoãn / Nghỉ phép' },
          ],
        },
      ],
      metrics: [
        makeMetric('unique_employees', 'Tổng nhân sự duy nhất', 1284, 'nhân sự', 'employee'),
        makeMetric('active_employees', 'Nhân sự đang công tác', 1218, 'nhân sự', 'employee'),
        makeMetric('total_lecturers', 'Số giảng viên', 864, 'giảng viên', 'lecturer'),
        makeMetric('total_departments', 'Đơn vị công tác', 28, 'đơn vị', 'department'),
        makeMetric('active_assignments', 'Phân công hiện hành', 1420, 'lượt', 'assignment'),
        makeMetric('total_qualifications', 'Văn bằng & chứng chỉ', 2315, 'văn bằng', 'qualification'),
      ],
      charts: [
        {
          chart_id: 'employees_by_department',
          label: 'Nhân sự theo đơn vị công tác',
          counting_unit: 'employee',
          unit_label: 'nhân sự',
          data_source: 'gold_hr',
          items: [
            { key: 'CNTT', label: 'Trường Khoa học Máy tính', value: 214 },
            { key: 'KT', label: 'Trường Kinh tế', value: 196 },
            { key: 'YD', label: 'Trường Y Dược', value: 178 },
            { key: 'NN', label: 'Trường Ngoại ngữ - XHNV', value: 162 },
            { key: 'DL', label: 'Trường Du lịch', value: 138 },
            { key: 'KT_XD', label: 'Trường Công nghệ & Kỹ thuật', value: 152 },
            { key: 'KHOI_PHONG', label: 'Khối Phòng ban chức năng', value: 244 },
          ],
        },
        {
          chart_id: 'lecturers_by_faculty',
          label: 'Giảng viên theo khoa / trường',
          counting_unit: 'lecturer',
          unit_label: 'giảng viên',
          data_source: 'gold_hr',
          items: [
            { key: 'CNTT', label: 'Trường Khoa học Máy tính', value: 178 },
            { key: 'KT', label: 'Trường Kinh tế', value: 164 },
            { key: 'YD', label: 'Trường Y Dược', value: 151 },
            { key: 'NN', label: 'Trường Ngoại ngữ - XHNV', value: 139 },
            { key: 'KT_XD', label: 'Trường Công nghệ & Kỹ thuật', value: 124 },
            { key: 'DL', label: 'Trường Du lịch', value: 108 },
          ],
        },
        {
          chart_id: 'lecturers_by_academic_degree',
          label: 'Trình độ học vị giảng viên',
          counting_unit: 'lecturer',
          unit_label: 'giảng viên',
          data_source: 'gold_hr',
          items: [
            { key: 'THS', label: 'Thạc sĩ', value: 526 },
            { key: 'TS', label: 'Tiến sĩ', value: 248 },
            { key: 'CKII', label: 'Chuyên khoa II / CKI', value: 52 },
            { key: 'DH', label: 'Đại học / Trợ giảng', value: 38 },
          ],
        },
        {
          chart_id: 'lecturers_by_academic_title',
          label: 'Học hàm giảng viên',
          counting_unit: 'lecturer',
          unit_label: 'giảng viên',
          data_source: 'gold_hr',
          items: [
            { key: 'GS', label: 'Giáo sư', value: 14 },
            { key: 'PGS', label: 'Phó Giáo sư', value: 68 },
            { key: 'GVC', label: 'Giảng viên chính', value: 215 },
            { key: 'GV', label: 'Giảng viên', value: 567 },
          ],
        },
        {
          chart_id: 'assignments_by_department',
          label: 'Phân công nhân sự theo đơn vị',
          counting_unit: 'assignment',
          unit_label: 'lượt',
          data_source: 'gold_hr',
          items: [
            { key: 'CNTT', label: 'Trường Khoa học Máy tính', value: 248 },
            { key: 'KT', label: 'Trường Kinh tế', value: 221 },
            { key: 'YD', label: 'Trường Y Dược', value: 198 },
            { key: 'NN', label: 'Trường Ngoại ngữ - XHNV', value: 184 },
            { key: 'DL', label: 'Trường Du lịch', value: 156 },
            { key: 'KHOI_PHONG', label: 'Khối Phòng ban chức năng', value: 268 },
          ],
        },
      ],
    }
  }

  // Academic domain (default)
  const facultyItems = [
    { key: 'CNTT', label: 'Trường Khoa học Máy tính', value: 5840 },
    { key: 'KT', label: 'Trường Kinh tế', value: 5120 },
    { key: 'NN', label: 'Trường Ngoại ngữ - XHNV', value: 4280 },
    { key: 'DL', label: 'Trường Du lịch', value: 3690 },
    { key: 'YD', label: 'Trường Y Dược', value: 3410 },
    { key: 'KTCN', label: 'Trường Công nghệ & Kỹ thuật', value: 2940 },
  ]
  const filteredFaculties = facultyFilter
    ? facultyItems.filter((f) => f.key === facultyFilter)
    : facultyItems
  const scaleFactor = facultyFilter ? 0.24 : 1

  return {
    domain: 'academic',
    dataset_id: 201,
    data_freshness: NOW,
    filters: [
      {
        key: 'academic_year',
        label: 'Năm học',
        options: [
          { value: '2026-2027', label: 'Năm học 2026 - 2027' },
          { value: '2025-2026', label: 'Năm học 2025 - 2026' },
        ],
      },
      {
        key: 'semester_code',
        label: 'Học kỳ',
        options: [
          { value: 'HK1-2627', label: 'HK1 · 2026-2027' },
          { value: 'HK2-2526', label: 'HK2 · 2025-2026' },
          { value: 'HKHE-2526', label: 'HK Hè · 2025-2026' },
        ],
      },
      {
        key: 'faculty_code',
        label: 'Khoa / Trường',
        options: facultyItems.map((f) => ({ value: f.key, label: f.label })),
      },
    ],
    metrics: [
      makeMetric(
        'unique_students',
        'Tổng sinh viên duy nhất',
        Math.round(25280 * scaleFactor),
        'sinh viên',
        'student'
      ),
      makeMetric(
        'active_students',
        'Sinh viên đang học',
        Math.round(23840 * scaleFactor),
        'sinh viên',
        'student'
      ),
      makeMetric(
        'enrolled_students_in_period',
        'Sinh viên có đăng ký trong kỳ',
        Math.round(22910 * scaleFactor),
        'sinh viên',
        'student'
      ),
      makeMetric(
        'total_classes',
        'Lớp học phần',
        Math.round(1842 * scaleFactor),
        'lớp',
        'class'
      ),
      makeMetric(
        'total_enrollments',
        'Tổng lượt đăng ký học phần',
        Math.round(98450 * scaleFactor),
        'lượt',
        'enrollment'
      ),
      makeMetric(
        'graded_enrollments',
        'Lượt đã có điểm',
        Math.round(91320 * scaleFactor),
        'lượt',
        'enrollment'
      ),
      makeMetric(
        'ungraded_enrollments',
        'Lượt chưa cập nhật điểm',
        Math.round(7130 * scaleFactor),
        'lượt',
        'enrollment'
      ),
      makeMetric(
        'passed_enrollments',
        'Lượt đạt học phần',
        Math.round(81457 * scaleFactor),
        'lượt',
        'enrollment'
      ),
      makeMetric(
        'failed_enrollments',
        'Lượt không đạt',
        Math.round(9863 * scaleFactor),
        'lượt',
        'enrollment'
      ),
      makeMetric('pass_rate', 'Tỷ lệ học phần đạt', 89.2, '%', 'rate'),
      makeMetric('grade_completion_rate', 'Tiến độ có kết quả', 92.8, '%', 'rate'),
      makeMetric(
        'gpa',
        'Điểm trung bình tích lũy (GPA)',
        null,
        'điểm',
        'gpa',
        'UNSUPPORTED_API',
        'Chỉ số GPA tích lũy đang chờ chuẩn hóa quy tắc tín chỉ.'
      ),
    ],
    charts: [
      {
        chart_id: 'students_by_faculty',
        label: 'Sinh viên theo khoa / trường',
        counting_unit: 'student',
        unit_label: 'sinh viên',
        data_source: 'gold_academic',
        items: filteredFaculties,
      },
      {
        chart_id: 'students_by_major',
        label: 'Sinh viên theo ngành đào tạo',
        counting_unit: 'student',
        unit_label: 'sinh viên',
        data_source: 'gold_academic',
        items: [
          { key: 'CNTT', label: 'Công nghệ thông tin', value: 3120 },
          { key: 'QTKD', label: 'Quản trị kinh doanh', value: 2680 },
          { key: 'KTPM', label: 'Kỹ thuật phần mềm', value: 2410 },
          { key: 'NNA', label: 'Ngôn ngữ Anh', value: 2190 },
          { key: 'QTDL', label: 'Quản trị dịch vụ du lịch & lữ hành', value: 1940 },
          { key: 'YK', label: 'Y khoa', value: 1780 },
          { key: 'KT', label: 'Kế toán', value: 1620 },
          { key: 'KTXD', label: 'Kiến trúc công trình', value: 1390 },
        ],
      },
      {
        chart_id: 'students_by_cohort',
        label: 'Sinh viên theo khóa đào tạo',
        counting_unit: 'student',
        unit_label: 'sinh viên',
        data_source: 'gold_academic',
        items: [
          { key: 'K32', label: 'Khóa K32 (2026)', value: 6890 },
          { key: 'K31', label: 'Khóa K31 (2025)', value: 6420 },
          { key: 'K30', label: 'Khóa K30 (2024)', value: 5910 },
          { key: 'K29', label: 'Khóa K29 (2023)', value: 5140 },
          { key: 'K28', label: 'Khóa K28 (2022)', value: 920 },
        ],
      },
      {
        chart_id: 'classes_by_semester',
        label: 'Lớp học phần theo học kỳ',
        counting_unit: 'class',
        unit_label: 'lớp',
        data_source: 'gold_academic',
        items: [
          { key: 'HK1-2425', label: 'HK1', value: 1580, extra: { academic_year: '2024-2025' } },
          { key: 'HK2-2425', label: 'HK2', value: 1620, extra: { academic_year: '2024-2025' } },
          { key: 'HKHE-2425', label: 'HK Hè', value: 420, extra: { academic_year: '2024-2025' } },
          { key: 'HK1-2526', label: 'HK1', value: 1740, extra: { academic_year: '2025-2026' } },
          { key: 'HK2-2526', label: 'HK2', value: 1790, extra: { academic_year: '2025-2026' } },
          { key: 'HK1-2627', label: 'HK1', value: 1842, extra: { academic_year: '2026-2027' } },
        ],
      },
      {
        chart_id: 'classes_by_faculty',
        label: 'Lớp học phần theo khoa',
        counting_unit: 'class',
        unit_label: 'lớp',
        data_source: 'gold_academic',
        items: [
          { key: 'CNTT', label: 'Trường Khoa học Máy tính', value: 412 },
          { key: 'KT', label: 'Trường Kinh tế', value: 368 },
          { key: 'NN', label: 'Trường Ngoại ngữ - XHNV', value: 325 },
          { key: 'DL', label: 'Trường Du lịch', value: 264 },
          { key: 'YD', label: 'Trường Y Dược', value: 249 },
          { key: 'KTCN', label: 'Trường Công nghệ & Kỹ thuật', value: 224 },
        ],
      },
      {
        chart_id: 'class_size_distribution',
        label: 'Phân bố sĩ số lớp học phần',
        counting_unit: 'class',
        unit_label: 'lớp',
        data_source: 'gold_academic',
        items: [
          { key: 'lt20', label: '< 20 SV', value: 148 },
          { key: '20-40', label: '20 – 40 SV', value: 592 },
          { key: '41-60', label: '41 – 60 SV', value: 748 },
          { key: '61-80', label: '61 – 80 SV', value: 264 },
          { key: 'gt80', label: '> 80 SV', value: 90 },
        ],
      },
      {
        chart_id: 'avg_class_size_by_faculty',
        label: 'Sĩ số trung bình theo khoa',
        counting_unit: 'student',
        unit_label: 'SV/lớp',
        data_source: 'gold_academic',
        items: [
          { key: 'KT', label: 'Trường Kinh tế', value: 58.4 },
          { key: 'CNTT', label: 'Trường Khoa học Máy tính', value: 52.1 },
          { key: 'DL', label: 'Trường Du lịch', value: 49.6 },
          { key: 'KTCN', label: 'Trường Công nghệ & Kỹ thuật', value: 46.2 },
          { key: 'NN', label: 'Trường Ngoại ngữ - XHNV', value: 38.5 },
          { key: 'YD', label: 'Trường Y Dược', value: 34.8 },
        ],
      },
    ],
  }
}

export const MOCK_TEACHING_COURSES: TeachingCoursesResponse = {
  items: [
    {
      course_code: 'CS 311',
      course_name: 'Lập trình hướng đối tượng',
      section_count: 28,
      enrollment_count: 1460,
      unique_students: 1442,
    },
    {
      course_code: 'CS 403',
      course_name: 'Công nghệ phần mềm',
      section_count: 22,
      enrollment_count: 1180,
      unique_students: 1172,
    },
    {
      course_code: 'ENG 116',
      course_name: 'Nghe - Nói Tiếng Anh 1',
      section_count: 34,
      enrollment_count: 1290,
      unique_students: 1285,
    },
    {
      course_code: 'MGT 301',
      course_name: 'Quản trị học đại cương',
      section_count: 20,
      enrollment_count: 1140,
      unique_students: 1134,
    },
    {
      course_code: 'IS 385',
      course_name: 'Hệ quản trị cơ sở dữ liệu',
      section_count: 19,
      enrollment_count: 985,
      unique_students: 978,
    },
  ],
  total: 5,
  limit: 15,
  offset: 0,
}

export const MOCK_TEACHING_LECTURERS: TeachingLecturersResponse = {
  assigned_lecturers_count: 612,
  items: [
    {
      lecturer_id: 1,
      employee_code: 'GV0142',
      lecturer_name: 'TS. Nguyễn Văn Hùng',
      classes_count: 9,
      assigned_enrollments_count: 468,
      faculties: ['Trường Khoa học Máy tính'],
    },
    {
      lecturer_id: 2,
      employee_code: 'GV0218',
      lecturer_name: 'ThS. Trần Thị Minh Châu',
      classes_count: 8,
      assigned_enrollments_count: 412,
      faculties: ['Trường Kinh tế'],
    },
    {
      lecturer_id: 3,
      employee_code: 'GV0089',
      lecturer_name: 'ThS. Lê Quốc Bảo',
      classes_count: 8,
      assigned_enrollments_count: 396,
      faculties: ['Trường Khoa học Máy tính'],
    },
    {
      lecturer_id: 4,
      employee_code: 'GV0305',
      lecturer_name: 'ThS. Phạm Thị Quỳnh Như',
      classes_count: 7,
      assigned_enrollments_count: 274,
      faculties: ['Trường Ngoại ngữ - XHNV'],
    },
    {
      lecturer_id: 5,
      employee_code: 'GV0177',
      lecturer_name: 'TS. Võ Hoàng Long',
      classes_count: 6,
      assigned_enrollments_count: 318,
      faculties: ['Trường Công nghệ & Kỹ thuật'],
    },
  ],
  total: 5,
  limit: 15,
  offset: 0,
}

export const MOCK_TEACHING_SECTIONS: TeachingSectionsResponse = {
  items: [
    {
      class_id: 5001,
      class_code: 'CS311_261_01',
      course_code: 'CS 311',
      course_name: 'Lập trình hướng đối tượng',
      faculty_code: 'CNTT',
      faculty_name: 'Trường Khoa học Máy tính',
      lecturer_name: 'TS. Nguyễn Văn Hùng',
      enrolled_count: 54,
      max_capacity: 60,
      semester_label: 'HK1',
      academic_year: '2026-2027',
      class_status: 'OPEN',
    },
    {
      class_id: 5002,
      class_code: 'CS403_261_04',
      course_code: 'CS 403',
      course_name: 'Công nghệ phần mềm',
      faculty_code: 'CNTT',
      faculty_name: 'Trường Khoa học Máy tính',
      lecturer_name: 'ThS. Lê Quốc Bảo',
      enrolled_count: 58,
      max_capacity: 60,
      semester_label: 'HK1',
      academic_year: '2026-2027',
      class_status: 'OPEN',
    },
    {
      class_id: 5003,
      class_code: 'MGT301_261_02',
      course_code: 'MGT 301',
      course_name: 'Quản trị học đại cương',
      faculty_code: 'KT',
      faculty_name: 'Trường Kinh tế',
      lecturer_name: 'ThS. Trần Thị Minh Châu',
      enrolled_count: 62,
      max_capacity: 65,
      semester_label: 'HK1',
      academic_year: '2026-2027',
      class_status: 'OPEN',
    },
    {
      class_id: 5004,
      class_code: 'ENG116_261_08',
      course_code: 'ENG 116',
      course_name: 'Nghe - Nói Tiếng Anh 1',
      faculty_code: 'NN',
      faculty_name: 'Trường Ngoại ngữ - XHNV',
      lecturer_name: null,
      enrolled_count: 38,
      max_capacity: 40,
      semester_label: 'HK1',
      academic_year: '2026-2027',
      class_status: 'OPEN',
    },
  ],
  total: 4,
  limit: 15,
  offset: 0,
}

export function buildManagerQualityDatasets(
  domain: DomainName
): DatasetQualitySupervisionResponse {
  const byDomain: Record<DomainName, DatasetQualitySupervisionResponse['items']> = {
    academic: [
      {
        dataset_id: 201,
        dataset_code: 'academic_grades_2627',
        dataset_name: 'Bảng điểm học phần HK1 2026-2027',
        domain: 'academic',
        evaluated_records: 91320,
        valid_records: 91042,
        invalid_records: 278,
        quarantined_records: 29,
        open_issues: 3,
        verified_issues: 9,
        last_evaluation_time: NOW,
        publication_status: 'PUBLISHED',
        gold_sync_status: 'SYNCED',
        gold_updated: true,
      },
      {
        dataset_id: 202,
        dataset_code: 'academic_students_2627',
        dataset_name: 'Danh sách sinh viên chính quy 2026-2027',
        domain: 'academic',
        evaluated_records: 25280,
        valid_records: 25264,
        invalid_records: 16,
        quarantined_records: 0,
        open_issues: 0,
        verified_issues: 4,
        last_evaluation_time: NOW,
        publication_status: 'PUBLISHED',
        gold_sync_status: 'SYNCED',
        gold_updated: true,
      },
    ],
    admissions: [
      {
        dataset_id: 204,
        dataset_code: 'admissions_apps_2026',
        dataset_name: 'Hồ sơ xét tuyển đại học chính quy 2026',
        domain: 'admissions',
        evaluated_records: 14680,
        valid_records: 14412,
        invalid_records: 268,
        quarantined_records: 38,
        open_issues: 4,
        verified_issues: 7,
        last_evaluation_time: NOW,
        publication_status: 'PUBLISHED',
        gold_sync_status: 'SYNCED',
        gold_updated: true,
      },
    ],
    hr: [
      {
        dataset_id: 207,
        dataset_code: 'hr_employees_2026',
        dataset_name: 'Hồ sơ nhân sự & giảng viên 2026',
        domain: 'hr',
        evaluated_records: 1284,
        valid_records: 1267,
        invalid_records: 17,
        quarantined_records: 17,
        open_issues: 2,
        verified_issues: 6,
        last_evaluation_time: NOW,
        publication_status: 'PUBLISHED',
        gold_sync_status: 'SYNCED',
        gold_updated: true,
      },
    ],
  }

  return {
    items: byDomain[domain],
    total: byDomain[domain].length,
    note: 'Dữ liệu giám sát chất lượng tầng Silver & Gold.',
  }
}

export function buildManagerOverview(domain: DomainName) {
  const analytics = buildManagerAnalytics(domain)
  return {
    data_layer: 'GOLD',
    status: 'READY',
    datasets: domain === 'academic' ? 5 : domain === 'admissions' ? 4 : 3,
    sources: {
      total: 6,
      current: 5,
      not_current: 1,
      datasets_without_scope: 0,
      gold_job_failed: 0,
      sync_failed: 0,
    },
    last_updated_at: NOW,
    kpis: analytics,
    issues: {
      total: 14,
      assigned: 3,
      pending_verification: 2,
      verified: 9,
    },
    hr_headcounts:
      domain === 'hr'
        ? { employees: 1284, departments: 28, assignments: 1420, lecturers: 864 }
        : null,
    note: 'Số bản ghi theo từng nguồn Gold; không cộng thành số người duy nhất.',
  }
}

export function buildManagerAnalytics(domain: DomainName) {
  const byDomain: Record<DomainName, unknown[]> = {
    academic: [
      {
        dataset_id: 202,
        dataset_name: 'Danh sách sinh viên 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        gold_snapshot_id: 'gold-acad-01',
        silver_snapshot_id: 'silv-acad-01',
        recipe_version: 'v2.1',
        finished_at: NOW,
        entity: 'student',
        metric: 'record_count',
        dimensions: { program: 'Công nghệ thông tin' },
        value: 3120,
      },
      {
        dataset_id: 202,
        dataset_name: 'Danh sách sinh viên 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        gold_snapshot_id: 'gold-acad-01',
        silver_snapshot_id: 'silv-acad-01',
        recipe_version: 'v2.1',
        finished_at: NOW,
        entity: 'student',
        metric: 'record_count',
        dimensions: { program: 'Quản trị kinh doanh' },
        value: 2680,
      },
      {
        dataset_id: 202,
        dataset_name: 'Danh sách sinh viên 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        gold_snapshot_id: 'gold-acad-01',
        silver_snapshot_id: 'silv-acad-01',
        recipe_version: 'v2.1',
        finished_at: NOW,
        entity: 'student',
        metric: 'record_count',
        dimensions: { program: 'Kỹ thuật phần mềm' },
        value: 2410,
      },
      {
        dataset_id: 202,
        dataset_name: 'Danh sách sinh viên 2026-2027',
        domain: 'academic',
        scope: '2026-2027',
        gold_snapshot_id: 'gold-acad-01',
        silver_snapshot_id: 'silv-acad-01',
        recipe_version: 'v2.1',
        finished_at: NOW,
        entity: 'student',
        metric: 'record_count',
        dimensions: { program: 'Ngôn ngữ Anh' },
        value: 2190,
      },
    ],
    admissions: [
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        gold_snapshot_id: 'gold-adm-01',
        silver_snapshot_id: 'silv-adm-01',
        recipe_version: 'v2.0',
        finished_at: NOW,
        entity: 'admission',
        metric: 'record_count',
        dimensions: { status: 'Đã xác nhận nhập học' },
        value: 6890,
      },
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        gold_snapshot_id: 'gold-adm-01',
        silver_snapshot_id: 'silv-adm-01',
        recipe_version: 'v2.0',
        finished_at: NOW,
        entity: 'admission',
        metric: 'record_count',
        dimensions: { status: 'Trúng tuyển chưa xác nhận' },
        value: 1530,
      },
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        gold_snapshot_id: 'gold-adm-01',
        silver_snapshot_id: 'silv-adm-01',
        recipe_version: 'v2.0',
        finished_at: NOW,
        entity: 'admission',
        metric: 'record_count',
        dimensions: { status: 'Đang xét duyệt' },
        value: 760,
      },
      {
        dataset_id: 204,
        dataset_name: 'Hồ sơ tuyển sinh 2026',
        domain: 'admissions',
        scope: '2026',
        gold_snapshot_id: 'gold-adm-01',
        silver_snapshot_id: 'silv-adm-01',
        recipe_version: 'v2.0',
        finished_at: NOW,
        entity: 'admission',
        metric: 'record_count',
        dimensions: { status: 'Không trúng tuyển' },
        value: 5500,
      },
    ],
    hr: [
      {
        dataset_id: 207,
        dataset_name: 'Hồ sơ nhân sự 2026',
        domain: 'hr',
        scope: '2026',
        gold_snapshot_id: 'gold-hr-01',
        silver_snapshot_id: 'silv-hr-01',
        recipe_version: 'v1.4',
        finished_at: NOW,
        entity: 'employee',
        metric: 'record_count',
        dimensions: { status: 'Đang công tác' },
        value: 1218,
      },
      {
        dataset_id: 207,
        dataset_name: 'Hồ sơ nhân sự 2026',
        domain: 'hr',
        scope: '2026',
        gold_snapshot_id: 'gold-hr-01',
        silver_snapshot_id: 'silv-hr-01',
        recipe_version: 'v1.4',
        finished_at: NOW,
        entity: 'employee',
        metric: 'record_count',
        dimensions: { status: 'Thử việc' },
        value: 42,
      },
      {
        dataset_id: 207,
        dataset_name: 'Hồ sơ nhân sự 2026',
        domain: 'hr',
        scope: '2026',
        gold_snapshot_id: 'gold-hr-01',
        silver_snapshot_id: 'silv-hr-01',
        recipe_version: 'v1.4',
        finished_at: NOW,
        entity: 'employee',
        metric: 'record_count',
        dimensions: { status: 'Tạm hoãn / Nghỉ phép' },
        value: 24,
      },
    ],
  }

  const items = byDomain[domain]
  return {
    items,
    total: items.length,
    limit: 20,
    offset: 0,
  }
}
