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

## 8. Admissions Staff Dashboard – Đối chiếu Backend Thực Tế (`/staff` – Phòng Tuyển sinh)

### 8.1. Phần đã được Backend hỗ trợ (Không cần xây dựng lại)
- `GET /staff/dashboard?domain=admissions` đã trả về `filters`, `metrics`, `charts` (bao gồm tổng hợp số lượng hồ sơ theo ngành và theo phương thức xét tuyển khi có dữ liệu) và `checks`.
- `GET /staff/files/admissions`, `GET /data-quality-issues` và `GET /staff/business/admissions/*` đáp ứng đầy đủ công việc cần xử lý, tra cứu hồ sơ và lịch sử nhập liệu.

### 8.2. Các phần thực sự còn thiếu (Bổ sung mở rộng nếu cần)

| STT | Nghiệp vụ còn thiếu | API hiện tại | Phần còn thiếu | Mức độ ưu tiên |
| --- | --- | --- | --- | --- |
| 1 | **Kết quả xét tuyển theo từng ngành** | `GET /staff/dashboard?domain=admissions` mới tổng hợp số hồ sơ theo ngành | Bổ sung breakdown `decided_count`, `accepted_count`, `rejected_count`, `pending_count`, `confirmed_count` theo từng ngành (tránh coi hồ sơ chờ kết quả là không trúng tuyển) | Cao |
| 2 | **Tỷ trọng theo phương thức xét tuyển** | `GET /staff/dashboard?domain=admissions` trả số lượng theo phương thức | Bổ sung `share_pct` (tỷ trọng % trên tổng hồ sơ hợp lệ trong phạm vi lọc; trả `null` nếu mẫu số = 0) | Trung bình |
| 3 | **Tổng hợp xu hướng theo `application_date`** | Chưa có chuỗi thời gian theo ngày đăng ký | Endpoint/series nhóm theo `application_date` thực tế (không dùng `uploaded_at` của file import) | Trung bình |
| 4 | **Nguồn chỉ tiêu tuyển sinh** | Chưa có bảng/API chỉ tiêu tuyển sinh cho Staff | Dữ liệu `quota` theo năm/đợt/ngành để so sánh tiến độ hoàn thành chỉ tiêu | Trung bình |
| 5 | **Mô hình đợt tuyển sinh (nếu cần)** | Bộ lọc hiện phụ thuộc dữ liệu năm/trạng thái | Bổ sung entity/filter đợt tuyển sinh (`intake_code`) đồng nhất giữa KPI và biểu đồ nếu quy chế tách nhiều đợt | Thấp |
| 6 | **Định nghĩa hoàn tất nhập học** | `confirmed_count` hiện đếm số **hồ sơ** đã xác nhận nhập học | Tách biệt rõ `confirmed_count` (hồ sơ xác nhận) với chỉ số hoàn tất nhập học chính thức (`completed_enrollment`) và số thí sinh duy nhất (`DISTINCT applicant_id`) nếu nghiệp vụ yêu cầu | Cao |

## 9. Admissions Business Workspace – Khái niệm Năm / Khóa & API Gaps

### 9.1. Rà soát sự dùng chung thuộc tính `year_label`
- **Thực trạng Backend**: Trong `unilake-be` và các endpoint `/staff/business/admissions/*`, thuộc tính `year_label` đang được dùng chung cho **Năm tuyển sinh** (ví dụ `2026–2027`), đôi khi đồng thời đại diện cho **Khóa tuyển sinh** (`K26` / `2026`), trong khi domain Đào tạo (`/staff/business/academic/*`) sử dụng `academic_year` (năm học) và `admission_year` (khóa sinh viên).
- **Rủi ro nghiệp vụ**: Một năm tuyển sinh (`2026–2027`) có thể tương ứng nhiều đợt tuyển sinh hoặc khác với năm học đào tạo của học phần; nếu gộp chung vào `year_label` sẽ dễ nhầm lẫn khi đối chiếu giữa Tuyển sinh và Đào tạo.
- **Đề xuất Backend**: Chuẩn hóa tách biệt trường `admission_year_label` (năm tuyển sinh), `intake_code` (đợt tuyển sinh) và `cohort_year` (khóa tuyển sinh) ở tầng API contract, giữ `year_label` làm alias tương thích ngược. Không tự thay đổi schema tại Frontend.

