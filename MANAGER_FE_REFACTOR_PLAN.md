# MANAGER FRONTEND REFACTOR PLAN – UNILAKE AI

> Kế hoạch tái cấu trúc Frontend **Manager Workspace** thành nền tảng **Department-scoped Business Analytics & Data Supervision**, tách biệt hoàn toàn với Staff Workspace, dựa trên hiện trạng code tại `src/app/manager/*`, `src/views/manager/*`, `src/config/menu.ts`, và `src/components/layout/`.

---

## 1. Cấu trúc Route đề xuất

### 1.1. Routes dùng chung cho cả 3 Manager (Department-scoped)
- `/manager`: **Tổng quan phòng ban** (render Dashboard chuyên biệt theo `domain`: Academic / Admissions / HR).
- `/manager/issues` & `/manager/quality-issues/[issueId]`: **Công việc cần xử lý** (theo dõi yêu cầu sửa dữ liệu `ASSIGNED`, `PENDING_VERIFICATION`, `VERIFIED`).
- `/manager/ask`: **Hỏi AI** (kèm tab Lịch sử hỏi đáp; chuyển hướng `/manager/history` về `/manager/ask?tab=history`).
- `/manager/quality`: **Chất lượng dữ liệu** (giám sát độ sạch dataset, tỷ lệ bản ghi cách ly).
- `/manager/ingestion`: **Hoạt động nhập liệu** (theo dõi tiến độ các đợt nạp của Staff trong phòng ban).
- `/manager/reports`: **Báo cáo** (`ReportCenterView` — xem trước và xuất PDF/Excel).
- `/manager/review-queue` (có điều kiện): **Phê duyệt quy tắc** (`ManagerApprovalsView`, chỉ hiển thị khi có `grant` hợp lệ).

### 1.2. Routes Phân tích nghiệp vụ theo từng phòng ban
- **Academic Manager (`ACADEMIC_MANAGER`)**:
  - `/manager/academic/scale`: Quy mô đào tạo (sinh viên theo khoa, ngành, khóa).
  - `/manager/academic/curriculum`: Chương trình đào tạo.
  - `/manager/academic/teaching`: Tổ chức giảng dạy & quy mô lớp học phần.
  - `/manager/academic/grades`: Kết quả học tập (tỷ lệ đạt/không đạt, tiến độ nhập điểm).
- **Admissions Manager (`ADMISSIONS_MANAGER`)**:
  - `/manager/admissions/overview`: Quy mô & Xu hướng đăng ký theo `application_date`, so sánh các năm.
  - `/manager/admissions/majors`: Phân tích hồ sơ & kết quả theo ngành.
  - `/manager/admissions/methods`: Phân tích theo phương thức xét tuyển.
  - `/manager/admissions/outcomes`: Kết quả xét tuyển & Tỷ lệ xác nhận nhập học.
- **HR Manager (`HR_MANAGER`)**:
  - `/manager/hr/structure`: Cơ cấu nhân sự theo đơn vị/phòng ban.
  - `/manager/hr/lecturers`: Đội ngũ giảng viên theo khoa, học hàm, học vị.
  - `/manager/hr/qualifications`: Phân tích trình độ chuyên môn.
  - `/manager/hr/assignments`: Phân công nhân sự & biến động nhân sự.

### 1.3. Routes cũ cần gỡ khỏi Sidebar / Redirect an toàn
- `/manager/records`, `/manager/files`, `/manager/work`, `/manager/catalog`: Không còn là menu Staff copy; chuyển `/manager/files` → `/manager/ingestion`, `/manager/work` → `/manager/issues`, `/manager/catalog` → `/manager/quality`, `/manager/records` → `/manager` (hoặc route phân tích tương ứng).

---

## 2. Components có thể tái sử dụng

