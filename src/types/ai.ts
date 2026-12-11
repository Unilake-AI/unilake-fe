export type ApprovalStatus = 'EXPERIMENTAL' | 'EXPERT_APPROVED' | 'APPROVED_PRODUCTION'

export type DecisionStatus =
  | 'AVAILABLE'
  | 'PARTIAL_AVAILABILITY'
  | 'INSUFFICIENT_DATA'
  | 'SOURCE_UNAVAILABLE'
  | 'NEEDS_CLARIFICATION'
  | 'FORBIDDEN'
  | 'UNSUPPORTED_USE_CASE'

export type EvidenceStrength = 'STRONG' | 'MODERATE' | 'WEAK' | 'INSUFFICIENT'

export type FeasibilityStatus =
  'FEASIBLE' | 'CONDITIONAL' | 'INFEASIBLE' | 'INSUFFICIENT_EVIDENCE' | 'REQUIRES_APPROVAL'

export type PriorityLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN'

export type PublicationGateStatus =
  | 'AVAILABLE'
  | 'NO_PUBLISHED_DATA'
  | 'NO_MATCHING_DATA'
  | 'STALE_DATA'
  | 'FORBIDDEN'
  | 'UNSUPPORTED_METRIC'
  | 'SOURCE_UNAVAILABLE'

export type RecommendationLevel =
  'LEVEL_1_RULE_BASED' | 'LEVEL_2_QUALITATIVE' | 'LEVEL_3_QUANTITATIVE'

export type ValueSource =
  'OBSERVED_DATA' | 'COMPUTED_METRIC' | 'EXPERT_INPUT' | 'APPROVED_POLICY' | 'SCENARIO_ASSUMPTION'

export interface AIContextResponse {
  roles: string[]
  allowed_domains: string[]
  allowed_capabilities: string[]
  allowed_tools: string[]
  allowed_data_sources: string[]
  tool_availability: Record<string, string>
}

export interface EvidenceItem {
  evidence_id?: string
  dataset_key: string
  dataset_id: number
  domain: string
  scope: string
  gold_snapshot_id: string
  silver_snapshot_id: string
  recipe_version: string
  published_at: string
  metric_key: string
  metric_value: number
  counting_unit: string
  dimensions: Record<string, unknown>
  filters_applied: Record<string, unknown>
  row_count: number
  freshness_warning?: boolean
  data_coverage?: string | null
  limitations?: string[]
}

export interface GovernanceEvidenceItem {
  evidence_id?: string
  source_type: string
  view_key: string
  dataset_id?: number | null
  domain?: string | null
  job_id?: string | null
  cleaning_run_id?: string | null
  snapshot_id?: string | null
  error_code?: string | null
  metric_value?: number | null
  observed_at: string
  filters_applied: Record<string, unknown>
  limitations?: string[]
}

export type AnyEvidenceItem = EvidenceItem | GovernanceEvidenceItem

export interface DecisionMetadata {
  result_id: string
  use_case_id: string
  domain: string
  policy_version: string
  recommendation_level: RecommendationLevel
  persisted?: boolean
}

export interface ProblemIdentification {
  summary: string
  affected_targets?: string[]
  problem_priority?: PriorityLevel
  decision_urgency?: PriorityLevel
  triggered_rule_ids?: string[]
}

export interface BusinessImpact {
  scope_description: string
  quantified_metrics?: Record<string, unknown>
  impact_known?: boolean
}

export interface SupportingEvidence {
  evidence_id: string
  source_type: string
  dataset_or_view: string
  snapshot_or_run_id?: string | null
  observed_fact: string
}

export interface DiagnosticFindingSummary {
  observed_facts?: string[]
  comparative_findings?: string[]
  associated_factors?: string[]
  missing_evidence?: string[]
}

export interface AlternativeSolution {
  alternative_id: string
  title: string
  description?: string
  pros?: string[]
  cons?: string[]
  preconditions?: string[]
  potential_risks?: string[]
  missing_evidence?: string[]
  feasibility_status?: FeasibilityStatus
  reason_codes?: string[]
  suggested_owner_role?: string
  policy_version?: string
  approval_status?: ApprovalStatus
}

export interface MCDARankingItem {
  alternative_id: string
  title?: string
  rank: number
  wsm_score?: number | null
  topsis_score?: number | null
  score?: number | null
}

export interface SensitivityAnalysisResult {
  stable?: boolean
  rank_reversals?: string[]
  weight_perturbations?: Array<{
    criterion?: string
    delta?: number | string
    top_alternative?: string
    changed?: boolean
  }>
  summary?: string
  notes?: string[]
}

export interface AlternativeEvaluation {
  method: string
  evaluated?: boolean
  note?: string
  rankings?: MCDARankingItem[]
  unmet_conditions?: string[]
  qualitative_summary?: string
  sensitivity_analysis?: SensitivityAnalysisResult | null
}

export interface RecommendedSolution {
  title: string
  level: RecommendationLevel
  summary: string
}

export interface RecommendationRationale {
  observed_basis?: string[]
  computed_basis?: string[]
  rule_basis?: string[]
}

export interface ActionPlanItem {
  action_id: string
  action_description: string
  suggested_owner_role: string
  owner_is_suggestion?: boolean
  prerequisites?: string[]
  timeline_hint: string
  timeline_is_suggestion?: boolean
  required_resources?: string | null
  success_metrics?: string[]
  evidence_references?: string[]
  requires_approval?: boolean
}

