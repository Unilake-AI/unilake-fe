# AI Frontend API Integration (Phase 7.4)

## 1. API Client & Authentication
- Tái sử dụng hoàn toàn Axios instance `http` (`src/api/http.ts`) với Bearer Token interceptor, tự động refresh token khi gặp `401`, và chuẩn hóa thông báo lỗi tiếng Việt (`getApiErrorMessage`).
- Các route AI Chat không còn gọi legacy `POST /api/v1/nlq/ask` (tránh bypass Unified Authorization).

## 2. Danh sách Endpoints đã tích hợp (`src/api/shared/ai.ts`)

| Endpoint | Method | Function | Request | Response Type |
| --- | --- | --- | --- | --- |
| `/api/v1/ai/context` | `GET` | `API_GetAiContext()` | — | `AIContextResponse` |
| `/api/v1/ai/chat` | `POST` | `API_AiChat(message)` | `{ message: string }` | `AIChatResponse` |
| `/api/v1/ai/recommendations` | `GET` | `API_GetAiRecommendations(params)` | `use_case_id`, `academic_year?`, `semester_code?`, `course_code?`, `domain?`, `dataset_id?`, `limit?` | `AnalyticsQueryResponse` |
| `/api/v1/ai/analytics/query` | `POST` | `API_AiAnalyticsQuery(payload)` | `{ tool_name, arguments? }` | `AnalyticsQueryResponse` |
| `/api/v1/ai/what-if` | `POST` | `API_AiWhatIf(payload)` | `{ scenario_id, entity_filters?, parameters? }` | `WhatIfResponse` |

## 3. Đồng bộ TypeScript Contract (`src/types/ai.ts`)
- Đối chiếu trực tiếp từ live OpenAPI spec của Backend (`/openapi.json`, 34 schemas).
- Bao phủ đầy đủ các enum và interface: `DecisionSupportResult`, `DecisionStatus`, `EvidenceStrength`, `FeasibilityStatus`, `ApprovalStatus`, `RecommendationLevel`, `ValueSource`, `WhatIfRequest`, `WhatIfResponse`, `EvidenceItem`, `GovernanceEvidenceItem`.
