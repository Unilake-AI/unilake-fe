# MANAGER BUSINESS ANALYSIS – UNILAKE AI

> Tài liệu phân tích nghiệp vụ và tái định nghĩa **Manager Workspace** theo hướng **Department-level Business Analytics, Data Supervision & Decision Support**, dựa trên hiện trạng source code thực tế (`src/config/roles.ts`, `src/config/menu.ts`, `src/api/manager/README.md`, `src/api/manager/*.ts`, `src/views/manager/*.tsx`).

---

## 1. Định nghĩa vai trò Manager & Ranh giới trách nhiệm

UniLake AI có 3 phòng ban nghiệp vụ độc lập, mỗi phòng có cặp vai trò `STAFF` và `MANAGER`:
- **Phòng Đào tạo (`academic` / `PDT`)**: `ACADEMIC_MANAGER`
- **Phòng Tuyển sinh (`admissions` / `PTS`)**: `ADMISSIONS_MANAGER`
- **Phòng Tổ chức Nhân sự (`hr` / `PNS`)**: `HR_MANAGER`

### Ma trận phân tách vai trò (Role Boundaries)

| Khía cạnh | Staff (`*_STAFF`) | Manager (`*_MANAGER`) | Data Admin (`DATA_ADMIN`) | System Admin (`ADMIN`) |
| --- | --- | --- | --- | --- |
| **Mục tiêu chính** | Vận hành dữ liệu nghiệp vụ, nạp file, sửa lỗi | Giám sát, phân tích nghiệp vụ & chất lượng dữ liệu phòng ban | Quản trị pipeline Bronze/Silver/Gold, quy tắc chất lượng, ánh xạ | Quản trị người dùng, RBAC, grants, cấu hình hệ thống |
| **Phạm vi dữ liệu** | Phòng ban / domain được gán | Chỉ trong phòng ban sở hữu (`department` + `domain` + dataset `ACTIVE`) | Toàn hệ thống Data Pipeline | Hệ thống / bảo mật |
| **Sửa dữ liệu / Chạy pipeline** | Nạp file, hiệu chỉnh bản ghi lỗi được giao | **Không** sửa trực tiếp dữ liệu nguồn, **không** chạy pipeline | Vận hành pipeline, duyệt/cấu hình kỹ thuật | **Không** sửa dữ liệu nghiệp vụ |
| **Duyệt quy tắc kỹ thuật** | Không | Chỉ duyệt khi được cấp grant governance hợp lệ (không mặc định) | Thiết kế & đề xuất Mapping Rules / Quality Rules | Cấp/thu hồi grant |

---

## 2. Business Use Cases cốt lõi của Manager

1. **Giám sát tổng quan phòng ban (`/manager`)**: Theo dõi các KPI chính của phòng ban, tiến độ hoàn thành dữ liệu theo kỳ/năm, các điểm nghẽn hoặc bất thường cần chú ý (`Vấn đề cần quan tâm`).
2. **Phân tích nghiệp vụ chuyên sâu theo phòng ban**: Khai thác biểu đồ/bảng tổng hợp theo chiều nghiệp vụ (khoa, ngành, học kỳ, phương thức xét tuyển, đơn vị công tác, học hàm/học vị) để hỗ trợ ra quyết định.
3. **Giám sát chất lượng dữ liệu & yêu cầu hiệu chỉnh**: Theo dõi `GET /manager/issues`, `GET /manager/issues/stats`, `GET /manager/issues/{issue_id}` (`ASSIGNED`, `PENDING_VERIFICATION`, `VERIFIED`); nắm được trạng thái xử lý của Staff (lưu ý: `VERIFIED` là đã xác minh sửa lỗi, chưa khẳng định Gold report đã cập nhật).
4. **Giám sát hoạt động nhập liệu của phòng ban**: Xem tiến độ tiếp nhận, kiểm tra và đồng bộ của các đợt nạp thuộc phòng ban (`GET /staff/files/{domain}` / `GET /manager/catalog`), phát hiện file lỗi hoặc chậm đồng bộ.
5. **Khai thác & xuất báo cáo phòng ban**: Xem trước và xuất báo cáo PDF/Excel (`ReportCenterView` tại `/manager/overview` hoặc `/manager/reports`).
6. **Phân tích hỗ trợ bởi AI (`Hỏi AI`)**: Đặt câu hỏi ngôn ngữ tự nhiên trong phạm vi domain được cấp (`POST /nlq/ask`), xem lịch sử hỏi đáp (`/manager/history`). *(Hiện BE đang trả `503 NLQ_UNAVAILABLE` khi chưa có executor thật có kiểm soát phạm vi).*
7. **Phê duyệt governance (có điều kiện)**: Chỉ khi Manager được cấp `grant` hợp lệ mới thực hiện duyệt/thu hồi revision mapping (`GET /pipeline/profiles/review-queue`, `POST /approve`, `POST /revoke`).

