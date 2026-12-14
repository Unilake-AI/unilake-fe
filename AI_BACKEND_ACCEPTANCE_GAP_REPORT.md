# AI Backend Acceptance Gap Report (Phase 7.4)

Dựa trên đối chiếu trực tiếp live OpenAPI spec của Backend (`/openapi.json`) với yêu cầu Phase 7.4:

| Hạng mục | Thực trạng Backend hiện tại | Ảnh hưởng & Cách Frontend xử lý |
| --- | --- | --- |
| **Conversation Persistence (Lịch sử hội thoại AI)** | `POST /api/v1/ai/chat` chỉ nhận `{ message: string }` (chưa có `conversation_id` / `history` endpoint cho Unified AI Chat; `DecisionMetadata.persisted` mặc định `false`). | Frontend hiển thị lịch sử cục bộ trên trình duyệt với nhãn rõ ràng **`Lịch sử cục bộ (trình duyệt)`**, không giả lập backend persistence. |
| **Multi-turn Conversation Context** | `AIChatRequest` chưa có trường `conversation_id` hoặc `messages[]`. | Frontend hỗ trợ gửi câu hỏi tiếp theo (follow-up) dưới dạng lượt hỏi mới trong cùng giao diện hội thoại, không giả lập server-side thread state. |
| **MCDA Ranking & Sensitivity Payload trong OpenAPI** | Schema `AlternativeEvaluation` trong OpenAPI hiện chỉ khai báo 3 trường cơ bản (`method`, `evaluated`, `note`), chưa khai báo tường minh mảng `rankings` (WSM/TOPSIS) và `sensitivity_analysis`. | Frontend khai báo các trường này là optional trong `src/types/ai.ts`. Khi `evaluated !== true` hoặc thiếu `rankings`, hiển thị đánh giá định tính & điều kiện chưa đáp ứng; tuyệt đối không tự tạo điểm số hay thứ hạng. |
| **Legacy Manager History Path** | Backend dùng `/api/v1/manager/query-history` nhưng Frontend cũ gọi `/manager/history` gây lỗi `Không thể tải lịch sử.`. | Đã cập nhật `src/api/manager/history.ts` sang `/manager/query-history` để tương thích với tab lịch sử quản lý cũ. |
| **Screenshot trên môi trường Live** | Cần phiên đăng nhập thực tế (JWT) trên Backend hoặc dev server để chụp ảnh màn hình thực tế các trạng thái (Welcome, Statistical, Decision Support, Alternative Comparison, What-if, Error). | Khuyến nghị chạy `pnpm dev` và đăng nhập tài khoản mẫu để nghiệm thu trực quan và chụp ảnh màn hình trên trình duyệt. |
