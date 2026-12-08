# STAFF WORKSPACE – BACKEND GAP ANALYSIS

Tài liệu này ghi nhận kết quả đối chiếu giữa yêu cầu Redesign Staff Workspace và các API hiện có của Backend (`unilake-be` / `src/api/schema.d.ts`).

## 1. APIs Hiện Có & Tái Sử Dụng Tốt

- `GET /staff/context`: Trả về thông tin tài khoản, role (`ACADEMIC_STAFF`, `ADMISSIONS_STAFF`, `HR_STAFF`), domain mặc định và danh sách domain được cấp quyền.
- `GET /staff/dashboard`: Trả về `sources`, `filters`, `metrics` (kèm `state`, `definition`, `unit`, `updated_at`, `drilldown`), `charts` (kèm `points`, `drilldown`), `checks`.
- `GET /staff/files/{domain}`: Danh sách tệp và trạng thái xử lý (`FAILED`, `NEEDS_FIX`, `PROCESSING`, `AWAITING_REVIEW`, `RECEIVED`, `COMPLETED`, `NO_DATA`).
- `GET /data-quality-issues`: Danh sách yêu cầu sửa lỗi theo quyền, phòng ban và trạng thái. Phản hồi có domain; query không có tham số domain.
- `GET /staff/business/{domain}/{entity}` (qua `/staff/business`): Tra cứu danh sách bản ghi nghiệp vụ đã đồng bộ.

## 2. Các API Còn Thiếu / Cần Bổ Sung Cho Các Phase Sau

| STT | Chức năng cần hỗ trợ | API hiện tại | API còn thiếu | Permission | Mức độ ưu tiên |
| --- | --- | --- | --- | --- | --- |
| 1 | **Global Search trên Header** | Chưa có | `GET /api/v1/staff/search?q=&domain=` tìm kiếm nhanh hồ sơ/dataset trong phạm vi phòng ban | `STAFF` (theo domain) | Trung bình |
| 2 | **Data Transparency tổng hợp cấp Dataset** | `/staff/dashboard` mới trả về metric & chart tổng hợp | `GET /api/v1/staff/transparency?domain=&dataset_id=` trả về số bản ghi đầu vào, đã đánh giá, hợp lệ, không hợp lệ, chuẩn hóa, quarantine, đã đồng bộ nghiệp vụ, trạng thái xuất bản & business sync | `STAFF` (theo domain) | Cao |
| 3 | **Record Provenance & Audit History** | `/staff/business` chỉ trả về bản ghi nghiệp vụ | `GET /api/v1/staff/business/{domain}/{entity}/{record_id}/provenance` và `/history` trả về source file, sheet, row, job_id, dataset version, lịch sử thay đổi | `STAFF` (theo domain) | Cao |
| 4 | **Before/After Normalization Comparison** | `/staff/files/{domain}/{id}` | `GET /api/v1/staff/ingestion/jobs/{job_id}/comparison` trả về danh sách thay đổi chuẩn hóa có evidence | `STAFF` (theo domain) | Trung bình |
| 5 | **Operational Reports Export cho Staff** | Hiện chỉ có ở `/manager/reports/{domain}` | `GET /api/v1/staff/reports/{domain}/{report}` hỗ trợ preview và export CSV/Excel theo quyền Staff | `STAFF` (theo domain) | Trung bình |

## 3. Nguyên Tắc Xử Lý Hiện Tại (Phase 1 & Phase 2)

- Không tự tạo API giả hoặc mock data cho các phần Backend chưa hỗ trợ.
- Trên **Data Transparency Panel** ở Dashboard, hiển thị trung thực các thông số thực tế có từ `/staff/dashboard` và `/staff/files/{domain}` (nguồn dữ liệu, thời điểm cập nhật, trạng thái sẵn sàng của từng chỉ số); các chỉ số chưa có API đánh giá chi tiết sẽ hiển thị trạng thái `"Chưa đánh giá"` / `"Chưa có dữ liệu"` theo đúng quy tắc.
- Ẩn **Hỏi AI** khỏi Sidebar Staff theo đúng yêu cầu V1.0 (giữ nguyên route `/staff/ask` không xóa để tránh lỗi liên kết cũ).