---

## 3. Quy trình phối hợp Staff – Manager – Data Admin

```text
[Staff] Nạp dữ liệu nguồn & xử lý bản ghi cách ly (Correction Workflow)
   │
   ▼
[Data Admin] Vận hành Bronze/Silver/Gold, thiết lập quy tắc làm sạch & xuất bản Gold
   │   ├── (Nếu có grant governance) ──► [Manager] Xem xét & phê duyệt rule/revision
   │   └── (Nếu phát sinh lỗi chất lượng) ──► Tạo Quality Issue giao cho Staff
   ▼
[Manager] Giám sát chất lượng, theo dõi tiến độ xử lý issue, phân tích KPI/biểu đồ Gold & xuất báo cáo phòng ban
   │
   └──► Phát hiện bất thường nghiệp vụ ──► Trao đổi / đôn đốc Staff kiểm tra nguồn dữ liệu
```

---

## 4. Nghiệp vụ chi tiết theo từng phòng ban

### 4.1. Academic Manager (`ACADEMIC_MANAGER` – Phòng Đào tạo)
- **Quy mô sinh viên & phân bổ**: Tổng sinh viên đang học, phân bổ theo khoa, ngành, khóa tuyển sinh (lưu ý hiện `GET /manager/analytics` mới có `record_count_by_program_id` theo từng `dataset_id`, đơn vị là `bản ghi`).
- **Chương trình đào tạo**: Quy mô khung chương trình, số lượng học phần, cơ cấu tín chỉ.
- **Tổ chức giảng dạy & quy mô lớp học phần**: Số lớp học phần mở trong học kỳ, sĩ số đăng ký trung bình/tổng lượt đăng ký, tình trạng phân công giảng viên.
- **Kết quả học tập**: Tiến độ cập nhật điểm (đã có kết quả / chưa có kết quả), tỷ lệ học phần đạt / không đạt theo học kỳ và năm học.
- **Quy tắc bắt buộc**: **Không tự tính GPA hoặc tín chỉ tích lũy** nếu Backend chưa có quy chế đào tạo chính thức; phân biệt điểm `0` với chưa nhập điểm.

### 4.2. Admissions Manager (`ADMISSIONS_MANAGER` – Phòng Tuyển sinh)
- **Quy mô thí sinh & hồ sơ**: Tách biệt rõ **Tổng thí sinh duy nhất** (`DISTINCT applicant_id`), **Tổng hồ sơ xét tuyển** (`applications`), **Nguyện vọng** (`preferences`), **Kết quả xét tuyển** (`admission_results`), và **Hồ sơ xác nhận nhập học** (`enrollment_confirmations`).
- **Phân tích theo ngành & phương thức**: Hồ sơ theo ngành, tỷ lệ trúng tuyển theo ngành, phân bổ & tỷ trọng theo phương thức xét tuyển.
- **Tiến độ & xu hướng**: Tiến độ có kết quả xét tuyển, tỷ lệ trúng tuyển, tỷ lệ xác nhận nhập học (trên tập hồ sơ trúng tuyển), xu hướng đăng ký theo `application_date` (không dùng `uploaded_at`), so sánh giữa các năm tuyển sinh.
- **Quy tắc bắt buộc**: Không tạo chỉ tiêu tuyển sinh giả khi thiếu nguồn chính thức; không suy diễn hoàn tất nhập học từ `CONFIRMED`; không coi `APPLIED` (chờ kết quả) là không trúng tuyển.

