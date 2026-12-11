import { http } from '@/api/http'
import type {
  AIChatRequest,
  AIChatResponse,
  AIContextResponse,
  ChatFollowUpContext,
  ChatHistoryTurn,
  AIRecommendationsParams,
  AnalyticsQueryRequest,
  AnalyticsQueryResponse,
  WhatIfRequest,
  WhatIfResponse,
} from '@/types/ai'

/**
 * Lấy ngữ cảnh quyền hạn AI (roles, allowed_domains, allowed_capabilities, allowed_tools, tool_availability)
 * từ Unified Authorization của Backend.
 */
export async function API_GetAiContext(): Promise<AIContextResponse> {
  const res = await http.get<AIContextResponse>('/ai/context')
  return res.data
}

export interface AiChatMemory {
  /** Các lượt hỏi–đáp trước trong cùng cuộc trò chuyện (mới nhất ở cuối). */
  history?: ChatHistoryTurn[]
  /** Năm học / học kỳ / học phần đang được nói tới. */
  context?: ChatFollowUpContext | null
}

/**
 * Gửi câu hỏi tới Unified AI Chat (Decision Support System), kèm bộ nhớ hội thoại nếu có.
 */
export async function API_AiChat(message: string, memory?: AiChatMemory): Promise<AIChatResponse> {
  const body: AIChatRequest = { message }
  if (memory?.history?.length) body.history = memory.history
  if (memory?.context) body.context = memory.context
  const res = await http.post<AIChatResponse>('/ai/chat', body)
  return res.data
}

/**
 * Lấy khuyến nghị theo use_case_id và phạm vi quyền hạn của người dùng.
 */
export async function API_GetAiRecommendations(
  params: AIRecommendationsParams
): Promise<AnalyticsQueryResponse> {
  const res = await http.get<AnalyticsQueryResponse>('/ai/recommendations', { params })
  return res.data
}

/**
 * Truy vấn phân tích trực tiếp qua Unified Analytics Query API.
 */
export async function API_AiAnalyticsQuery(
  payload: AnalyticsQueryRequest
): Promise<AnalyticsQueryResponse> {
  const res = await http.post<AnalyticsQueryResponse>('/ai/analytics/query', payload)
  return res.data
}

/**
 * Chạy mô phỏng giả định What-if với scenario_id, entity_filters và parameters.
 */
export async function API_AiWhatIf(payload: WhatIfRequest): Promise<WhatIfResponse> {
  const res = await http.post<WhatIfResponse>('/ai/what-if', payload)
  return res.data
}
