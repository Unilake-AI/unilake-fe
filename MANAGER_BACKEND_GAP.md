# MANAGER BACKEND GAP ANALYSIS (UPDATED AFTER FOUNDATION)

> Đối chiếu giữa **Department Manager Workspace** trên Frontend và **Department Manager Analytics Foundation** đã triển khai tại Backend (`Unilake-BE`).

## 1. APIs Đã Triển Khai & Tích Hợp Thành Công
- `GET /api/v1/manager/context`: Ngữ cảnh role, `domains`, `departments`, `default_domain`, `needs_department_configuration`.
- `GET /api/v1/manager/metrics/registry`: Danh sách định nghĩa chỉ số (`metric_key`, `business_label`, `business_definition`, `counting_unit`, `unit_label`, `supported_filters`, `availability_status`).
- `GET /api/v1/manager/dashboard`: Dashboard & phân tích phòng ban (`academic`, `admissions`, `hr`), hỗ trợ filter động và trả về `metrics[]` + `charts[]` với `metric_key` / `chart_id` ổn định.
- `GET /api/v1/manager/quality/datasets`: Tổng hợp chất lượng theo từng dataset, phân biệt `VERIFIED` với `GOLD_UPDATED`.
- `GET /api/v1/manager/ingestion`: Giám sát hoạt động nhập liệu chỉ đọc theo phòng ban (tìm kiếm, lọc trạng thái, phân trang).
- Tái sử dụng: `GET /manager/issues`, `/issues/stats`, `/issues/{id}`, `GET /manager/reports/{domain}/{code}`, `GET /pipeline/profiles/review-queue`, `GET /manager/ai-capabilities`, `POST /nlq/ask`.

## 2. Các phần thực sự còn thiếu / Ngoài phạm vi (Out of Scope)

| Phòng ban | Nghiệp vụ còn thiếu | Hiện trạng Backend (`metric_registry.py` / `router.py`) | Mức độ ưu tiên |
| --- | --- | --- | --- |
| **Academic** | Điểm trung bình tích lũy (`gpa`) & tín chỉ tích lũy | Trả `UNSUPPORTED_API` do chưa có quy chế tính GPA chính thức | Trung bình |
| **Academic** | Thống kê Chương trình đào tạo (số khung, số học phần, tổng tín chỉ theo ngành) | `/manager/dashboard` mới có `students_by_major` và `students_by_cohort` | Trung bình |
| **Admissions** | Chỉ tiêu tuyển sinh (`admission_quota`) & Đợt tuyển sinh (`intake_code`) | `admission_quota` trả `UNSUPPORTED_API` do thiếu nguồn dữ liệu chính thức | Trung bình |
| **Admissions** | Trạng thái hoàn tất nhập học tách biệt với `CONFIRMED` | `confirmed_count` mới đếm hồ sơ `CONFIRMED`, không suy diễn hoàn tất nhập học | Cao |
| **HR** | Xếp hạng trình độ cao nhất & lịch sử biến động nhân sự | Chưa có bảng quy tắc xếp hạng văn bằng và chưa có nguồn lịch sử biến động | Thấp |
| **Common** | AI Executor (`POST /nlq/ask`) | Trả `503 NLQ_UNAVAILABLE` khi chưa cấu hình/triển khai bộ thực thi có kiểm soát phạm vi | Trung bình |

---

## 3. Academic Teaching Analytics Gaps (`/manager/academic/teaching`)

Đối chiếu `GET /api/v1/manager/dashboard` (`app/repositories/manager_analytics_repo.py` và `app/modules/manager/analytics_schemas.py`): hiện tại Academic Dashboard mới trả về `total_classes`, `total_enrollments`, `enrolled_students_in_period` và 1 chart giảng dạy là `classes_by_semester`. Các chiều phân tích sau chưa được Backend cung cấp:

