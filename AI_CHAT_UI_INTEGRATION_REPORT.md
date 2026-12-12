# AI Chat UI Integration Report (Phase 7.4)

## 1. Tổng quan
Đã nâng cấp trực tiếp giao diện **Hỏi UniLake AI** hiện có (`AskAiView` / `AskAiChat` và `ManagerAiView`) để tích hợp hệ thống **Unified AI Decision Support System** mà **không** tạo workspace mới, không redesign layout, không thay đổi Sidebar/Header, background, logo, màu sắc hay Design System.

## 2. Nguyên nhân & Khắc phục 2 trạng thái tồn đọng

| Trạng thái cũ | Nguyên nhân gốc rễ | Giải pháp đã triển khai |
| --- | --- | --- |
| **Hỏi AI — Chưa sẵn sàng** | `ManagerWorkspaceLayout` gọi endpoint legacy `/api/v1/manager/ai-capabilities` (kiểm tra cấu hình NLQ cũ) thay vì Unified AI Context. | Chuyển sang kiểm tra `GET /api/v1/ai/context` (`API_GetAiContext`). Chỉ hiển thị sẵn sàng khi Backend trả về `allowed_capabilities` hoặc `allowed_tools` hợp lệ; **không hardcode READY**. |
| **Không thể tải lịch sử.** | `src/api/manager/history.ts` gọi sai đường dẫn `/manager/history` (Backend cung cấp `/api/v1/manager/query-history`), và Unified AI Chat (`/api/v1/ai/chat`) chưa có endpoint lưu lịch sử hội thoại trên Backend (`persisted: false`). | 1) Sửa đường dẫn trong `src/api/manager/history.ts` sang `/manager/query-history`. 2) Trong giao diện Unified AI Chat, hiển thị lịch sử cục bộ của trình duyệt với nhãn rõ ràng **`Lịch sử cục bộ (trình duyệt)`**, không giả lập backend persistence. |

## 3. Nâng cấp Welcome Screen & Multi-role
- **Mô tả mới**: *"Phân tích vấn đề, đề xuất giải pháp và hỗ trợ ra quyết định dựa trên dữ liệu."*
- **Placeholder mới**: *"Bạn đang cần hỗ trợ quyết định điều gì?"*
- **Gợi ý theo role & capability**: Tạo `src/lib/ai-suggestions.ts` lọc câu hỏi gợi ý theo `AIContextResponse` (`roles`, `allowed_domains`, `allowed_capabilities`, `allowed_tools`) cho toàn bộ 9 roles (`ACADEMIC_MANAGER`, `ADMISSIONS_MANAGER`, `HR_MANAGER`, `ACADEMIC_STAFF`, `ADMISSIONS_STAFF`, `HR_STAFF`, `VIEWER`, `DATA_ADMIN`, `ADMIN`).

## 4. Decision-first Presentation & Inline Components
Mở rộng assistant message bubble thông qua `src/components/ai/ai-response-renderer.tsx`:
- Khi có `decision_support`: ưu tiên hiển thị theo thứ tự Khuyến nghị -> Vấn đề -> Số liệu minh chứng -> Phân tích yếu tố liên quan -> Các giải pháp & MCDA -> Lý do đề xuất -> Kế hoạch hành động -> Chỉ số đánh giá -> What-if Simulator -> Giới hạn & Nguồn dữ liệu.
- Khi là câu hỏi thống kê (`decision_support == null`): giữ response ngắn gọn với Markdown, số liệu/bảng dữ liệu thực tế và nguồn minh chứng.
- Không parse văn bản LLM để tự tạo điểm số/bảng xếp hạng; không hardcode dữ liệu biểu đồ hay baseline What-if.