## 4. Academic Performance Analytics APIs (Cần bổ sung cho Dashboard)

| STT | Chức năng cần hỗ trợ | API hiện tại | API còn thiếu | Permission | Mức độ ưu tiên |
| --- | --- | --- | --- | --- | --- |
| 6 | **Tỷ lệ qua môn / rớt môn & Hoàn thành nhập điểm** | `/staff/dashboard` mới trả về quy mô | `GET /api/v1/staff/academic/analytics/results-summary?academic_year=&semester=&faculty=&major=` trả về `total_graded`, `passed_count`, `failed_count`, `ungraded_count`, `pass_rate`, `avg_score` theo quy tắc qua môn chính thức | `ACADEMIC_STAFF` | Cao |
| 7 | **Hiệu quả học phần (Course Performance)** | `/staff/business/academic/grades` (phân trang, không aggregate) | `GET /api/v1/staff/academic/analytics/course-performance?limit=5&sort=fail_rate_desc` trả về `course_code`, `course_name`, `passed`, `failed`, `pass_rate`, `fail_rate` | `ACADEMIC_STAFF` | Cao |
| 8 | **Phân bố điểm tổng kết (Grade Distribution)** | Chưa có | `GET /api/v1/staff/academic/analytics/grade-distribution` trả về histogram theo thang điểm chính thức | `ACADEMIC_STAFF` | Trung bình |

## 5. Tổ chức giảng dạy theo học kỳ

| Nghiệp vụ | Hỗ trợ hiện hành | Khoảng trống |
| --- | --- | --- |
| Danh mục và quan hệ | `semesters`, `courses`, `classes`, `teaching`, `enrollments`, `grades` thuộc `/staff/business/academic`. Lớp tham chiếu học phần và học kỳ. Phân công liên kết lớp với giảng viên, đăng ký liên kết sinh viên với lớp và điểm liên kết đăng ký. API kiểm tra role và phân công phòng Đào tạo. | Endpoint tổng hợp theo học kỳ với số lớp, số phân công và lượt đăng ký theo khóa nghiệp vụ sẽ giảm số trang tải. Frontend hiện duyệt đủ trang trong học kỳ, tối đa 100 bản ghi mỗi request. |
| Bộ lọc giảng dạy | Học kỳ từ API. Bộ lọc giảng viên, học phần và tình trạng có bản ghi phân công dựa trên các quan hệ đã tải trong học kỳ. | Học phần và lớp không có khóa khoa sở hữu; khoa của sinh viên trong lớp không xác định khoa phụ trách giảng dạy. Không hiển thị bộ lọc khoa. Trạng thái phân công trên bảng diễn tả sự tồn tại của bản ghi, chưa diễn tả việc đến hạn phân công. |
| Chi tiết lớp | `classes/{id}`, `courses/{id}` và `classes/{id}/relations/{teaching,enrollments}`. Dùng `subset=missing-grade` trong quan hệ đăng ký để xác định thiếu điểm đến hạn theo điều kiện của Backend. | Chưa có quan hệ trực tiếp `classes/{id}/relations/grades` hoặc bộ lọc chính xác `class_code`. Bảng điểm dùng tìm kiếm theo mã lớp trong học kỳ, tải đủ trang và chỉ hiển thị kết quả khớp chính xác. |
| Nguồn và chất lượng | Timestamp chỉ hiển thị nếu truy vấn lớp trả đúng duy nhất bản ghi cần xem và có `updated_at`. Khóa ngoại bảo vệ đăng ký và tham chiếu giảng viên, ràng buộc duy nhất của đăng ký là `(student_id, class_id)`. | Chưa có provenance, phiên bản, chất lượng theo lớp hay liên kết lỗi nhập liệu bị từ chối với bản ghi lớp. Số lượng bản ghi trong kho không phản ánh lỗi đã bị chặn ở bước nạp. |
| Khoa, ngành và lớp sinh hoạt | `majors?faculty_code=CNTT&limit=100` trả ngành `QA-NG001` trên Docker QA. Quan hệ `cohorts/{id}/relations/students` lọc chính xác sinh viên theo lớp sinh hoạt. | `limit=200` bị từ chối (422). Mỗi trang tối đa 100. Khóa lớp sinh hoạt dùng `cohort_class_id`; mã hiển thị là `cohort_code`. |