| Nghiệp vụ còn thiếu | API hiện tại | Trường / dữ liệu còn thiếu | Quy tắc nghiệp vụ | Endpoint / Extension đề xuất | Mức độ ưu tiên |
| --- | --- | --- | --- | --- | --- |
| **Lớp học phần & lượt đăng ký theo khoa** (`Sections by faculty`) | `GET /api/v1/manager/dashboard?domain=academic` (mới có `classes_by_semester`) | `sections_by_faculty`, `enrollments_by_faculty`, `avg_class_size_by_faculty` | Liên kết lớp học phần với khoa quản lý học phần; sĩ số trung bình = `enrollments / sections` (trả `null` nếu `sections = 0`) | Mở rộng `charts[]` trên `GET /api/v1/manager/dashboard?domain=academic` hoặc `GET /api/v1/manager/academic/teaching/summary` | Cao |
| **Lượt đăng ký theo học phần** (`Enrollment by course`) | `GET /api/v1/manager/dashboard?domain=academic` | `course_code`, `course_name`, `section_count`, `enrollment_count`, `unique_students` | Chỉ tính lượt đăng ký hợp lệ (loại bỏ hủy/rút nếu quy chế quy định), áp dụng đủ bộ lọc `academic_year`, `semester_code`, `faculty_code`, `course_code` | Thêm chart `enrollments_by_course` vào `GET /api/v1/manager/dashboard` hoặc `GET /api/v1/manager/academic/teaching/courses` | Cao |
| **Phân bố sĩ số lớp học phần** (`Class size distribution`) | `GET /api/v1/manager/dashboard?domain=academic` | Các nhóm sĩ số (`1-10`, `11-20`, `21-30`, `>30` hoặc bucket cấu hình) và số lớp tương ứng | Nhóm theo số lượt đăng ký hợp lệ của từng lớp học phần trong phạm vi bộ lọc | Thêm chart `class_size_distribution` vào `GET /api/v1/manager/dashboard` | Trung bình |
| **Phân tích phân bổ giảng viên** (`Lecturer assignment analytics`) | `GET /api/v1/manager/dashboard?domain=academic` | `assigned_lecturers_count`, `classes_by_lecturer`, `classes_by_faculty`, `assigned_enrollments_count` | Phân biệt số giảng viên duy nhất với số lượt phân công; không tự suy diễn khối lượng giờ giảng hoặc đánh giá quá tải | `GET /api/v1/manager/academic/teaching/lecturers` hoặc mở rộng `charts[]` (`classes_by_lecturer`) | Cao |
| **Danh sách lớp học phần read-only & drill-down** (`Read-only section drill-down`) | Chưa có endpoint Manager (`Staff` endpoint bị chặn RBAC) | `class_code`, `course_name`, `faculty_name`, `lecturer_name`, `enrolled_count`, `max_capacity`, `semester_label`, `class_status` | Read-only cho `ACADEMIC_MANAGER`; hỗ trợ tìm kiếm, lọc theo khoa/học phần/giảng viên/trạng thái phân công, sắp xếp và phân trang server-side | `GET /api/v1/manager/academic/teaching/sections` | Cao |
| **Lớp học phần chưa phân công giảng viên** (`Unassigned sections`) | Chưa có | `unassigned_sections_count` và flag lọc `unassigned_only=true` trên danh sách lớp | Đếm các lớp học phần trong kỳ đang mở nhưng chưa có bản ghi phân công giảng viên hợp lệ | Thêm metric `unassigned_sections` vào `metrics` và hỗ trợ `unassigned_only` tại endpoint danh sách lớp | Trung bình |

---

## 4. Academic Student Scale Analytics Gaps (`/manager/academic/scale`)

Đối chiếu `GET /api/v1/manager/dashboard?domain=academic` (`app/repositories/manager_analytics_repo.py`): hiện tại Backend đã cung cấp `unique_students`, `active_students`, `enrolled_students_in_period` và 3 chart `students_by_faculty`, `students_by_major`, `students_by_cohort`. Các chiều phân tích sau chưa được Backend cung cấp:

