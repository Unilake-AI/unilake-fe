/**
 * Bộ nhớ hội thoại Hỏi AI (giống ChatGPT): lưu trọn từng cuộc trò chuyện trên trình duyệt
 * theo người dùng, và dựng lại lịch sử + ngữ cảnh tiếp nối để gửi kèm câu hỏi mới.
 *
 * Backend không tin nội dung lịch sử: quyền và số liệu luôn được kiểm tra lại ở server.
 */
import type {
  AIChatResponse,
  AIConversationTurn,
  ChatFollowUpContext,
  ChatHistoryTurn,
} from '@/types/ai'

export const CONVERSATIONS_KEY = 'unilake.aiConversations'
const MAX_CONVERSATIONS = 50
/** Backend nhận tối đa 20 lượt (user + assistant), mỗi lượt ≤ 4000 ký tự. */
export const MAX_HISTORY_MESSAGES = 20
const MAX_HISTORY_CHARS = 4000
const TITLE_LENGTH = 60

export interface StoredTurn {
  id: number
  question: string
  state: 'done' | 'error'
  result?: AIChatResponse
  error?: string
  durationMs?: number
  askedAt: string
}

export interface Conversation {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  turns: StoredTurn[]
  context?: ChatFollowUpContext
}

function storageKey(): string | null {
  try {
    const user = JSON.parse(localStorage.getItem('user') ?? 'null') as {
      app_user_id?: number
      user_id?: number
      id?: string | number
    } | null
    const id = user?.user_id ?? user?.app_user_id ?? user?.id
    return id ? `${CONVERSATIONS_KEY}:${id}` : null
  } catch {
    return null
  }
}

export function readConversations(): Conversation[] {
  try {
    const key = storageKey()
    if (!key) return []
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return (parsed as Conversation[])
      .filter((c) => c && typeof c.id === 'string' && Array.isArray(c.turns))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  } catch {
    return []
  }
}

/** Ghi toàn bộ danh sách; khi vượt dung lượng trình duyệt thì bỏ dần cuộc trò chuyện cũ nhất. */
function writeConversations(conversations: Conversation[]): void {
  const key = storageKey()
  if (!key) return
  let next = [...conversations]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_CONVERSATIONS)
  while (next.length > 0) {
    try {
      localStorage.setItem(key, JSON.stringify(next))
      return
    } catch {
      next = next.slice(0, -1)
    }
  }
  try {
    localStorage.removeItem(key)
  } catch {
    // Trình duyệt chặn lưu trữ: hội thoại chỉ còn trong phiên hiện tại.
  }
}

export function saveConversation(conversation: Conversation): Conversation[] {
  const others = readConversations().filter((c) => c.id !== conversation.id)
  writeConversations([conversation, ...others])
  return readConversations()
}

export function renameConversation(id: string, title: string): Conversation[] {
  const trimmed = title.trim()
  if (!trimmed) return readConversations()
  writeConversations(readConversations().map((c) => (c.id === id ? { ...c, title: trimmed } : c)))
  return readConversations()
}

export function deleteConversation(id: string): Conversation[] {
  writeConversations(readConversations().filter((c) => c.id !== id))
  return readConversations()
}

export function newConversationId(): string {
  return `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function conversationTitle(question: string): string {
  const oneLine = question.replace(/\s+/g, ' ').trim()
  return oneLine.length > TITLE_LENGTH ? `${oneLine.slice(0, TITLE_LENGTH - 1)}…` : oneLine
}

/** Lượt đã xong để lưu; lượt đang chờ không được lưu (tải lại trang thì coi như chưa hỏi). */
export function toStoredTurns(turns: AIConversationTurn[]): StoredTurn[] {
  return turns
    .filter((t) => t.state !== 'processing')
    .map((t) => ({
      id: t.id,
      question: t.question,
      state: t.state === 'done' ? 'done' : 'error',
      result: t.result,
      error: t.error,
      durationMs: t.durationMs,
      askedAt: t.askedAt ?? new Date().toISOString(),
    }))
}

function clip(text: string): string {
  return text.length > MAX_HISTORY_CHARS ? `${text.slice(0, MAX_HISTORY_CHARS - 1)}…` : text
}

/** Lịch sử gửi cho Backend: các lượt hỏi–đáp đã xong, mới nhất ở cuối, tối đa 20 tin. */
export function buildChatHistory(turns: AIConversationTurn[]): ChatHistoryTurn[] {
  const messages: ChatHistoryTurn[] = []
  for (const turn of turns) {
    const answer = turn.state === 'done' ? turn.result?.answer?.trim() : ''
    if (!answer || !turn.question.trim()) continue
    messages.push({ role: 'user', content: clip(turn.question.trim()) })
    messages.push({ role: 'assistant', content: clip(answer) })
  }
  return messages.slice(-MAX_HISTORY_MESSAGES)
}

function asContext(value: unknown): ChatFollowUpContext | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const year = record.academic_year
  const semester = record.semester_code
  if (typeof year !== 'string' || typeof semester !== 'string' || !year || !semester) return null
  const context: ChatFollowUpContext = { academic_year: year, semester_code: semester }
  if (typeof record.course_code === 'string' && record.course_code) {
    context.course_code = record.course_code
  }
  return context
}

function findContext(value: unknown, depth: number): ChatFollowUpContext | null {
  if (depth > 6 || value == null || typeof value !== 'object') return null
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findContext(item, depth + 1)
      if (found) return found
    }
    return null
  }
  const record = value as Record<string, unknown>
  const own = asContext(record.target_object) ?? asContext(record)
  if (own) return own
  for (const child of Object.values(record)) {
    const found = findContext(child, depth + 1)
    if (found) return found
  }
  return null
}

/**
 * Năm học / học kỳ / học phần mà câu trả lời đang nói tới, để câu hỏi tiếp theo như
 * "vì sao học phần đó trượt nhiều?" không phải nhắc lại.
 */
export function deriveFollowUpContext(response: AIChatResponse): ChatFollowUpContext | null {
  return findContext(response.recommendations, 0) ?? findContext(response.domain_results, 0)
}

export interface ConversationGroup {
  label: string
  items: Conversation[]
}

const DAY_MS = 86_400_000

export function groupConversations(
  conversations: Conversation[],
  now = new Date()
): ConversationGroup[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const buckets: [string, (t: number) => boolean][] = [
    ['Hôm nay', (t) => t >= startOfToday],
    ['Hôm qua', (t) => t >= startOfToday - DAY_MS],
    ['7 ngày trước', (t) => t >= startOfToday - 7 * DAY_MS],
    ['30 ngày trước', (t) => t >= startOfToday - 30 * DAY_MS],
    ['Cũ hơn', () => true],
  ]
  const groups = buckets.map(([label]) => ({ label, items: [] as Conversation[] }))
  for (const conversation of conversations) {
    const time = new Date(conversation.updatedAt).getTime()
    const index = buckets.findIndex(([, match]) => match(Number.isNaN(time) ? 0 : time))
    groups[index]?.items.push(conversation)
  }
  return groups.filter((g) => g.items.length > 0)
}

export function searchConversations(conversations: Conversation[], query: string): Conversation[] {
  const needle = query.trim().toLocaleLowerCase('vi')
  if (!needle) return conversations
  return conversations.filter(
    (c) =>
      c.title.toLocaleLowerCase('vi').includes(needle) ||
      c.turns.some((t) => t.question.toLocaleLowerCase('vi').includes(needle))
  )
}
