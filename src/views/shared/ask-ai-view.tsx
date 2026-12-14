'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import Image from 'next/image'

import { useMutation, useQuery } from '@tanstack/react-query'
import {
  ArrowUp,
  ArrowUpRight,
  Brain,
  Check,
  CircleAlert,
  History,
  MoreHorizontal,
  Pencil,
  Search,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_AiChat, API_GetAiContext } from '@/api/shared/ai'
import type { AiChatMemory } from '@/api/shared/ai'
import campus from '@/assets/login/ai-campus-composition.webp'
import { AIResponseRenderer } from '@/components/ai/ai-response-renderer'
import { LoadingState } from '@/components/page/page-parts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDomain } from '@/hooks/use-domain'
import {
  buildChatHistory,
  conversationTitle,
  deleteConversation,
  deriveFollowUpContext,
  groupConversations,
  newConversationId,
  readConversations,
  renameConversation,
  saveConversation,
  searchConversations,
  toStoredTurns,
} from '@/lib/ai-conversations'
import type { Conversation } from '@/lib/ai-conversations'
import { getSuggestedQuestionsForContext } from '@/lib/ai-suggestions'
import { addQueryHistory } from '@/lib/query-history'
import type {
  AIChatResponse,
  AIContextResponse,
  AIConversationTurn,
  ChatFollowUpContext,
} from '@/types/ai'
import type { DomainDefinition } from '@/types/domains'

import logo from '../../../public/logo.png'

export function AskAiView({
  initialQuestion = '',
  domainOverride,
}: {
  workspace?: 'STAFF'
  initialQuestion?: string
  domainOverride?: DomainDefinition
} = {}) {
  const { domain: contextDomain } = useDomain()
  const domain = domainOverride ?? contextDomain

  const aiContextQuery = useQuery({
    queryKey: ['ai', 'context'],
    queryFn: API_GetAiContext,
    retry: false,
    staleTime: 60_000,
  })

  const suggestions = getSuggestedQuestionsForContext(aiContextQuery.data, domain.code)
  const contextError = aiContextQuery.isError
    ? getApiErrorMessage(
        aiContextQuery.error,
        'Không thể tải ngữ cảnh quyền hạn AI. Vui lòng thử lại sau.'
      )
    : null

  return (
    <AskAiChat
      domain={domain}
      suggestions={suggestions}
      aiContext={aiContextQuery.data ?? null}
      contextLoading={aiContextQuery.isPending}
      contextError={contextError}
      initialQuestion={initialQuestion}
      askQuestion={(text, memory) => API_AiChat(text, memory)}
    />
  )
}

