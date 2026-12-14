import { afterEach, describe, expect, it } from 'vitest'

import type { AIChatResponse, AIConversationTurn } from '@/types/ai'

import {
  buildChatHistory,
  conversationTitle,
  deleteConversation,
  deriveFollowUpContext,
  groupConversations,
  readConversations,
  renameConversation,
  saveConversation,
  searchConversations,
} from './ai-conversations'

import type { Conversation } from './ai-conversations'

afterEach(() => localStorage.clear())

function conv(id: string, updatedAt: string, question = id): Conversation {
  return {
    id,
    title: question,
    createdAt: updatedAt,
    updatedAt,
    turns: [{ id: 1, question, state: 'done', askedAt: updatedAt }],
  }
}

const answer = (text: string) => ({ answer: text }) as AIChatResponse

describe('ai-conversations', () => {
  it('lưu, đổi tên, xóa theo người dùng; không có user thì không lưu', () => {
    saveConversation(conv('a', '2026-12-10T00:00:00Z'))
    expect(readConversations()).toEqual([])

    localStorage.setItem('user', JSON.stringify({ user_id: 7 }))
    saveConversation(conv('a', '2026-12-10T00:00:00Z'))
    saveConversation(conv('b', '2026-12-11T00:00:00Z'))
    expect(readConversations().map((c) => c.id)).toEqual(['b', 'a'])
    expect(renameConversation('a', '  Học phần CS101 ')[1]?.title).toBe('Học phần CS101')
    expect(deleteConversation('b').map((c) => c.id)).toEqual(['a'])
  })

  it('lịch sử chỉ gồm lượt đã trả lời, tối đa 20 tin', () => {
    const turns: AIConversationTurn[] = Array.from({ length: 12 }, (_, i) => ({
      id: i,
      question: `Câu ${i}`,
      state: 'done',
      result: answer(`Đáp ${i}`),
    }))
    turns.push({ id: 99, question: 'Lỗi', state: 'error', error: 'x' })
    const history = buildChatHistory(turns)
    expect(history).toHaveLength(20)
    expect(history.at(-1)).toEqual({ role: 'assistant', content: 'Đáp 11' })
    expect(history[0]).toEqual({ role: 'user', content: 'Câu 2' })
  })

  it('lấy ngữ cảnh năm học / học kỳ / học phần từ câu trả lời', () => {
    expect(
      deriveFollowUpContext({
        recommendations: [],
        domain_results: [
          {
            tool_name: 'diagnose_course_failure',
            data: [
              {
                target_object: {
                  course_code: 'CS101',
                  academic_year: '2025-2026',
                  semester_code: '2025-HK1',
                },
              },
            ],
          },
        ],
      } as unknown as AIChatResponse)
    ).toEqual({ academic_year: '2025-2026', semester_code: '2025-HK1', course_code: 'CS101' })
    expect(
      deriveFollowUpContext({
        recommendations: [],
        domain_results: [],
      } as unknown as AIChatResponse)
    ).toBeNull()
  })

  it('nhóm theo ngày, tìm kiếm và đặt tiêu đề', () => {
    const now = new Date('2026-12-11T10:00:00')
    const groups = groupConversations(
      [
        conv('today', '2026-12-11T08:00:00'),
        conv('yesterday', '2026-12-10T08:00:00'),
        conv('week', '2026-12-06T08:00:00'),
        conv('old', '2026-01-01T08:00:00'),
      ],
      now
    )
    expect(groups.map((g) => g.label)).toEqual(['Hôm nay', 'Hôm qua', '7 ngày trước', 'Cũ hơn'])
    expect(searchConversations([conv('a', '', 'Tỷ lệ Đạt')], 'đạt')).toHaveLength(1)
    expect(conversationTitle('x'.repeat(80))).toHaveLength(60)
  })
})