| Component hiện có | Vị trí | Cách tái sử dụng |
| --- | --- | --- |
| `ManagerGate` | `src/views/manager/report-parts.tsx` | Giữ nguyên làm gate kiểm tra `GET /manager/context` và `needs_department_configuration`. |
| `PageHeader`, `Card`, `Tag`, `EmptyState`, `ErrorState`, `LoadingState` | `src/components/page/page-parts.tsx` | Dùng thống nhất design system UniLake AI (`#BE123C` primary, compact enterprise UI). |
| `AnalyticsCharts` | `src/views/manager/analytics-charts.tsx` | Mở rộng hỗ trợ Horizontal Bar Chart, Donut Chart (hiển thị tỷ lệ trung tâm như `87,5% Tỷ lệ đạt`) và Line Chart xu hướng. |
| `ReportCenterView` | `src/views/manager/report-center-view.tsx` | Tái sử dụng trực tiếp cho route `/manager/reports`. |
| `ManagerApprovalsView` | `src/views/manager/approvals-view.tsx` | Giữ nguyên cho `/manager/review-queue` (chỉ hiện khi `grants.length > 0`). |
| `AskAiChat` & `ManagerAiView` | `src/views/manager/ai-view.tsx` | Giữ nguyên cho `/manager/ask`, bổ sung trạng thái rõ ràng khi `503 NLQ_UNAVAILABLE`. |
| `ManagerIssueDetailView` | `src/views/manager/issue-detail-view.tsx` | Tái sử dụng cho chi tiết yêu cầu sửa lỗi tại `/manager/quality-issues/[issueId]`. |

---

## 3. Các màn hình cần Refactor

1. **Manager Navigation (`src/config/menu.ts` & `src/components/layout/workspace-navigation.tsx`)**:
   - Tách `ROLE_MENUS.MANAGER` thành hàm `getManagerMenuGroups(role)` (tương tự `StaffWorkspaceLayout`) với 3 nhóm: `Không gian quản lý`, `Phân tích nghiệp vụ` (theo `ACADEMIC_MANAGER` / `ADMISSIONS_MANAGER` / `HR_MANAGER`), `Giám sát dữ liệu`.
   - Ẩn `Phê duyệt` nếu `grants.length === 0`.
2. **Manager Overview (`src/views/manager/reports-view.tsx`)**:
   - Tách thành 3 Dashboard chuyên biệt (`AcademicManagerDashboard`, `AdmissionsManagerDashboard`, `HrManagerDashboard`), loại bỏ kiểu liệt kê bảng thống kê kỹ thuật `gold.current_metrics` chung chung.
   - Bổ sung bộ lọc ngữ cảnh theo từng phòng ban (ví dụ `HK1 · 2026–2027` cho Đào tạo, `Năm tuyển sinh` cho Tuyển sinh, `Đơn vị` cho Nhân sự).
   - Bổ sung khối **`Vấn đề cần quan tâm`** với link điều hướng tới đúng màn hình phân tích hoặc chất lượng.
3. **Loại bỏ `ManagerWorkspaceView` copy Staff (`src/views/manager/workspace-view.tsx`)**:
   - Không tái sử dụng bảng vận hành `Workspace` của Staff cho Manager; thay bằng các màn hình giám sát read-only (`Chất lượng dữ liệu`, `Hoạt động nhập liệu`) và các trang `Phân tích nghiệp vụ`.

---

## 4. Thiết kế Dashboard theo từng phòng ban

### 4.1. Academic Manager Dashboard
- **Header**: `Tổng quan đào tạo` + bộ chọn học kỳ (`HK1 · 2026–2027`).
- **4 KPI Cards**: `Sinh viên đang học` (`người`), `Lớp học phần` (`lớp`), `Tỷ lệ học phần đạt` (`%`), `Tiến độ có kết quả` (`%`).
- **2 Biểu đồ cạnh nhau**:
  - `Sinh viên theo khoa` (Horizontal progress/bar chart màu đỏ `#BE123C`).
  - `Kết quả học tập` (Donut chart `Đạt` xanh lá / `Không đạt` đỏ, hiển thị tỷ lệ đạt ở tâm).
- **`Vấn đề cần quan tâm`**: Lớp học phần chưa cập nhật đủ điểm, ngành có tỷ lệ không đạt cần theo dõi, tệp dữ liệu cần hiệu chỉnh.