| Nghiệp vụ còn thiếu | API hiện tại | Trường / dữ liệu còn thiếu | Quy tắc nghiệp vụ | Endpoint / Extension đề xuất | Mức độ ưu tiên |
| --- | --- | --- | --- | --- | --- |
| **Phân bổ theo trạng thái học vụ** (`Student status distribution`) | `GET /api/v1/manager/dashboard?domain=academic` (mới có `active_students`) | `students_by_status` (đang học, bảo lưu, thôi học, tốt nghiệp…) | Phân biệt trạng thái hồ sơ sinh viên thực tế, không suy diễn khi thiếu dữ liệu | Thêm chart `students_by_status` vào `GET /api/v1/manager/dashboard?domain=academic` | Trung bình |
| **Sinh viên đang học theo khoa và ngành** (`Active students by faculty and major`) | `students_by_faculty`, `students_by_major` (mới đếm tổng sinh viên duy nhất) | `extra.active_students` trên từng khoa/ngành | Đếm `DISTINCT student_id` có trạng thái `ACTIVE` theo khoa/ngành trong phạm vi bộ lọc | Bổ sung `extra.active_students` vào `students_by_faculty` và `students_by_major` | Cao |
| **Sinh viên đăng ký trong kỳ theo khoa và ngành** (`Enrolled students by faculty and major`) | `students_by_faculty`, `students_by_major` | `extra.enrolled_students_in_period` theo khoa/ngành | Đếm `DISTINCT student_id` có đăng ký học phần hợp lệ trong kỳ lọc (`academic_year`, `semester_code`) | Bổ sung `extra.enrolled_students` hoặc endpoint `GET /api/v1/manager/academic/scale/breakdown` | Cao |
| **Quy mô theo lớp sinh hoạt** (`Student scale by administrative class`) | Chưa có | `class_code`, `class_name`, `faculty_name`, `major_name`, `year_label`, `student_count` | Chỉ đọc theo phạm vi `ACADEMIC_MANAGER`, không dùng Staff endpoint | `GET /api/v1/manager/academic/scale/admin-classes` | Trung bình |
| **Biến động quy mô sinh viên theo lịch sử** (`Historical student scale`) | Chưa có | Chuỗi thời gian số sinh viên theo năm học / kỳ tuyển sinh | Chỉ tổng hợp từ dữ liệu lịch sử thực tế, không nội suy từ trạng thái hiện tại | `GET /api/v1/manager/academic/scale/history` | Thấp |
| **Drill-down danh sách sinh viên chỉ đọc** (`Authorized drill-down`) | Chưa có | Danh sách sinh viên read-only lọc theo `faculty_code`, `major_code`, `year_label`, `admin_class_code` | Chỉ trả về các trường được phân quyền cho `ACADEMIC_MANAGER`, phân trang server-side | `GET /api/v1/manager/academic/scale/students` | Trung bình |

---

## 5. Academic Manager Overview Dashboard Contracts (`/manager`)

### 5.1. Mapping hiện trạng giữa Dashboard Cards & API Backend

