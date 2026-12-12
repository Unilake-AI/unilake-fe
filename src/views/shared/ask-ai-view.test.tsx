import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { API_AiChat, API_AiWhatIf, API_GetAiContext } from '@/api/shared/ai'
import { DomainProvider } from '@/hooks/use-domain'
import { getSuggestedQuestionsForContext } from '@/lib/ai-suggestions'
import type { AIChatResponse, AIContextResponse } from '@/types/ai'

import { AskAiView } from './ask-ai-view'

vi.mock('@/api/shared/ai', () => ({
  API_GetAiContext: vi.fn(),
  API_AiChat: vi.fn(),
  API_AiWhatIf: vi.fn(),
}))

afterEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
})

const ACADEMIC_MANAGER_CONTEXT: AIContextResponse = {
  roles: ['ACADEMIC_MANAGER'],
  allowed_domains: ['academic'],
  allowed_capabilities: ['decision_support', 'analytics_query', 'what_if'],
  allowed_tools: ['get_academic_overview', 'what_if_academic_pending_grade_outcome'],
  allowed_data_sources: ['gold_academic'],
  tool_availability: {
    get_academic_overview: 'AVAILABLE',
    what_if_academic_pending_grade_outcome: 'AVAILABLE',
  },
}

const DECISION_SUPPORT_RESPONSE: AIChatResponse = {
  request_id: 'req-ds-1',
  status: 'OK',
  answer: 'Phân tích chi tiết về các học phần có tỷ lệ không đạt cao.',
  intent: 'decision_support',
  domain_results: [
    { course_code: 'CS101', fail_rate: 28 },
    { course_code: 'MA102', fail_rate: 22 },
  ],
  findings: ['CS101 có tỷ lệ không đạt 28%'],
  recommendations: [],
  evidence: [
    {
      evidence_id: 'ev-1',
      dataset_key: 'academic_grades',
      dataset_id: 1,
      domain: 'academic',
      scope: 'department',
      gold_snapshot_id: 'gold-snap-01',
      silver_snapshot_id: 'silver-snap-01',
      recipe_version: 'v1',
      published_at: '2026-12-01T00:00:00Z',
      metric_key: 'fail_rate',
      metric_value: 28,
      counting_unit: '%',
      dimensions: {},
      filters_applied: {},
      row_count: 120,
    },
  ],
  limitations: ['Chưa có dữ liệu điểm danh chi tiết'],
  executed_tools: ['get_academic_overview'],
  requires_human_review: true,
  provider: 'mock-provider',
  model: 'deterministic-v1',
  fallback_used: true,
  decision_support: {
    metadata: {
      result_id: 'res-1',
      use_case_id: 'academic_course_review',
      domain: 'academic',
      policy_version: '1.0',
      recommendation_level: 'LEVEL_2_QUALITATIVE',
      persisted: false,
    },
    status: 'PARTIAL_AVAILABILITY',
    executive_summary: 'Cần ưu tiên rà soát học phần CS101 và tổ chức phụ đạo sớm.',
    decision_question: 'Học phần nào cần ưu tiên rà soát?',
    problem_identification: {
      summary: 'Tỷ lệ sinh viên không đạt tại CS101 vượt ngưỡng cảnh báo.',
      affected_targets: ['CS101', 'MA102'],
      problem_priority: 'HIGH',
      decision_urgency: 'HIGH',
    },
    business_impact: {
      scope_description: 'Ảnh hưởng 120 sinh viên năm nhất.',
      quantified_metrics: { affected_students: 120, fail_rate_pct: 28 },
      impact_known: true,
    },
    supporting_evidence: [
      {
        evidence_id: 'se-1',
        source_type: 'GOLD',
        dataset_or_view: 'gold_academic_grades',
        snapshot_or_run_id: 'gold-snap-01',
        observed_fact: 'CS101 có 28% sinh viên chưa đạt.',
      },
    ],
    diagnostic_findings: {
      observed_facts: ['Tỷ lệ không đạt tăng 6% so với kỳ trước'],
      comparative_findings: ['Cao hơn trung bình khoa 10%'],
      associated_factors: ['Nhóm sinh viên chưa hoàn thành bài tập lớn'],
      missing_evidence: ['Thiếu dữ liệu chuyên cần'],
    },
    alternative_solutions: [
      {
        alternative_id: 'alt-1',
        title: 'Mở lớp phụ đạo và rà soát đề thi',
        description: 'Tổ chức lớp ôn tập cho nhóm sinh viên có nguy cơ.',
        pros: ['Triển khai nhanh trong học kỳ'],
        cons: ['Tăng giờ giảng của giảng viên'],
        preconditions: ['Xác nhận lịch giảng viên'],
        potential_risks: ['Tỷ lệ tham gia thấp nếu không bắt buộc'],
        feasibility_status: 'CONDITIONAL',
        reason_codes: ['NEEDS_RESOURCE_CHECK'],
        suggested_owner_role: 'ACADEMIC_MANAGER',
        approval_status: 'EXPERIMENTAL',
      },
    ],
    alternative_evaluation: {
      method: 'WSM/TOPSIS',
      evaluated: false,
      note: 'Thiếu dữ liệu chi phí nên chưa chấm điểm MCDA định lượng.',
      unmet_conditions: ['Chưa có ước tính chi phí triển khai'],
    },
    recommended_solution: {
      title: 'Mở lớp phụ đạo và rà soát đề thi',
      level: 'LEVEL_2_QUALITATIVE',
      summary: 'Ưu tiên can thiệp sớm cho CS101 trước kỳ thi cuối kỳ.',
    },
    recommendation_rationale: {
      observed_basis: ['Tỷ lệ không đạt CS101 đạt 28%'],
      rule_basis: ['Quy tắc cảnh báo học phần > 20% không đạt'],
    },
    action_plan: [
      {
        action_id: 'act-1',
        action_description: 'Rà soát phổ điểm giữa kỳ CS101',
        suggested_owner_role: 'ACADEMIC_MANAGER',
        owner_is_suggestion: true,
        timeline_hint: 'Trong 7 ngày tới',
        timeline_is_suggestion: true,
        requires_approval: true,
      },
    ],
    success_metrics: [
      {
        metric_id: 'sm-1',
        metric_name: 'Tỷ lệ đạt cuối kỳ',
        definition: 'Phần trăm sinh viên đạt học phần CS101',
        unit: '%',
        baseline_value: 72,
        target_value: 85,
        evaluation_period: 'Cuối học kỳ',
        data_source: 'gold_academic_grades',
      },
    ],
    evidence_strength: 'MODERATE',
    uncertainty: {
      evidence_strength: 'MODERATE',
      missing_data_notes: ['Thiếu dữ liệu chuyên cần'],
      sensitivity_warning: false,
    },
    limitations: ['Kết quả mang tính hỗ trợ quyết định'],
    requires_human_review: true,
  },
}