export interface SuccessMetric {
  metric_id: string
  metric_name: string
  definition: string
  unit: string
  baseline_value?: number | null
  target_value?: number | null
  evaluation_period: string
  data_source: string
  comparability_constraints?: string[]
}

export interface DecisionUncertainty {
  evidence_strength: EvidenceStrength
  problem_evidence_strength?: EvidenceStrength
  diagnostic_evidence_strength?: EvidenceStrength
  solution_evidence_strength?: EvidenceStrength
  missing_data_notes?: string[]
  sensitivity_warning?: boolean
}

export interface DecisionSupportResult {
  metadata: DecisionMetadata
  status: DecisionStatus
  executive_summary: string
  decision_question: string
  problem_identification: ProblemIdentification
  business_impact: BusinessImpact
  supporting_evidence?: SupportingEvidence[]
  diagnostic_findings?: DiagnosticFindingSummary | null
  alternative_solutions?: AlternativeSolution[]
  alternative_evaluation: AlternativeEvaluation
  recommended_solution?: RecommendedSolution | null
  recommendation_rationale: RecommendationRationale
  action_plan?: ActionPlanItem[]
  success_metrics?: SuccessMetric[]
  evidence_strength: EvidenceStrength
  uncertainty: DecisionUncertainty
  assumptions?: string[]
  limitations?: string[]
  requires_human_review?: boolean
}

export interface ChatFollowUpContext {
  academic_year?: string
  semester_code?: string
  course_code?: string
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface AIChatRequest {
  message: string
  context?: ChatFollowUpContext | null
  history?: ChatHistoryTurn[]
}

export interface PresentationPolicy {
  show_evidence_cards: boolean
  show_chart: boolean
  show_table: boolean
  show_technical_metadata: boolean
  collapse_sources: boolean
}

export type DecisionVerdict = 'ACT_NOW' | 'MONITOR' | 'NO_ACTION' | 'NEED_DATA'

export interface DecisionKeyFact {
  label: string
  value: string
  compare?: string | null
  source?: string | null
}

export interface DecisionCardOption {
  option_id: string
  title: string
  description?: string
  benefits?: string[]
  risks?: string[]
  needs?: string[]
  feasibility: string
  owner?: string | null
  recommended?: boolean
  why?: string | null
}

export interface DecisionNextStep {
  action: string
  owner?: string | null
  timing?: string | null
  requires_approval?: boolean
  is_suggestion?: boolean
}

export type ChartTone = 'danger' | 'warning' | 'normal' | 'focus' | 'neutral'

/** Biểu đồ có mục đích: tiêu đề nói đo gì, takeaway nói nhìn vào thấy gì. */
export interface DecisionChart {
  title: string
  takeaway: string
  unit?: string
  bars: { label: string; value: number; display: string; note?: string | null; tone?: ChartTone }[]
  references?: { label: string; value: number; tone?: ChartTone }[]
  legend?: Partial<Record<ChartTone, string>>
}

/** Thẻ quyết định viết bằng ngôn ngữ nghiệp vụ, Backend dựng sẵn để hiển thị mặc định. */
export interface DecisionCard {
  use_case_id: string
  decision_question: string
  verdict: DecisionVerdict
  verdict_label: string
  headline: string
  key_facts?: DecisionKeyFact[]
  chart?: DecisionChart | null
  options?: DecisionCardOption[]
  confidence: { level: string; reasons?: string[] }
  next_steps?: DecisionNextStep[]
  watch_metric?: string | null
  follow_up_questions?: string[]
  requires_human_review?: boolean
}

export interface AIChatResponse {
  request_id: string
  status: string
  answer: string
  intent: string
  domain_results: Record<string, unknown>[]
  findings: string[]
  recommendations: Record<string, unknown>[]
  evidence: AnyEvidenceItem[]
  limitations: string[]
  executed_tools: string[]
  requires_human_review?: boolean
  provider: string
  model: string
  fallback_used?: boolean
  decision_support?: DecisionSupportResult | null
  decision?: DecisionCard | null
  presentation?: PresentationPolicy | null
}

export interface AnalyticsQueryRequest {
  tool_name: string
  arguments?: Record<string, unknown>
}

export interface AnalyticsQueryResponse {
  request_id: string
  status: PublicationGateStatus
  data: Record<string, unknown>[]
  evidence: AnyEvidenceItem[]
  limitations: string[]
  decision_support?: DecisionSupportResult | null
}

export interface AIRecommendationsParams {
  use_case_id: string
  academic_year?: string
  semester_code?: string
  course_code?: string
  domain?: string
  dataset_id?: number
  limit?: number
}

export interface WhatIfRequest {
  scenario_id: string
  entity_filters?: Record<string, unknown>
  parameters?: Record<string, number>
}

export interface WhatIfResponse {
  request_id: string
  scenario_id: string
  status: string
  value_source?: ValueSource
  baseline_metrics: Record<string, unknown>
  scenario_parameters: Record<string, number>
  computed_results: Record<string, unknown>
  differences: Record<string, unknown>
  assumptions: string[]
  supporting_evidence: EvidenceItem[]
  limitations: string[]
  requires_human_review?: boolean
}

export interface AIConversationTurn {
  id: number
  question: string
  state: 'processing' | 'done' | 'error'
  result?: AIChatResponse
  error?: string
  durationMs?: number
  askedAt?: string
}