| Component | Nghiệp vụ | API đang dùng | Metric Key / Chart ID | Đã có | Còn thiếu | Điều kiện hiển thị |
| --- | --- | --- | --- | --- | --- | --- |
| `KPI 01` | Sinh viên đang học | `GET /api/v1/manager/dashboard?domain=academic` | `active_students`, `unique_students` | Có `value`, `unit_label`, `supported_filters`, `availability_status` | So sánh kỳ trước (`previous_delta`) | `availability_status === 'AVAILABLE'` |
| `KPI 02` | Chương trình đào tạo | `GET /api/v1/manager/dashboard?domain=academic` & `/metrics/registry` | `total_programs` / `programs_count` | Có thể có hoặc trả `UNSUPPORTED_API` tùy `metric_registry.py` | Metric `total_programs` đếm từ bảng `programs` (không đếm học phần) | `availability_status === 'AVAILABLE'` |
| `KPI 03` | Lớp học phần | `GET /api/v1/manager/dashboard?domain=academic` | `total_classes` | Có `value`, `supported_filters` | — | `availability_status === 'AVAILABLE'` |
| `KPI 04` | Tỷ lệ học phần đạt | `GET /api/v1/manager/dashboard?domain=academic` | `pass_rate` | Có `value`, `availability_status` | Tử số/mẫu số nhất quán khi `passed_enrollments`/`failed_enrollments` không cùng filter | `availability_status === 'AVAILABLE'` (mẫu số = lượt đã xác định đạt/không đạt) |
| `KPI 05` | Tiến độ cập nhật kết quả | `GET /api/v1/manager/dashboard?domain=academic` | `grade_completion_rate` | Có `value`, `availability_status` | `graded_enrollments` đi kèm nếu cần hiển thị phân số | `availability_status === 'AVAILABLE'` |
| `Card 01` | Cơ cấu sinh viên theo khoa | `GET /api/v1/manager/dashboard?domain=academic` | `students_by_faculty` | Có `items[{key, label, value}]` | — | `items.length > 0` (Top 4 + `Khác` nếu > 5 khoa) |
| `Card 02` | Xu hướng quy mô đào tạo | `GET /api/v1/manager/dashboard?domain=academic` | `students_scale_history` | Chưa có | Chuỗi thời gian nhiều kỳ/năm học thực tế | Chỉ vẽ khi `items.length >= 2` |
| `Card 03` | Chỉ số trọng tâm | `GET /api/v1/manager/dashboard?domain=academic` | `active_students`, `pass_rate`, `grade_completion_rate`, `lecturer_assignment_rate` | Có 3 chỉ số đầu | `lecturer_assignment_rate` / `assigned_classes` | Hiển thị từng thanh theo `availability_status` |
| `Card 04` | Tỷ lệ học phần đạt theo ngành | `GET /api/v1/manager/dashboard?domain=academic` | `pass_rate_by_major` | Chưa có | `items[{key, label, value, extra: {passed_count, failed_count, graded_count}}]` | `items.length > 0` |
| `Card 05` | Vấn đề cần quan tâm | `/manager/dashboard`, `/manager/academic/teaching/sections?unassigned_only=true&limit=1`, `/manager/issues/stats`, `/manager/quality/datasets` | `ungraded_enrollments`, `unassigned_sections`, `students_missing_required_info` | Có `ungraded_enrollments`, `unassigned_sections`, `issues/stats`, `quality/datasets` | `students_missing_required_info` | Hiển thị thực tế theo từng nguồn |
| `Card 06` | So sánh kết quả đào tạo theo khoa | `GET /api/v1/manager/dashboard?domain=academic` | `faculty_performance_comparison` | Chưa có | `items[{label, value, extra: {pass_rate, completion_rate, graded_count, previous_delta}}]` | `items.length > 0` (tối đa 5 khoa) |
| `Card 07` | Tình hình tổ chức giảng dạy | `/manager/dashboard`, `/manager/academic/teaching/sections?unassigned_only=true&limit=1` | `total_classes`, `total_enrollments`, `enrolled_students_in_period`, `assigned_classes` | Có 3 chỉ số đầu + `unassigned_only` | `assigned_classes` chuẩn hóa trong `metrics[]` | Sĩ số TB chỉ tính khi cùng `supported_filters` |

### 5.2. Đề xuất mở rộng API Contract cho Academic Manager Overview
1. **`students_scale_history` (trong `charts[]` của `GET /api/v1/manager/dashboard?domain=academic`)** *(Ưu tiên: Trung bình)*:
   - `items`: `[{ "key": "2024-2025", "label": "2024-2025", "value": 4200 }]` sắp xếp theo thứ tự thời gian; chỉ tổng hợp từ dữ liệu lịch sử thực tế.
2. **`pass_rate_by_major` (trong `charts[]`)** *(Ưu tiên: Cao)*:
   - Áp dụng bộ lọc `academic_year`, `semester_code`, `faculty_code`, `major_code`.
   - `items`: `[{ "key": "CNTT", "label": "Công nghệ thông tin", "value": 88.5, "extra": { "passed_count": 354, "failed_count": 46, "graded_count": 400 } }]`.
   - Quy tắc: `value = passed_count / (passed_count + failed_count) * 100`, không tính lượt chưa có điểm là không đạt.
3. **`faculty_performance_comparison` (trong `charts[]`)** *(Ưu tiên: Cao)*:
   - Áp dụng bộ lọc `academic_year`, `semester_code`, `faculty_code`.
   - `items`: `[{ "key": "CNTT", "label": "Khoa CNTT", "value": 89.2, "extra": { "pass_rate": 89.2, "completion_rate": 95.0, "graded_count": 1200, "previous_delta": 1.4 } }]`.
4. **`total_programs`, `lecturer_assignment_rate`, `students_missing_required_info` (trong `metrics[]`)** *(Ưu tiên: Trung bình)*:
   - `total_programs`: đếm `COUNT(DISTINCT program_code)` trong bảng chương trình đào tạo (`unit_label: "chương trình"`).
   - `lecturer_assignment_rate`: tỷ lệ lớp học phần đã có phân công giảng viên hợp lệ trên tổng lớp cần phân công trong kỳ lọc.
   - `students_missing_required_info`: đếm số hồ sơ sinh viên thiếu trường bắt buộc theo quy chế.
