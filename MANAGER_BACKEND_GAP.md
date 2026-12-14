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