## 5. Data Correction Recommendation APIs (Cần bổ sung cho Quality Workspace)

| STT | Chức năng cần hỗ trợ | API hiện tại | API còn thiếu | Permission | Mức độ ưu tiên |
| --- | --- | --- | --- | --- | --- |
| 9 | **Correction Recommendation Engine** | `/data-quality-issues/{issue_id}` mới trả về danh sách quarantine records | `GET /api/v1/data-quality-issues/{issue_id}/recommendations` trả về `correction_level` (`AUTO_NORMALIZE` \| `REQUIRE_CONFIRMATION` \| `MANUAL_CORRECTION`), `suggested_value`, `rule_reason`, `reference_candidates` | `STAFF` (theo domain) | Cao |
| 10 | **Batch Apply & Correction Audit** | `/data-quality-issues/{issue_id}/uploads` + `/resolution` | `POST /api/v1/data-quality-issues/{issue_id}/recommendations/apply` (chấp nhận/từ chối/sửa giá trị) và `GET /api/v1/data-quality-issues/{issue_id}/audit` | `STAFF` (theo domain) | Trung bình |

## 6. Data File Explorer APIs

Hai API đã triển khai và kiểm thử trên Docker QA với PostgreSQL và MinIO thật. Swagger của Backend có request, response model và bảng lỗi. Hướng dẫn tích hợp nằm trong repo Backend tại `docs/api/staff-file-previews.md`.

| Chức năng | API hiện hành | Quyền và lưu ý |
| --- | --- | --- |
| Xem trước tệp Excel/CSV gốc | `GET /api/v1/staff/files/{domain}/{job_id}/preview?sheet=&page=&page_size=&search=` | Dùng phạm vi và quyền tải tệp gốc. Trả `filename`, `sheets[]`, `sheet`, `columns[]`, `rows[]`, `pagination`. Giữ số dòng nguồn, phân biệt sheet nhập và sheet bỏ qua. Sheet hướng dẫn cần metadata chỉ định. |
| Xem trước bản ghi chuẩn hóa | `GET /api/v1/staff/files/{domain}/{job_id}/normalized?page=&page_size=&search=&status=` | Dùng cùng quyền với preview tệp gốc. Trả `state`, `records_available`, `report_available`, `columns[]`, `rows[]`, `issues[]`, `pagination`. Có thể lọc `VALID`, `NORMALIZED`, `MERGED` và `NEEDS_CORRECTION` theo bằng chứng của job. |

Cả hai API hỗ trợ `limit` và `offset`, tối đa 100 dòng mỗi trang. Frontend dùng `pagination.total_rows` và phân biệt trạng thái chưa xử lý, đang xử lý, thiếu bằng chứng với trang không khớp bộ lọc. Preview không cấp quyền đọc nội dung chỉ vì tệp xuất hiện trong danh sách.

QA xác nhận workbook có tiêu đề tiếng Việt và cột đổi thứ tự vẫn giữ dòng Excel và byte tệp gốc. Job chuẩn hóa đã công bố trả đúng giá trị trước/sau và liên kết hai dòng cách ly về dòng 31, 36. Khi không có snapshot chuẩn hóa gắn chắc chắn với job, API chỉ trả trạng thái hoặc báo cáo đã có. Trạng thái thêm mới và cập nhật bảng nghiệp vụ thuộc biên nhận đồng bộ khác. API so sánh đầy đủ mọi thay đổi và trạng thái xác minh vẫn cần bằng chứng bổ sung.

## 7. Academic Results Aggregation APIs (Cần bổ sung cho `/staff/academic/grades`)