### 4.2. Admissions Manager Dashboard
- **Header**: `Tổng quan tuyển sinh` + bộ lọc `Năm tuyển sinh` / `Đợt tuyển sinh`.
- **4 KPI Cards**: `Thí sinh duy nhất` (`người`), `Tổng hồ sơ xét tuyển` (`hồ sơ`), `Tỷ lệ trúng tuyển` (`%`), `Tỷ lệ xác nhận nhập học` (`%`).
- **2 Biểu đồ cạnh nhau**: `Hồ sơ & kết quả theo ngành` + `Phân bổ theo phương thức xét tuyển`.
- **`Vấn đề cần quan tâm`**: Hồ sơ chưa có kết quả xét tuyển, hồ sơ trúng tuyển chưa xác nhận nhập học, tệp dữ liệu tuyển sinh cần hiệu chỉnh.

### 4.3. HR Manager Dashboard
- **Header**: `Tổng quan nhân sự` + bộ lọc `Đơn vị công tác`.
- **4 KPI Cards**: `Tổng nhân sự duy nhất` (`người`), `Nhân sự đang công tác` (`người`), `Đội ngũ giảng viên` (`người`), `Đơn vị công tác` (`đơn vị`).
- **2 Biểu đồ cạnh nhau**: `Nhân sự theo đơn vị` + `Phân bố học hàm / học vị giảng viên`.
- **`Vấn đề cần quan tâm`**: Nhân sự chưa có phân công đơn vị/chức vụ, hồ sơ giảng viên thiếu trình độ chuyên môn, tệp dữ liệu nhân sự cần hiệu chỉnh.

---

## 5. Trạng thái triển khai

- **Đã hoàn thành trên Frontend**:
  - Sidebar 3 nhóm ngang cấp theo từng role (`ManagerWorkspaceLayout`) tại `src/components/layout/manager-workspace-layout.tsx`, kiểm tra governance grant qua `API_ReviewQueue` và trạng thái AI qua `API_ManagerAiCapabilities`.
  - Tích hợp TypeScript & API client (`src/api/manager/analytics.ts`) và `MetricValue` / `ManagerKpiCard` (`src/views/manager/metric-value.tsx`) xử lý đủ 5 trạng thái (`AVAILABLE`, `NO_DATA`, `NOT_EVALUATED`, `UNSUPPORTED_API`, `UNPUBLISHED`).
  - Compact Manager Dashboard cho 3 phòng ban (`src/views/manager/manager-dashboard-view.tsx`) tại `/manager`.
  - Workspace Giám sát dữ liệu 2 tab (`Chất lượng dữ liệu` & `Hoạt động nhập liệu`) tại `/manager/supervision` (`src/views/manager/manager-supervision-view.tsx`).
  - 11 màn hình Phân tích nghiệp vụ theo phòng ban (`src/views/manager/manager-analytics-workspace.tsx`):
    - Academic: `/manager/academic/{scale,curriculum,teaching,grades}`
    - Admissions: `/manager/admissions/{analytics,results,enrollment}`
    - HR: `/manager/hr/{structure,lecturers,qualifications,assignments}`
  - Redirect các route cũ (`/manager/files` → `/manager/supervision?tab=ingestion`, `/manager/catalog` → `/manager/supervision?tab=quality`, `/manager/work` → `/manager/issues`, `/manager/records` → `/manager`).

---

## 6. Acceptance Criteria

1. Sidebar của `ACADEMIC_MANAGER`, `ADMISSIONS_MANAGER`, `HR_MANAGER` hiển thị đúng 3 nhóm (`Không gian quản lý`, `Phân tích nghiệp vụ` theo phòng ban, `Giám sát dữ liệu`), không còn các menu thao tác của Staff.
2. Manager **không** thấy nút nạp file, nút sửa dữ liệu trực tiếp hoặc công cụ vận hành pipeline.
3. Mỗi KPI và biểu đồ phân biệt rõ đơn vị đếm (`người` vs `hồ sơ` vs `lớp` vs `%`), không đếm trùng Employee/Lecturer, không tính KPI từ pagination, không giả định dữ liệu thiếu là `0`.
4. Các trạng thái `NO_DATA`, `PENDING`, `503 NLQ_UNAVAILABLE` và các chỉ số chưa có Backend API được hiển thị trung thực, không mock dữ liệu.
5. Toàn bộ phân quyền được xác thực qua Backend (`GET /manager/context` và API domain scope), không chỉ ẩn menu ở Frontend.