describe('AskAiView & Decision Support Renderer', () => {
  it('hiển thị đúng màn hình chào, gợi ý theo role, render Decision-first, What-if và lịch sử cục bộ', async () => {
    localStorage.setItem('user', JSON.stringify({ user_id: 10 }))
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    vi.mocked(API_GetAiContext).mockResolvedValue(ACADEMIC_MANAGER_CONTEXT)
    vi.mocked(API_AiChat).mockResolvedValueOnce(DECISION_SUPPORT_RESPONSE)
    vi.mocked(API_AiWhatIf).mockResolvedValueOnce({
      request_id: 'wif-1',
      scenario_id: 'academic_pending_grade_outcome',
      status: 'AVAILABLE',
      value_source: 'SCENARIO_ASSUMPTION',
      baseline_metrics: { pass_rate: 72 },
      scenario_parameters: { assumed_pass_rate: 0.7 },
      computed_results: { projected_pass_rate: 79 },
      differences: { pass_rate_delta: 7 },
      assumptions: ['Giả định 70% sinh viên chờ điểm đạt'],
      supporting_evidence: [],
      limitations: ['Kết quả giả định, không phải dự báo'],
    })

    render(
      <QueryClientProvider client={client}>
        <DomainProvider role="ACADEMIC_MANAGER">
          <AskAiView />
        </DomainProvider>
      </QueryClientProvider>
    )

    // Welcome screen description & placeholder
    expect(
      screen.getByText(
        'Phân tích vấn đề, đề xuất giải pháp và hỗ trợ ra quyết định dựa trên dữ liệu.'
      )
    ).toBeVisible()
    expect(screen.getByPlaceholderText('Bạn đang cần hỗ trợ quyết định điều gì?')).toBeVisible()

    // Role-aware suggestions from AIContextResponse
    const suggestionsList = await screen.findByRole('list', { name: 'Câu hỏi gợi ý' })
    const firstSuggestion = within(suggestionsList).getByRole('button', {
      name: 'Học phần nào cần ưu tiên rà soát?',
    })
    expect(firstSuggestion).toBeVisible()

    await user.click(firstSuggestion)
    expect(API_AiChat).toHaveBeenCalledWith('Học phần nào cần ưu tiên rà soát?', {
      history: [],
      context: null,
    })

    // Decision-first structured sections
    const conversation = within(screen.getByRole('log', { name: 'Cuộc hội thoại' }))
    expect(await conversation.findByTestId('decision-support-view')).toBeVisible()
    expect(conversation.getByTestId('recommended-solution')).toHaveTextContent(
      'Mở lớp phụ đạo và rà soát đề thi'
    )
    expect(conversation.getByTestId('problem-identification')).toHaveTextContent('CS101')
    expect(conversation.getByTestId('evidence-cards')).toHaveTextContent('120')
    expect(conversation.getByTestId('diagnostic-findings')).toHaveTextContent(
      'Thiếu dữ liệu chuyên cần'
    )
    expect(conversation.getByTestId('experimental-badge')).toHaveTextContent(
      'Thử nghiệm (EXPERIMENTAL)'
    )
    // Chưa chấm điểm xếp hạng thì không hiện khối xếp hạng.
    expect(conversation.queryByTestId('mcda-ranking')).not.toBeInTheDocument()
    expect(conversation.getByTestId('action-plan')).toHaveTextContent(
      'Rà soát phổ điểm giữa kỳ CS101'
    )
    expect(conversation.getByTestId('success-metrics')).toHaveTextContent('Tỷ lệ đạt cuối kỳ')
    // Thông tin kỹ thuật được thu gọn, không hiện mặc định.
    const technical = conversation.getByTestId('technical-details')
    expect(technical).not.toHaveAttribute('open')
    expect(within(technical).getByTestId('fallback-badge')).not.toBeVisible()
    expect(within(technical).getByTestId('diagnostic-findings')).not.toBeVisible()

    // Inline What-if Simulator interaction
    const whatIfSection = conversation.getByTestId('what-if-simulator')
    expect(whatIfSection).toHaveTextContent('Kết quả giả định — không phải dự báo')
    await user.click(within(whatIfSection).getByRole('button', { name: 'Chạy mô phỏng' }))
    expect(API_AiWhatIf).toHaveBeenCalledWith({
      scenario_id: 'academic_pending_grade_outcome',
      entity_filters: {},
      parameters: { assumed_pass_rate: 0.7 },
    })
    expect(await conversation.findByTestId('what-if-result')).toHaveTextContent('79')

    // Cuộc trò chuyện được lưu trong sidebar
    const history = within(
      screen.getByRole('complementary', { name: 'Điều khiển và lịch sử chat' })
    )
    expect(history.getByText('Hôm nay')).toBeVisible()
    expect(
      await history.findByRole('button', { name: 'Học phần nào cần ưu tiên rà soát?' })
    ).toBeVisible()
  })

  it('nhớ các lượt trước trong cùng cuộc trò chuyện và mở lại cuộc trò chuyện đã lưu', async () => {
    localStorage.setItem('user', JSON.stringify({ user_id: 11 }))
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.mocked(API_GetAiContext).mockResolvedValue(ACADEMIC_MANAGER_CONTEXT)
    const first: AIChatResponse = {
      ...DECISION_SUPPORT_RESPONSE,
      decision_support: null,
      answer: 'Học phần CS101 có tỷ lệ không đạt cao nhất.',
      recommendations: [
        {
          target_object: {
            course_code: 'CS101',
            academic_year: '2025-2026',
            semester_code: '2025-HK1',
          },
        },
      ],
    }
    const second: AIChatResponse = {
      ...first,
      answer: 'Tỷ lệ không đạt tập trung ở lớp L01.',
      recommendations: [],
    }
    vi.mocked(API_AiChat).mockResolvedValueOnce(first).mockResolvedValueOnce(second)

    const view = render(
      <QueryClientProvider client={client}>
        <DomainProvider role="ACADEMIC_MANAGER">
          <AskAiView />
        </DomainProvider>
      </QueryClientProvider>
    )
    const composer = screen.getByPlaceholderText('Bạn đang cần hỗ trợ quyết định điều gì?')
    await user.type(composer, 'Học phần nào trượt nhiều nhất?{Enter}')
    await screen.findByText('Học phần CS101 có tỷ lệ không đạt cao nhất.')
    await user.type(composer, 'Vì sao học phần đó trượt nhiều?{Enter}')
    await screen.findByText('Tỷ lệ không đạt tập trung ở lớp L01.')

    expect(API_AiChat).toHaveBeenLastCalledWith('Vì sao học phần đó trượt nhiều?', {
      history: [
        { role: 'user', content: 'Học phần nào trượt nhiều nhất?' },
        { role: 'assistant', content: 'Học phần CS101 có tỷ lệ không đạt cao nhất.' },
      ],
      context: { academic_year: '2025-2026', semester_code: '2025-HK1', course_code: 'CS101' },
    })

    const sidebar = within(
      screen.getByRole('complementary', { name: 'Điều khiển và lịch sử chat' })
    )
    await user.click(sidebar.getByRole('button', { name: 'Chat mới' }))
    expect(screen.queryByRole('log', { name: 'Cuộc hội thoại' })).not.toBeInTheDocument()

    // Tải lại trang: cuộc trò chuyện vẫn còn và mở lại được đầy đủ câu trả lời.
    view.unmount()
    render(
      <QueryClientProvider client={client}>
        <DomainProvider role="ACADEMIC_MANAGER">
          <AskAiView />
        </DomainProvider>
      </QueryClientProvider>
    )
    const reloaded = within(
      screen.getByRole('complementary', { name: 'Điều khiển và lịch sử chat' })
    )
    await user.click(
      await reloaded.findByRole('button', { name: 'Học phần nào trượt nhiều nhất?' })
    )
    const log = within(screen.getByRole('log', { name: 'Cuộc hội thoại' }))
    expect(log.getByText('Tỷ lệ không đạt tập trung ở lớp L01.')).toBeVisible()
  })

  it('bấm vào chat cũ thì vào đúng chat đó, có đường dẫn riêng và hỏi tiếp với ngữ cảnh cũ', async () => {
    localStorage.setItem('user', JSON.stringify({ user_id: 12 }))
    const saved = (id: string, title: string, course: string, answer: string, at: string) => ({
      id,
      title,
      createdAt: at,
      updatedAt: at,
      context: { academic_year: '2025-2026', semester_code: '2025-HK1', course_code: course },
      turns: [
        {
          id: 1,
          question: title,
          state: 'done',
          askedAt: at,
          result: { ...DECISION_SUPPORT_RESPONSE, decision_support: null, answer },
        },
      ],
    })
    const now = new Date()
    localStorage.setItem(
      'unilake.aiConversations:12',
      JSON.stringify([
        saved(
          'c_new',
          'Học phần CS101 thế nào?',
          'CS101',
          'CS101 có tỷ lệ không đạt 41,7%.',
          now.toISOString()
        ),
        saved(
          'c_old',
          'Học phần MA102 thế nào?',
          'MA102',
          'MA102 có tỷ lệ không đạt 22%.',
          new Date(now.getTime() - 1000).toISOString()
        ),
      ])
    )
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.mocked(API_GetAiContext).mockResolvedValue(ACADEMIC_MANAGER_CONTEXT)
    vi.mocked(API_AiChat).mockResolvedValueOnce({
      ...DECISION_SUPPORT_RESPONSE,
      decision_support: null,
      answer: 'MA102 có lớp L03 không đạt nhiều nhất.',
      recommendations: [],
    })

    render(
      <QueryClientProvider client={client}>
        <DomainProvider role="ACADEMIC_MANAGER">
          <AskAiView />
        </DomainProvider>
      </QueryClientProvider>
    )
    const sidebar = within(
      screen.getByRole('complementary', { name: 'Điều khiển và lịch sử chat' })
    )
    await user.click(await sidebar.findByRole('button', { name: 'Học phần MA102 thế nào?' }))

    expect(window.location.search).toContain('c=c_old')
    const log = within(screen.getByRole('log', { name: 'Cuộc hội thoại' }))
    expect(log.getByText('MA102 có tỷ lệ không đạt 22%.')).toBeVisible()
    expect(screen.getByTestId('remembered-context')).toHaveTextContent('Học phần MA102')

    await user.type(
      screen.getByPlaceholderText('Bạn đang cần hỗ trợ quyết định điều gì?'),
      'Lớp nào trượt nhiều nhất?{Enter}'
    )
    await log.findByText('MA102 có lớp L03 không đạt nhiều nhất.')
    expect(API_AiChat).toHaveBeenCalledWith('Lớp nào trượt nhiều nhất?', {
      history: [
        { role: 'user', content: 'Học phần MA102 thế nào?' },
        { role: 'assistant', content: 'MA102 có tỷ lệ không đạt 22%.' },
      ],
      context: { academic_year: '2025-2026', semester_code: '2025-HK1', course_code: 'MA102' },
    })
    // Câu hỏi mới được lưu vào đúng chat cũ, không tạo chat mới.
    const stored = JSON.parse(localStorage.getItem('unilake.aiConversations:12') ?? '[]') as {
      id: string
      turns: unknown[]
    }[]
    expect(stored).toHaveLength(2)
    expect(stored.find((c) => c.id === 'c_old')?.turns).toHaveLength(2)

    // Chat mới bỏ đường dẫn; nút Back quay lại đúng chat cũ.
    await user.click(sidebar.getByRole('button', { name: 'Chat mới' }))
    expect(window.location.search).not.toContain('c=')
    expect(screen.queryByTestId('remembered-context')).not.toBeInTheDocument()
    window.history.back()
    expect(await screen.findByText('MA102 có lớp L03 không đạt nhiều nhất.')).toBeVisible()
    expect(screen.getByTestId('remembered-context')).toHaveTextContent('Học phần MA102')
    window.history.replaceState(null, '', '/')
  })

  it('hiển thị thẻ quyết định bằng ngôn ngữ nghiệp vụ, ẩn thuật ngữ kỹ thuật', async () => {
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.mocked(API_GetAiContext).mockResolvedValue(ACADEMIC_MANAGER_CONTEXT)
    vi.mocked(API_AiChat).mockResolvedValueOnce({
      ...DECISION_SUPPORT_RESPONSE,
      answer: 'Giải thích dài của AI.',
      limitations: [
        'Đã xét 12 học phần đủ dữ liệu: không học phần nào vượt ngưỡng cảnh báo.',
        'Nguồn gold.course_performance ghi nhận giá trị định lượng=26.',
        'Trọng số thuộc chính sách thử nghiệm (exp-academic_course_review-v1), chưa phải quy định chính thức.',
      ],
      decision: {
        use_case_id: 'academic_course_review',
        decision_question: 'Học phần nào cần ưu tiên rà soát?',
        verdict: 'NO_ACTION',
        verdict_label: 'Chưa cần hành động',
        headline: 'Đã xét 12 học phần: chưa học phần nào có tỷ lệ không đạt vượt ngưỡng cảnh báo.',
        key_facts: [{ label: 'Học phần đã xét', value: '12', compare: 'đủ dữ liệu điểm' }],
        options: [],
        confidence: { level: 'Cao', reasons: ['Số liệu là kết quả thực tế đã công bố.'] },
        next_steps: [],
        follow_up_questions: ['Xem tỷ lệ đạt của tất cả học phần'],
        requires_human_review: false,
      },
    })

    render(
      <QueryClientProvider client={client}>
        <DomainProvider role="ACADEMIC_MANAGER">
          <AskAiView />
        </DomainProvider>
      </QueryClientProvider>
    )
    await user.type(
      screen.getByPlaceholderText('Bạn đang cần hỗ trợ quyết định điều gì?'),
      'Học phần nào cần ưu tiên rà soát?{Enter}'
    )
    const card = await screen.findByTestId('decision-card')
    expect(card).toHaveTextContent('Chưa cần hành động')
    expect(card).toHaveTextContent('chưa học phần nào có tỷ lệ không đạt vượt ngưỡng')
    expect(card).toHaveTextContent('Học phần đã xét12đủ dữ liệu điểm')
    expect(card).toHaveTextContent('Độ tin cậy: Cao')

    const notes = screen.getByTestId('business-notes')
    expect(notes).toHaveTextContent('Đã xét 12 học phần')
    expect(notes).toHaveTextContent(
      'Trọng số thuộc chính sách thử nghiệm, chưa phải quy định chính thức.'
    )
    expect(notes).not.toHaveTextContent('gold')
    expect(notes).not.toHaveTextContent('exp-academic')
    expect(screen.getByRole('button', { name: 'Xem tỷ lệ đạt của tất cả học phần' })).toBeVisible()
    // Khối Decision Support cũ không còn hiện song song với thẻ.
    expect(screen.queryByTestId('decision-support-view')).not.toBeInTheDocument()
    // Thứ tự: Vấn đề -> Minh chứng -> Đề xuất; không còn khối chi tiết kỹ thuật lặp lại.
    const order = ['decision-problem', 'decision-evidence', 'decision-proposal'].map((id) =>
      within(card).getByTestId(id)
    )
    for (let i = 1; i < order.length; i++) {
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    }
    expect(within(order[0]!).getByText('Chưa cần hành động')).toBeVisible()
    expect(order[2]).toHaveTextContent('Chưa cần hành động gì lúc này.')
    expect(screen.queryByTestId('technical-details')).not.toBeInTheDocument()
  })

  it('render ngắn gọn cho câu hỏi thống kê không có decision_support', async () => {
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    vi.mocked(API_GetAiContext).mockResolvedValue({
      roles: ['VIEWER'],
      allowed_domains: ['academic', 'admissions', 'hr'],
      allowed_capabilities: ['analytics_query'],
      allowed_tools: ['get_overview'],
      allowed_data_sources: ['gold'],
      tool_availability: { get_overview: 'AVAILABLE' },
    })
    vi.mocked(API_AiChat).mockResolvedValueOnce({
      request_id: 'req-stat-1',
      status: 'OK',
      answer: 'Tổng số sinh viên đang học hiện tại là **12.500** sinh viên.',
      intent: 'analytics_query',
      domain_results: [{ faculty: 'CNTT', students: 3200 }],
      findings: [],
      recommendations: [],
      evidence: [],
      limitations: [],
      executed_tools: ['get_overview'],
      provider: 'mock-provider',
      model: 'mock-v1',
      decision_support: null,
    })

    render(
      <QueryClientProvider client={client}>
        <DomainProvider role="VIEWER">
          <AskAiView />
        </DomainProvider>
      </QueryClientProvider>
    )

    const composer = screen.getByPlaceholderText('Bạn đang cần hỗ trợ quyết định điều gì?')
    await user.type(composer, 'Tổng số sinh viên đang học?{Enter}')

    const conversation = within(screen.getByRole('log', { name: 'Cuộc hội thoại' }))
    expect(await conversation.findByTestId('statistical-response-view')).toBeVisible()
    expect(conversation.queryByTestId('decision-support-view')).not.toBeInTheDocument()
    expect(conversation.queryByTestId('what-if-simulator')).not.toBeInTheDocument()
  })

  it('hiển thị lỗi xác thực hoặc lỗi hệ thống rõ ràng khi AI Context / Chat thất bại', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.mocked(API_GetAiContext).mockRejectedValueOnce(new Error('Unauthorized'))

    render(
      <QueryClientProvider client={client}>
        <DomainProvider role="ACADEMIC_MANAGER">
          <AskAiView />
        </DomainProvider>
      </QueryClientProvider>
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không thể tải ngữ cảnh quyền hạn AI'
    )
    expect(screen.queryByRole('list', { name: 'Câu hỏi gợi ý' })).not.toBeInTheDocument()
  })

  it('tạo câu hỏi gợi ý phù hợp cho toàn bộ 9 roles và không gợi ý khi thiếu quyền', () => {
    const allNineRoles = [
      { role: 'ACADEMIC_MANAGER', domains: ['academic'] },
      { role: 'ADMISSIONS_MANAGER', domains: ['admissions'] },
      { role: 'HR_MANAGER', domains: ['hr'] },
      { role: 'ACADEMIC_STAFF', domains: ['academic'] },
      { role: 'ADMISSIONS_STAFF', domains: ['admissions'] },
      { role: 'HR_STAFF', domains: ['hr'] },
      { role: 'VIEWER', domains: ['academic', 'admissions', 'hr'] },
      { role: 'DATA_ADMIN', domains: ['academic', 'admissions', 'hr'] },
      { role: 'ADMIN', domains: ['academic', 'admissions', 'hr'] },
    ]

    for (const item of allNineRoles) {
      const suggestions = getSuggestedQuestionsForContext({
        roles: [item.role],
        allowed_domains: item.domains,
        allowed_capabilities: ['decision_support'],
        allowed_tools: ['tool_1'],
        allowed_data_sources: ['gold'],
        tool_availability: {},
      })
      expect(suggestions.length).toBeGreaterThan(0)
    }

    // Không có capability/tool -> không gợi ý
    expect(
      getSuggestedQuestionsForContext({
        roles: ['ACADEMIC_MANAGER'],
        allowed_domains: ['academic'],
        allowed_capabilities: [],
        allowed_tools: [],
        allowed_data_sources: [],
        tool_availability: {},
      })
    ).toEqual([])
  })
})
