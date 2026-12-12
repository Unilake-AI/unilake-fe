# AI Chat Component Matrix (Phase 7.4)

| Component | File | Payload nguồn từ Backend | Điều kiện hiển thị |
| --- | --- | --- | --- |
| `AskAiView` / `AskAiChat` | `src/views/shared/ask-ai-view.tsx` | `GET /api/v1/ai/context`, `POST /api/v1/ai/chat` | Luôn dùng chung cho toàn bộ 9 roles trên các route `/manager/ask`, `/manager/ai`, `/staff/ask`, `/viewer/ask`, `/data/ask` |
| `AIResponseRenderer` | `src/components/ai/ai-response-renderer.tsx` | `AIChatResponse` | Render bên trong mỗi assistant message bubble |
| `MarkdownContent` | `src/components/ai/markdown-content.tsx` | `AIChatResponse.answer` | Luôn render cho câu hỏi thống kê; render dạng collapsible chi tiết khi đã có `decision_support` |
| `EvidenceCards` | `src/components/ai/evidence-components.tsx` | `decision_support.business_impact.quantified_metrics` hoặc `evidence` | Chỉ render khi có số liệu định lượng thực tế từ Backend |
| `EvidenceChart` | `src/components/ai/evidence-components.tsx` | `domain_results` hoặc `evidence` | Chỉ render khi có ≥ 2 điểm dữ liệu số thực tế; không hardcode |
| `DiagnosticFindings` | `src/components/ai/decision-components.tsx` | `decision_support.diagnostic_findings` | Chỉ render khi có ít nhất 1 mục `observed_facts`, `comparative_findings`, `associated_factors`, hoặc `missing_evidence` |
| `AlternativeComparison` | `src/components/ai/decision-components.tsx` | `decision_support.alternative_solutions` | Render khi có phương án; gắn nhãn `Thử nghiệm (EXPERIMENTAL)` khi `approval_status === 'EXPERIMENTAL'` |
| `FeasibilityDetails` | `src/components/ai/decision-components.tsx` | `AlternativeSolution` (`feasibility_status`, `preconditions`, `potential_risks`, `missing_evidence`, `reason_codes`) | Render inline trong từng thẻ phương án |
| `MCDARanking` | `src/components/ai/decision-components.tsx` | `decision_support.alternative_evaluation` | Chỉ render bảng WSM/TOPSIS khi `evaluated === true` và có `rankings`; nếu thiếu dữ liệu, hiển thị đánh giá định tính & điều kiện chưa đáp ứng |
| `SensitivityAnalysis` | `src/components/ai/decision-components.tsx` | `decision_support.alternative_evaluation.sensitivity_analysis` | Chỉ render khi Backend trả về dữ liệu phân tích độ nhạy |
| `WhatIfSimulator` | `src/components/ai/what-if-simulator.tsx` | `POST /api/v1/ai/what-if` | Chỉ render khi kịch bản `academic_pending_grade_outcome` hoặc `admissions_pending_processing` được cấp quyền & `AVAILABLE`; gắn nhãn kết quả giả định |
| `ActionPlan` | `src/components/ai/decision-components.tsx` | `decision_support.action_plan` | Render khi có danh sách hành động đề xuất |
| `SuccessMetrics` | `src/components/ai/decision-components.tsx` | `decision_support.success_metrics` | Render khi có chỉ số đánh giá hiệu quả |
| `Limitations` | `src/components/ai/evidence-components.tsx` | `limitations`, `decision_support.uncertainty`, `assumptions`, `requires_human_review` | Render khi có giới hạn, thiếu dữ liệu, giả định hoặc yêu cầu con người rà soát |
| `EvidenceReferences` | `src/components/ai/evidence-components.tsx` | `decision_support.supporting_evidence`, `evidence` | Render dạng collapsible khi có nguồn bằng chứng Gold/Governance |