### 4.3. HR Manager (`HR_MANAGER` – Phòng Tổ chức Nhân sự)
- **Quy mô & cơ cấu nhân sự**: Tổng số nhân sự duy nhất (`DISTINCT employee_id`), nhân sự đang công tác, cơ cấu nhân sự theo đơn vị/phòng ban.
- **Đội ngũ giảng viên**: Số giảng viên theo khoa quản lý, phân bố học hàm (`Giáo sư`, `Phó giáo sư`), học vị (`Tiến sĩ`, `Thạc sĩ`, `Đại học`).
- **Trình độ & phân công**: Tổng hợp trình độ chuyên môn, phân công nhân sự theo đơn vị/chức vụ, biến động nhân sự theo thời gian (nếu có lịch sử).
- **Quy tắc bắt buộc**: **Không đếm trùng** `Employee` và `Lecturer` (Lecturer là phần mở rộng của Employee); **không coi số văn bằng là số nhân sự**; **không tự bổ sung** Payroll, Attendance hay Leave Management.

---

## 5. Permission Matrix (Hiện trạng & Đề xuất kiểm soát tại Backend)

| Chức năng / Tài nguyên | `ACADEMIC_MANAGER` | `ADMISSIONS_MANAGER` | `HR_MANAGER` | Kiểm soát tại Backend |
| --- | --- | --- | --- | --- |
| **Xem Tổng quan & Analytics phòng ban** | Chỉ `academic` / `PDT` | Chỉ `admissions` / `PTS` | Chỉ `hr` / `PNS` | `GET /manager/context`, `/overview`, `/analytics` kiểm tra role + `department` + dataset `ACTIVE` |
| **Xem Quality Issues phòng ban** | Chỉ `academic` | Chỉ `admissions` | Chỉ `hr` | `GET /manager/issues`, `/stats`, `/{id}` (ngoài phạm vi trả `404`) |
| **Xuất báo cáo PDF/Excel** | Báo cáo `academic` | Báo cáo `admissions` | Báo cáo `hr` | Kiểm tra role + domain tại endpoint report/export |
| **Hỏi AI (`POST /nlq/ask`)** | Phạm vi `academic` | Phạm vi `admissions` | Phạm vi `hr` | Thực thi SQL có kiểm soát domain/tenant (hiện trả `503`) |
| **Xem hồ sơ chi tiết / thông tin cá nhân** | Không mở rộng toàn trường; mặc định tổng hợp | Không mở rộng toàn trường; mặc định tổng hợp | Không tự mở nhạy cảm/lương | Đã bỏ `/manager/{domain}/records/*` khỏi MVP (`404`); cần policy rõ nếu mở drilldown |
| **Duyệt Mapping Rules (`review-queue`)** | Chỉ khi có `grant` | Chỉ khi có `grant` | Chỉ khi có `grant` | Kiểm tra `grant` còn hiệu lực trong DB; không mặc định |
| **Sửa dữ liệu / Giao việc / Chạy Pipeline** | Không | Không | Không | Từ chối `403` |

---

## 6. Sidebar và Sitemap đề xuất (Department-scoped Manager Workspace)

Thay vì dùng chung một menu hỗn hợp Staff (`/manager/records`, `/manager/files`, `/manager/work`) như hiện tại trong `src/config/menu.ts`, đề xuất tái cấu trúc Sidebar theo 3 nhóm rõ ràng (đồng bộ với hình mẫu thiết kế):

1. **KHÔNG GIAN QUẢN LÝ**:
   - `Tổng quan` (`/manager`) — Dashboard riêng theo từng phòng ban
   - `Công việc cần xử lý` (`/manager/issues`) — Theo dõi các điểm nghẽn & yêu cầu sửa lỗi
   - `Hỏi AI` (`/manager/ask`) — Trợ lý phân tích dữ liệu (kèm tab Lịch sử)