### 9.2. Thống kê & Lọc trạng thái trong Danh mục tuyển sinh
- **Năm tuyển sinh (`GET /staff/business/admissions/years`)**: Chưa có tham số lọc `status_code` server-side và chưa trả sẵn số liệu tổng hợp theo năm (`applicants_count`, `applications_count`, `accepted_count`, `confirmed_count`). Hiện Frontend đang phải gọi `GET /staff/dashboard?domain=admissions&year_label=...` để lấy số liệu khi mở chi tiết năm.
- **Phương thức xét tuyển (`GET /staff/business/admissions/methods`)**: Chưa trả sẵn `applications_count` và `status_code` trên từng phương thức; Frontend chỉ hiển thị `Số hồ sơ` khi có từ field API hoặc tổng hợp được trọn bộ khi tổng hồ sơ `<= 100`.

## 10. HR Staff Business Workspace – Backend Gap Analysis (`/staff/hr/*`)

| STT | Nghiệp vụ | API hiện tại | Dữ liệu / Chức năng còn thiếu | Endpoint đề xuất | Mức độ ưu tiên |
| --- | --- | --- | --- | --- | --- |
| 1 | **Employee–Lecturer relationship** | `/staff/business/hr/employees` và `/staff/business/hr/lecturers` | Đảm bảo mỗi bản ghi lecturer trả về `employee_id`, `employee_code`, `academic_rank`, `specialization`, `faculty_name` thống nhất với hồ sơ nhân viên | Mở rộng response `/staff/business/hr/lecturers` & `/employees/{id}` | Cao |
| 2 | **Employee detail** | `GET /staff/business/hr/employees/{id}` | Bổ sung đầy đủ `department_name`, `position_name`, `hire_date`, `date_of_birth`, `gender`, `work_email` ngay trên danh sách & chi tiết (tránh phải gọi N+1) | Mở rộng `/staff/business/hr/employees` & `/employees/{id}` | Cao |
| 3 | **Organizational structure** | Mới có `/staff/business/hr/positions` và filter `department_code` trên `/staff/dashboard?domain=hr` | Chưa có endpoint danh mục đơn vị/phòng ban/khoa (`/staff/business/hr/departments`) có `unit_type` (Khoa / Phòng ban) và quan hệ cha–con (`parent_department_id`) | `GET /api/v1/staff/business/hr/departments` | Cao |
| 4 | **Position assignments & Employment history** | `/staff/business/hr/assignments` & `/employees/{id}/relations/assignments` | Chưa có lịch sử quá trình công tác riêng (`employment-history`) và chưa tách rõ lịch sử thay đổi chức vụ/đơn vị theo thời gian | `GET /api/v1/staff/business/hr/employees/{id}/relations/employment-history` | Trung bình |
| 5 | **Qualification history** | `/staff/business/hr/employee-qualifications` & `/employees/{id}/relations/employee-qualifications` | Hỗ trợ đầy đủ nhiều văn bằng/chứng chỉ trên một nhân sự kèm `graduation_year`, `institution`, `specialization` | Mở rộng `/staff/business/hr/employee-qualifications` | Trung bình |
| 6 | **Cross-domain teaching information** | `/staff/business/academic/teaching` (thuộc domain `academic`) | `HR_STAFF` không có quyền truy cập domain `academic`; cần relation `teaching` trên `/employees/{id}/relations/teaching` (chỉ đọc) nếu chính sách cho phép | `GET /api/v1/staff/business/hr/employees/{id}/relations/teaching` | Thấp |
| 7 | **Source lineage cho hồ sơ nhân sự** | Chưa có trên `/staff/business/hr/*` | Truy xuất `job_id`, tên tệp nguồn và dòng dữ liệu đã tạo/cập nhật từng hồ sơ nhân sự | `GET /api/v1/staff/business/hr/{entity}/{id}/provenance` | Trung bình |

### 9.3. Liên kết Sinh viên tại Nhập học Workspace
- **Xác nhận nhập học (`GET /staff/business/admissions/enrollment`)**: Chưa trả trường `student_code` liên kết với hồ sơ sinh viên bên Đào tạo và chưa có quy tắc phân biệt `Đã xác nhận nhập học` với `Hoàn tất nhập học chính thức`. Frontend chỉ hiển thị mã sinh viên khi API trả về dữ liệu liên kết thực tế.