export function AskAiChat({
  domain,
  suggestions,
  aiContext = null,
  contextLoading = false,
  contextError = null,
  initialQuestion = '',
  askQuestion,
}: {
  domain: DomainDefinition
  suggestions: string[]
  aiContext?: AIContextResponse | null
  contextLoading?: boolean
  contextError?: string | null
  initialQuestion?: string
  askQuestion: (question: string, memory: AiChatMemory) => Promise<AIChatResponse>
}) {
  const [question, setQuestion] = useState(initialQuestion)
  const [turns, setTurns] = useState<AIConversationTurn[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  // Ngữ cảnh đang nhớ (năm học / học kỳ / học phần) của cuộc trò chuyện đang mở.
  const [followUpContext, setFollowUpContext] = useState<ChatFollowUpContext | null>(null)
  const dirty = useRef(false)
  const nextId = useRef(1)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const latestTurnRef = useRef<HTMLElement>(null)
  const latestTurnId = turns.at(-1)?.id
  const activeConversation = conversations.find((c) => c.id === activeId) ?? null

  // Mở lại cuộc trò chuyện theo đường dẫn ?c=<id> (tải lại trang, nút Back/Forward).
  useEffect(() => {
    const saved = readConversations()
    setConversations(saved)
    const restore = () => {
      const id = conversationIdFromUrl()
      const found = id ? saved.find((c) => c.id === id) : undefined
      if (found) showConversation(found)
    }
    restore()
    const onPopState = () => {
      const id = conversationIdFromUrl()
      const found = id ? readConversations().find((c) => c.id === id) : undefined
      if (found) showConversation(found)
      else resetChat()
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
     
  }, [])

  useEffect(() => {
    if (latestTurnId !== undefined) {
      latestTurnRef.current?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [latestTurnId])

  // Lưu cuộc trò chuyện sau mỗi câu trả lời (không lưu khi chỉ mở lại cuộc trò chuyện cũ).
  useEffect(() => {
    if (!dirty.current || !activeId || turns.some((t) => t.state === 'processing')) return
    dirty.current = false
    const stored = toStoredTurns(turns)
    if (stored.length === 0) return
    const existing = readConversations().find((c) => c.id === activeId)
    const now = new Date().toISOString()
    setConversations(
      saveConversation({
        id: activeId,
        title: existing?.title ?? conversationTitle(stored[0]?.question ?? 'Cuộc trò chuyện'),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        turns: stored,
        context: followUpContext ?? undefined,
      })
    )
  }, [turns, activeId, followUpContext])

  const ask = useMutation({
    meta: { readOnly: true },
    mutationFn: async ({ text, memory }: { id: number; text: string; memory: AiChatMemory }) => {
      const started = performance.now()
      const result = await askQuestion(text, memory)
      return { result, durationMs: Math.round(performance.now() - started) }
    },
    onSuccess: ({ result, durationMs }, { id, text }) => {
      const derived = deriveFollowUpContext(result)
      if (derived) setFollowUpContext(derived)
      dirty.current = true
      setTurns((prev) =>
        prev.map((t) => (t.id === id ? { ...t, state: 'done', result, durationMs } : t))
      )
      addQueryHistory({
        id: `q_${Date.now()}`,
        question: text,
        status: result.status === 'OK' || result.answer ? 'COMPLETED' : 'NO_DATA',
        sql: null,
        rowCount: result.domain_results?.length ?? 0,
        durationMs,
        askedAt: new Date().toISOString(),
      })
    },
    onError: (error, { id, text }) => {
      const message = getApiErrorMessage(
        error,
        'Chưa thể trả lời câu hỏi lúc này. Vui lòng thử lại.'
      )
      dirty.current = true
      setTurns((prev) =>
        prev.map((t) => (t.id === id ? { ...t, state: 'error', error: message } : t))
      )
      addQueryHistory({
        id: `q_${Date.now()}`,
        question: text,
        status: 'FAILED',
        sql: null,
        rowCount: 0,
        durationMs: 0,
        askedAt: new Date().toISOString(),
        error: message,
      })
    },
  })

  function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || ask.isPending) return
    if (!activeId) {
      const id = newConversationId()
      setActiveId(id)
      setConversationUrl(id, 'replace')
    }
    const memory: AiChatMemory = {
      history: buildChatHistory(turns),
      context: followUpContext,
    }
    const id = nextId.current++
    setTurns((prev) => [
      ...prev,
      { id, question: trimmed, state: 'processing', askedAt: new Date().toISOString() },
    ])
    setQuestion('')
    composerRef.current?.focus({ preventScroll: true })
    ask.mutate({ id, text: trimmed, memory })
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send(question)
  }

  function resetChat() {
    setActiveId(null)
    setTurns([])
    setQuestion('')
    setFollowUpContext(null)
  }

  function startNewChat() {
    resetChat()
    setConversationUrl(null, 'push')
    composerRef.current?.focus()
  }

  /** Hiện lại toàn bộ lượt hỏi–đáp và ngữ cảnh đã nhớ của cuộc trò chuyện. */
  function showConversation(conversation: Conversation) {
    setActiveId(conversation.id)
    setTurns(conversation.turns.map((t) => ({ ...t })))
    nextId.current = Math.max(0, ...conversation.turns.map((t) => t.id)) + 1
    setFollowUpContext(conversation.context ?? null)
    setQuestion('')
  }

  function openConversation(conversation: Conversation) {
    if (ask.isPending || conversation.id === activeId) return
    showConversation(conversation)
    setConversationUrl(conversation.id, 'push')
    composerRef.current?.focus({ preventScroll: true })
  }

  function removeConversation(id: string) {
    setConversations(deleteConversation(id))
    setConfirmDeleteId(null)
    if (id === activeId) startNewChat()
  }

  function commitRename() {
    if (editing) setConversations(renameConversation(editing.id, editing.title))
    setEditing(null)
  }

  const groups = useMemo(
    () => groupConversations(searchConversations(conversations, search)),
    [conversations, search]
  )

  return (
    <div className="isolate grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)]">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <Image
          src={campus}
          alt=""
          fill
          sizes="100vw"
          className="scale-[1.02] object-cover object-bottom blur-[2px]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/85 via-background/80 to-background/70" />
      </div>

      <section
        className={`flex min-h-[calc(100dvh-var(--workspace-header-height)-2.75rem)] min-w-0 flex-col lg:col-start-2 lg:row-start-1 ${turns.length === 0 ? 'justify-center py-8' : ''}`}
      >
        <h1 className="sr-only">Hỏi UniLake AI</h1>

        {turns.length > 0 && activeConversation && (
          <p className="mx-auto w-full max-w-3xl truncate px-4 pt-4 text-sm font-semibold text-foreground/80 sm:px-8">
            {activeConversation.title}
          </p>
        )}

        {turns.length === 0 && (
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pb-5 sm:px-8 sm:pb-7">
            <Image
              src={logo}
              alt=""
              width={104}
              height={104}
              className="size-20 object-contain sm:size-[104px]"
            />
            <h2 className="mt-3 text-center text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {domain.code === 'all'
                ? 'Bạn muốn hỏi gì về dữ liệu?'
                : `Bạn muốn hỏi gì về ${domain.shortLabel}?`}
            </h2>
            <p className="mt-2 max-w-md text-center text-sm leading-relaxed text-foreground/90">
              Phân tích vấn đề, đề xuất giải pháp và hỗ trợ ra quyết định dựa trên dữ liệu.
            </p>
            {contextError && (
              <p
                role="alert"
                className="mt-3 flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs font-medium text-rose-700"
              >
                <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
                {contextError}
              </p>
            )}
            {!contextLoading && suggestions.length > 0 && (
              <ul
                aria-label="Câu hỏi gợi ý"
                className="mt-6 grid w-full max-w-2xl gap-2 sm:grid-cols-2"
              >
                {suggestions.map((item) => (
                  <li key={item} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => send(item)}
                      className="flex size-full min-h-12 items-center justify-between gap-2 rounded-2xl border bg-card/95 px-4 py-3 text-left text-sm font-medium text-card-foreground shadow-sm transition-colors hover:border-primary/30 hover:bg-accent"
                    >
                      <span>{item}</span>
                      <ArrowUpRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {turns.length > 0 && (
          <div
            role="log"
            aria-label="Cuộc hội thoại"
            className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-6 sm:px-8"
          >
            {turns.map((turn) => (
              <article
                key={turn.id}
                ref={turn.id === latestTurnId ? latestTurnRef : null}
                className="scroll-mt-20 space-y-4"
              >
                <div className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap rounded-3xl bg-sidebar px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">
                    {turn.question}
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <Image
                    src={logo}
                    alt=""
                    width={32}
                    height={32}
                    className="mt-1 size-8 shrink-0 object-contain"
                  />
                  <div className="min-w-0 flex-1 space-y-3 rounded-2xl border bg-card/95 p-4 shadow-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <h2 className="text-sm font-semibold text-foreground">UniLake AI</h2>
                      {turn.durationMs != null && (
                        <span className="text-xs text-muted-foreground">
                          Trả lời trong {turn.durationMs.toLocaleString('vi-VN')} ms
                        </span>
                      )}
                    </div>
                    {turn.state === 'processing' && (
                      <LoadingState label="Đang phân tích dữ liệu và tổng hợp khuyến nghị…" />
                    )}
                    {turn.state === 'error' && (
                      <div className="space-y-2">
                        <p className="flex items-start gap-2 text-sm font-medium text-rose-700">
                          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                          {turn.error}
                        </p>
                        <button
                          type="button"
                          onClick={() => send(turn.question)}
                          disabled={ask.isPending}
                          className="text-sm font-semibold text-primary hover:underline disabled:opacity-60"
                        >
                          Thử lại
                        </button>
                      </div>
                    )}
                    {turn.state === 'done' && turn.result && (
                      <AIResponseRenderer
                        response={turn.result}
                        aiContext={aiContext}
                        onRetry={() => send(turn.question)}
                        onFollowUp={(nextQ) => send(nextQ)}
                        isBusy={ask.isPending}
                      />
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div
          className={
            turns.length === 0
              ? 'mx-auto w-full max-w-3xl px-4 sm:px-8'
              : 'sticky bottom-0 z-10 bg-gradient-to-t from-background/95 via-background/80 to-transparent px-4 pb-4 pt-6 sm:px-8'
          }
        >
          {followUpContext && turns.length > 0 && (
            <div className="mx-auto mb-2 flex w-full max-w-3xl items-center gap-2 px-1">
              <span
                data-testid="remembered-context"
                className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-primary/20 bg-card/95 px-3 py-1 text-xs text-foreground shadow-sm"
                title="UniLake AI dùng ngữ cảnh này cho câu hỏi tiếp theo"
              >
                <Brain className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="text-muted-foreground">Đang nhớ:</span>
                <span className="truncate font-medium">{contextLabel(followUpContext)}</span>
              </span>
              <button
                type="button"
                onClick={() => setFollowUpContext(null)}
                className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Bỏ ngữ cảnh
              </button>
            </div>
          )}
          <form
            onSubmit={onSubmit}
            className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-3xl border bg-card p-2 pl-4 shadow-md focus-within:border-primary/50"
          >
            <label htmlFor="ask-input" className="sr-only">
              Bạn đang cần hỗ trợ quyết định điều gì?
            </label>
            <textarea
              ref={composerRef}
              id="ask-input"
              rows={1}
              className="max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-sm leading-5 text-foreground [field-sizing:content] placeholder:text-muted-foreground focus-visible:outline-none"
              placeholder="Bạn đang cần hỗ trợ quyết định điều gì?"
              value={question}
              maxLength={2000}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
            />
            <button
              type="submit"
              disabled={ask.isPending || !question.trim()}
              aria-busy={ask.isPending}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
              aria-label="Gửi câu hỏi"
            >
              <ArrowUp className="size-5" aria-hidden="true" />
            </button>
          </form>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            UniLake AI nhớ các câu hỏi trước trong cùng cuộc trò chuyện. Số liệu luôn được kiểm tra
            lại theo quyền của bạn.
          </p>
        </div>
      </section>

      <aside
        aria-label="Điều khiển và lịch sử chat"
        className="flex max-h-96 min-w-0 flex-col gap-3 rounded-2xl border bg-card/80 p-3 shadow-sm backdrop-blur lg:sticky lg:top-[calc(var(--workspace-header-height)+1.25rem)] lg:col-start-1 lg:row-start-1 lg:max-h-[calc(100dvh-var(--workspace-header-height)-2.75rem)] lg:self-start"
      >
        <button
          type="button"
          disabled={ask.isPending}
          onClick={startNewChat}
          className="flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-primary/20 bg-accent px-3 text-sm font-semibold text-accent-foreground transition-colors hover:border-primary/50 disabled:opacity-60"
        >
          <SquarePen className="size-4" aria-hidden="true" />
          Chat mới
        </button>

        <label className="relative block shrink-0">
          <span className="sr-only">Tìm cuộc trò chuyện</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm cuộc trò chuyện"
            className="h-9 w-full rounded-xl border bg-background/70 pl-9 pr-3 text-sm placeholder:text-muted-foreground focus-visible:border-primary/50 focus-visible:outline-none"
          />
        </label>

        <nav
          aria-label="Cuộc trò chuyện đã lưu"
          className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1"
        >
          {conversations.length === 0 ? (
            <p className="flex items-start gap-2 px-2 py-1 text-xs leading-relaxed text-muted-foreground">
              <History className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Các cuộc trò chuyện sẽ được lưu ở đây để bạn mở lại và hỏi tiếp.
            </p>
          ) : groups.length === 0 ? (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              Không tìm thấy cuộc trò chuyện.
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="mb-3">
                <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map((conversation) => {
                    const active = conversation.id === activeId
                    if (editing?.id === conversation.id) {
                      return (
                        <li key={conversation.id}>
                          <form
                            onSubmit={(event) => {
                              event.preventDefault()
                              commitRename()
                            }}
                            className="flex items-center gap-1 rounded-lg bg-background px-1"
                          >
                            <input
                              autoFocus
                              aria-label="Tên cuộc trò chuyện"
                              value={editing.title}
                              maxLength={80}
                              onChange={(event) =>
                                setEditing({ id: conversation.id, title: event.target.value })
                              }
                              onKeyDown={(event) => event.key === 'Escape' && setEditing(null)}
                              className="h-8 min-w-0 flex-1 bg-transparent px-1 text-sm focus-visible:outline-none"
                            />
                            <button type="submit" aria-label="Lưu tên" className="p-1 text-primary">
                              <Check className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Hủy đổi tên"
                              onClick={() => setEditing(null)}
                              className="p-1 text-muted-foreground"
                            >
                              <X className="size-4" />
                            </button>
                          </form>
                        </li>
                      )
                    }
                    if (confirmDeleteId === conversation.id) {
                      return (
                        <li
                          key={conversation.id}
                          className="space-y-1.5 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800"
                        >
                          <p>Xóa “{conversation.title}”? Không thể hoàn tác.</p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => removeConversation(conversation.id)}
                              className="rounded-md bg-rose-600 px-2 py-1 font-semibold text-white"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md px-2 py-1 font-semibold"
                            >
                              Hủy
                            </button>
                          </div>
                        </li>
                      )
                    }
                    return (
                      <li
                        key={conversation.id}
                        className={`group flex items-center rounded-lg transition-colors ${active ? 'bg-accent text-accent-foreground' : 'hover:bg-background/80'}`}
                      >
                        <button
                          type="button"
                          onClick={() => openConversation(conversation)}
                          disabled={ask.isPending && !active}
                          aria-current={active ? 'page' : undefined}
                          title={conversation.title}
                          className="min-w-0 flex-1 truncate p-2 text-left text-sm disabled:opacity-60"
                        >
                          {conversation.title}
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`Tùy chọn cho ${conversation.title}`}
                            className={`mr-1 rounded-md p-1 text-muted-foreground hover:bg-card hover:text-foreground focus-visible:opacity-100 data-[state=open]:opacity-100 ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onSelect={() =>
                                setEditing({ id: conversation.id, title: conversation.title })
                              }
                            >
                              <Pencil className="mr-2 size-4" />
                              Đổi tên
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => setConfirmDeleteId(conversation.id)}
                              className="text-rose-600 focus:text-rose-700"
                            >
                              <Trash2 className="mr-2 size-4" />
                              Xóa
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))
          )}
        </nav>
        <p className="shrink-0 border-t pt-2 text-[11px] leading-snug text-muted-foreground">
          Lưu trên trình duyệt này, chỉ bạn xem được.
        </p>
      </aside>
    </div>
  )
}

const CONVERSATION_PARAM = 'c'

function conversationIdFromUrl(): string | null {
  try {
    return new URL(window.location.href).searchParams.get(CONVERSATION_PARAM)
  } catch {
    return null
  }
}

/** Mỗi cuộc trò chuyện có đường dẫn riêng (?c=<id>), giống ChatGPT. */
function setConversationUrl(id: string | null, mode: 'push' | 'replace') {
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.get(CONVERSATION_PARAM) === id) return
    if (id) url.searchParams.set(CONVERSATION_PARAM, id)
    else url.searchParams.delete(CONVERSATION_PARAM)
    const next = url.pathname + url.search + url.hash
    if (mode === 'push') window.history.pushState(window.history.state, '', next)
    else window.history.replaceState(window.history.state, '', next)
  } catch {
    // Không đổi được địa chỉ: cuộc trò chuyện vẫn hoạt động bình thường.
  }
}

function contextLabel(context: ChatFollowUpContext): string {
  return [
    context.academic_year && `Năm học ${context.academic_year}`,
    context.semester_code && `Học kỳ ${context.semester_code}`,
    context.course_code && `Học phần ${context.course_code}`,
  ]
    .filter(Boolean)
    .join(' · ')
}