| STT | Chức năng cần hỗ trợ | API hiện tại | API còn thiếu | Permission | Mức độ ưu tiên |
| --- | --- | --- | --- | --- | --- |
| 13 | **Tổng hợp kết quả theo từng sinh viên** | `/staff/business/academic/students` (không có số môn đăng ký / đạt / rớt / GPA) | `GET /api/v1/staff/academic/results/students?semester_code=&faculty_code=&search=&limit=&offset=` trả về `registered_count`, `graded_count`, `passed_count`, `failed_count`, `ungraded_count` | `ACADEMIC_STAFF` | Cao |
| 14 | **Tổng hợp kết quả theo từng lớp học phần** | `/staff/business/academic/classes` (không có sĩ số / số SV đạt / rớt / tiến độ) | `GET /api/v1/staff/academic/results/classes?semester_code=&search=&limit=&offset=` trả về `enrolled_count`, `graded_count`, `passed_count`, `failed_count`, `progress_pct` | `ACADEMIC_STAFF` | Cao |

## 8. Admissions Staff Dashboard Analytics APIs (Cần bổ sung cho `/staff` – Phòng Tuyển sinh)

### 8.1. Phân bổ hồ sơ & kết quả xét tuyển theo ngành
- **Nghiệp vụ cần hỗ trợ**: Trả lời "Ngành nào đang nhận nhiều hồ sơ?" và "Kết quả xét tuyển theo từng ngành như thế nào?" trên Dashboard Phòng Tuyển sinh.
- **API hiện có**: `GET /staff/dashboard?domain=admissions` mới trả `metrics` tổng hợp và `charts` cơ bản (chưa đảm bảo có phân bổ theo ngành và kết quả theo ngành). `GET /staff/business/admissions/applications` phân trang tối đa 100 dòng, không aggregate toàn hệ thống.
- **Dữ liệu còn thiếu**: Số lượng hồ sơ xét tuyển, trúng tuyển, không trúng tuyển, chưa có kết quả cuối theo từng ngành đào tạo.
- **Endpoint đề xuất**: `GET /api/v1/staff/admissions/analytics/by-major` (hoặc bổ sung trực tiếp vào `charts[]` của `GET /api/v1/staff/dashboard?domain=admissions`).
- **Bộ lọc**: `dataset_id`, `year_label`, `intake_code`, `major_code`, `admission_method_code`.
- **Response schema**:
  ```json
  {
    "items": [
      {
        "major_code": "CNTT",
        "major_name": "Công nghệ thông tin",
        "applications_count": 120,
        "decided_count": 90,
        "accepted_count": 75,
        "rejected_count": 15,
        "pending_count": 30,
        "confirmed_count": 60
      }
    ]
  }
  ```
- **Quy tắc tính toán**: Đếm trên bảng hồ sơ xét tuyển (`admissions_applications`) theo đúng phạm vi bộ lọc đang chọn; tách biệt số `applications_count` (hồ sơ) và `confirmed_count` (thí sinh xác nhận nhập học); không coi `pending` (`APPLIED`) là `rejected`.
- **Mức độ ưu tiên**: Cao.

### 8.2. Phân bổ hồ sơ theo phương thức xét tuyển
- **Nghiệp vụ cần hỗ trợ**: Trả lời "Phương thức xét tuyển nào được sử dụng nhiều?".
- **API hiện có**: `GET /staff/dashboard?domain=admissions`, `GET /staff/business/admissions/methods`.
- **Dữ liệu còn thiếu**: Thống kê số lượng và tỷ trọng hồ sơ xét tuyển theo từng phương thức xét tuyển.
- **Endpoint đề xuất**: `GET /api/v1/staff/admissions/analytics/by-method` (hoặc bổ sung vào `charts[]` của `/staff/dashboard?domain=admissions`).
- **Bộ lọc**: `dataset_id`, `year_label`, `intake_code`, `major_code`, `admission_method_code`.
- **Response schema**:
  ```json
  {
    "items": [
      {
        "method_code": "HB",
        "method_name": "Xét học bạ THPT",
        "applications_count": 85,
        "share_pct": 42.5
      }
    ]
  }
  ```
- **Quy tắc tính toán**: Nhóm theo `admission_method_id` / `method_code` trên hồ sơ xét tuyển hợp lệ thuộc phạm vi bộ lọc; `share_pct = null` nếu tổng mẫu số bằng `0`.
- **Mức độ ưu tiên**: Cao.