2. **PHÂN TÍCH NGHIỆP VỤ** *(render động theo phòng ban của Manager)*:
   - **Academic Manager**: `Quy mô đào tạo` (`/manager/academic/scale`), `Chương trình đào tạo` (`/manager/academic/curriculum`), `Tổ chức giảng dạy` (`/manager/academic/teaching`), `Kết quả học tập` (`/manager/academic/grades`)
   - **Admissions Manager**: `Quy mô & Xu hướng` (`/manager/admissions/overview`), `Phân tích theo ngành` (`/manager/admissions/majors`), `Phương thức xét tuyển` (`/manager/admissions/methods`), `Kết quả & Nhập học` (`/manager/admissions/outcomes`)
   - **HR Manager**: `Cơ cấu nhân sự` (`/manager/hr/structure`), `Đội ngũ giảng viên` (`/manager/hr/lecturers`), `Trình độ chuyên môn` (`/manager/hr/qualifications`), `Phân công & Biến động` (`/manager/hr/assignments`)
3. **GIÁM SÁT DỮ LIỆU**:
   - `Chất lượng dữ liệu` (`/manager/quality`) — Giám sát độ sạch & issues theo dataset
   - `Hoạt động nhập liệu` (`/manager/ingestion`) — Theo dõi tiến độ nạp file của Staff trong phòng ban
   - `Báo cáo` (`/manager/reports`) — Trung tâm xem trước & xuất báo cáo PDF/Excel
   - *(Có điều kiện)* `Phê duyệt quy tắc` (`/manager/review-queue`) — Chỉ hiện khi `grants.length > 0`

---

## 7. Dashboard Metrics & Business Analytics Requirements

### 7.1. Nguyên tắc định nghĩa chỉ số
Mọi chỉ số trên Manager Dashboard & Analytics phải khai báo đủ:
- **Business definition**, **Data source** (`gold.*` hoặc bảng nghiệp vụ chuẩn hóa), **Aggregation logic** (tính toàn phạm vi, không tính từ trang pagination), **Counting unit** (`người`, `hồ sơ`, `lượt`, `lớp`, `%`), **Filter scope**, **Data freshness** (`updated_at`), **Required permissions**, **Current API availability**.

### 7.2. Bộ chỉ số chuẩn theo từng phòng ban

| Phòng ban | 4 KPI Dashboard chính | Biểu đồ / Phân tích ưu tiên | `Vấn đề cần quan tâm` |
| --- | --- | --- | --- |
| **Academic** | 1. `Sinh viên đang học` (`người`)<br>2. `Lớp học phần` (`lớp`)<br>3. `Tỷ lệ học phần đạt` (`%`)<br>4. `Tiến độ có kết quả` (`%`) | - `Sinh viên theo khoa` (Horizontal Bar)<br>- `Kết quả học tập` (Donut Đạt / Không đạt)<br>- Xu hướng đạt/không đạt theo học kỳ | - Lớp học phần chưa cập nhật đủ điểm<br>- Ngành có tỷ lệ không đạt cao cần theo dõi<br>- Tệp dữ liệu cần hiệu chỉnh |
| **Admissions** | 1. `Thí sinh duy nhất` (`người`)<br>2. `Tổng hồ sơ xét tuyển` (`hồ sơ`)<br>3. `Tỷ lệ trúng tuyển` (`%`)<br>4. `Tỷ lệ xác nhận nhập học` (`%`) | - `Hồ sơ & kết quả theo ngành`<br>- `Phân bổ theo phương thức xét tuyển`<br>- `Xu hướng đăng ký theo application_date` | - Hồ sơ chưa có kết quả xét tuyển<br>- Hồ sơ trúng tuyển chưa xác nhận<br>- Lần nạp/lỗi dữ liệu tuyển sinh |
| **HR** | 1. `Tổng nhân sự duy nhất` (`người`)<br>2. `Nhân sự đang công tác` (`người`)<br>3. `Số giảng viên` (`người`)<br>4. `Đơn vị công tác` (`đơn vị`) | - `Nhân sự theo đơn vị` (Horizontal Bar)<br>- `Đội ngũ giảng viên theo khoa`<br>- `Phân bố học hàm / học vị` | - Nhân sự chưa có phân công đơn vị/chức vụ<br>- Hồ sơ giảng viên thiếu trình độ/chuyên ngành<br>- Tệp dữ liệu nhân sự cần hiệu chỉnh |
