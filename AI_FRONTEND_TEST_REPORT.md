# AI Frontend Test Report (Phase 7.4)

## 1. Automated Unit & Integration Tests (Mock Provider)
- **Test Runner**: Vitest (`pnpm vitest run src/views/shared/ask-ai-view.test.tsx src/views/manager/manager-dashboard-view.test.tsx`)
- **Kết quả**: **2/2 test files PASSED, 8/8 tests PASSED** (100%).
- **ESLint**: `pnpm eslint` trên toàn bộ các file AI mới và chỉnh sửa — **0 errors, 0 warnings**.
- **TypeScript**: `pnpm type-check` — **0 lỗi** trong toàn bộ các file AI mới và chỉnh sửa.

## 2. Phạm vi kịch bản đã kiểm thử
1. **Welcome screen & Layout preservation**: Kiểm tra mô tả mới, placeholder mới, nút `Chat mới`, nhãn `Lịch sử cục bộ (trình duyệt)`.
2. **AI Context API & Role-aware suggestions**: Kiểm tra 9/9 roles (`ACADEMIC_MANAGER`, `ADMISSIONS_MANAGER`, `HR_MANAGER`, `ACADEMIC_STAFF`, `ADMISSIONS_STAFF`, `HR_STAFF`, `VIEWER`, `DATA_ADMIN`, `ADMIN`) và trường hợp không có capability -> không hiển thị câu hỏi gợi ý.
3. **Decision-first Structured Rendering**: Kiểm tra đầy đủ `recommended_solution`, `problem_identification`, `evidence_cards`, `diagnostic_findings`, `alternative_solutions`, `feasibility_details`, nhãn `Thử nghiệm (EXPERIMENTAL)`, `mcda_ranking` (chưa đánh giá định lượng -> hiển thị đánh giá định tính & điều kiện chưa đáp ứng), `action_plan`, `success_metrics`, `limitations`, `evidence_references`, và `fallback_used` badge.
4. **Statistical Concise Response**: Kiểm tra câu hỏi thống kê (`decision_support: null`) chỉ hiển thị ngắn gọn, không render các khối decision-support dư thừa.
5. **Inline What-if Simulator**: Kiểm tra gọi `POST /api/v1/ai/what-if` đúng contract (`scenario_id`, `entity_filters`, `parameters`), hiển thị kết quả từ Backend và nhãn *"Kết quả giả định — không phải dự báo"*.
6. **Authentication / Error States**: Kiểm tra khi `GET /api/v1/ai/context` lỗi -> hiển thị cảnh báo rõ ràng, không hardcode READY.

## 3. Lưu ý nghiệm thu
- Automated tests mặc định sử dụng Mock Provider; chưa tuyên bố Live Cloud LLM API đã nghiệm thu cho đến khi chạy kiểm thử trực tiếp với phiên đăng nhập thực tế trên môi trường Backend.
- Trong lần chạy toàn bộ test suite (`pnpm test`), có 5 test file không liên quan (pre-existing từ trước Phase 7.4: `menu.test.ts`, `user-menu.test.tsx`, `staff-quality-issues.test.tsx`, v.v.) đang có lỗi tồn đọng ngoài phạm vi AI Chat.