### 8.3. Xu hướng hồ sơ đăng ký theo thời gian
- **Nghiệp vụ cần hỗ trợ**: Theo dõi diễn biến tiếp nhận hồ sơ đăng ký xét tuyển theo ngày/tuần/tháng.
- **API hiện có**: Chưa có API time-series cho tuyển sinh.
- **Dữ liệu còn thiếu**: Chuỗi thời gian số hồ sơ đăng ký mới theo `registration_date` / `applied_at` thực tế.
- **Endpoint đề xuất**: `GET /api/v1/staff/admissions/analytics/registration-trend?granularity=month`
- **Bộ lọc**: `dataset_id`, `year_label`, `intake_code`, `major_code`, `admission_method_code`, `granularity` (`day` | `week` | `month`).
- **Response schema**:
  ```json
  {
    "granularity": "month",
    "points": [
      { "period": "2026-04", "label": "Tháng 4", "applications_count": 25 }
    ]
  }
  ```
- **Quy tắc tính toán**: Bắt buộc nhóm theo ngày đăng ký xét tuyển nghiệp vụ (`applied_at` / `registration_date`), **không** dùng `uploaded_at` của file import. Bỏ qua hoặc tách riêng bản ghi thiếu ngày đăng ký hợp lệ.
- **Mức độ ưu tiên**: Trung bình.

### 8.4. Tiến độ hoàn thành chỉ tiêu tuyển sinh
- **Nghiệp vụ cần hỗ trợ**: So sánh số trúng tuyển / xác nhận nhập học với chỉ tiêu tuyển sinh theo ngành và đợt.
- **API hiện có**: Chưa có entity hoặc API chỉ tiêu tuyển sinh (`admission_quotas`) cho Staff.
- **Dữ liệu còn thiếu**: Chỉ tiêu tuyển sinh theo `year_label`, `intake_code`, `major_code`, và số thí sinh xác nhận nhập học so với chỉ tiêu.
- **Endpoint đề xuất**: `GET /api/v1/staff/admissions/analytics/quota-progress`
- **Bộ lọc**: `dataset_id`, `year_label`, `intake_code`, `major_code`.
- **Response schema**:
  ```json
  {
    "items": [
      {
        "major_code": "KTPM",
        "major_name": "Kỹ thuật phần mềm",
        "quota": 150,
        "accepted_count": 140,
        "confirmed_count": 112,
        "fulfillment_pct": 74.67
      }
    ]
  }
  ```
- **Quy tắc tính toán**: `fulfillment_pct = confirmed_count / quota * 100` (chỉ tính khi `quota > 0`; trả `null` nếu chưa thiết lập chỉ tiêu).
- **Mức độ ưu tiên**: Trung bình.

### 8.5. Bộ lọc toàn cục đồng nhất & trạng thái hoàn tất nhập học
- **Nghiệp vụ cần hỗ trợ**: Đảm bảo tất cả 4 KPI chính, `Tiến độ xét tuyển` (bao gồm bước `Hoàn tất nhập học`), và biểu đồ áp dụng đồng nhất 4 bộ lọc (`Năm tuyển sinh`, `Đợt tuyển sinh`, `Ngành đào tạo`, `Phương thức xét tuyển`).
- **API hiện có**: `GET /staff/dashboard?domain=admissions` trả `filters[]` và `metrics[]` tùy theo cấu hình hiện tại.
- **Dữ liệu còn thiếu**: Đảm bảo `filters[]` trả đủ 4 bộ lọc nghiệp vụ khi có dữ liệu và `metrics[]` trả thêm `completed_enrollment` (`Hoàn tất nhập học`) nếu phân biệt được giữa `Đã xác nhận nhập học` và `Đã nhập học chính thức`.
- **Endpoint đề xuất**: Mở rộng trực tiếp `GET /api/v1/staff/dashboard?domain=admissions`.
- **Bộ lọc**: `year_label`, `intake_code`, `major_code`, `admission_method_code`.
- **Response schema**: Theo schema `StaffDashboard` hiện hành (`filters[]`, `metrics[]`, `charts[]`, `checks[]`).
- **Quy tắc tính toán**: Mỗi metric không hỗ trợ bộ lọc nào phải trả `state = "NOT_APPLICABLE"` thay vì trả số sai phạm vi; phân biệt rõ đơn vị `thí sinh` và `hồ sơ`.
- **Mức độ ưu tiên**: Cao.
