import type { AIContextResponse } from '@/types/ai'

export interface SuggestedQuestionItem {
  text: string
  requiredDomain?: string
  requiredCapabilities?: string[]
}

const ROLE_SUGGESTION_MAP: Record<string, SuggestedQuestionItem[]> = {
  ACADEMIC_MANAGER: [
    { text: 'Học phần nào cần ưu tiên rà soát?', requiredDomain: 'academic' },
    { text: 'Vì sao tỷ lệ sinh viên không đạt cao?', requiredDomain: 'academic' },
    { text: 'Nên làm gì để cải thiện kết quả học tập?', requiredDomain: 'academic' },
    { text: 'Phòng Đào tạo cần ưu tiên xử lý vấn đề nào?', requiredDomain: 'academic' },
  ],
  ADMISSIONS_MANAGER: [
    {
      text: 'Ngành nào đang có tỷ lệ nhập học thấp cần ưu tiên rà soát?',
      requiredDomain: 'admissions',
    },
    {
      text: 'Vì sao tỷ lệ hồ sơ chờ xử lý tuyển sinh cao?',
      requiredDomain: 'admissions',
    },
    {
      text: 'Nên làm gì để cải thiện tỷ lệ nhập học theo phương thức xét tuyển?',
      requiredDomain: 'admissions',
    },
    {
      text: 'Phòng Tuyển sinh cần ưu tiên xử lý vấn đề nào?',
      requiredDomain: 'admissions',
    },
  ],
  HR_MANAGER: [
    {
      text: 'Đơn vị nào cần ưu tiên rà soát cơ cấu nhân sự và giảng viên?',
      requiredDomain: 'hr',
    },
    {
      text: 'Vì sao phân bổ nhân sự giữa các đơn vị chưa cân đối?',
      requiredDomain: 'hr',
    },
    {
      text: 'Nên làm gì để tối ưu cơ cấu đội ngũ hiện tại?',
      requiredDomain: 'hr',
    },
    {
      text: 'Phòng Nhân sự cần ưu tiên xử lý vấn đề nào?',
      requiredDomain: 'hr',
    },
  ],
  ACADEMIC_STAFF: [
    {
      text: 'Tình hình kết quả học tập theo chương trình đào tạo hiện tại như thế nào?',
      requiredDomain: 'academic',
    },
    {
      text: 'Học phần nào có số lượng sinh viên chưa đạt cần lưu ý?',
      requiredDomain: 'academic',
    },
    {
      text: 'Tổng quan số sinh viên theo trạng thái học tập đã công bố?',
      requiredDomain: 'academic',
    },
  ],
  ADMISSIONS_STAFF: [
    {
      text: 'Tình trạng hồ sơ tuyển sinh chờ xử lý hiện tại như thế nào?',
      requiredDomain: 'admissions',
    },
    {
      text: 'Phân bố hồ sơ theo phương thức xét tuyển đã công bố?',
      requiredDomain: 'admissions',
    },
    {
      text: 'Ngành nào có tỷ lệ nhập học cần rà soát?',
      requiredDomain: 'admissions',
    },
  ],
  HR_STAFF: [
    {
      text: 'Thống kê cơ cấu nhân sự theo phòng ban và trạng thái làm việc?',
      requiredDomain: 'hr',
    },
    {
      text: 'Đơn vị nào có số lượng giảng viên cần rà soát?',
      requiredDomain: 'hr',
    },
    {
      text: 'Cơ cấu học vị đội ngũ hiện hành như thế nào?',
      requiredDomain: 'hr',
    },
  ],
  VIEWER: [
    { text: 'Tổng quan các chỉ số trọng yếu đã công bố hiện nay như thế nào?' },
    { text: 'Lĩnh vực nào đang có vấn đề nổi bật cần ưu tiên theo dõi?' },
    { text: 'So sánh tình hình tuyển sinh và kết quả học tập hiện tại?' },
  ],
  DATA_ADMIN: [
    { text: 'Pipeline hoặc bộ dữ liệu nào đang có sự cố cần ưu tiên xử lý?' },
    { text: 'Tình trạng chất lượng dữ liệu và lỗi làm sạch nổi bật hiện tại?' },
    { text: 'Nên ưu tiên khắc phục vấn đề dữ liệu ở lĩnh vực nào trước?' },
  ],
  ADMIN: [
    { text: 'Toàn hệ thống đang có vấn đề nổi bật nào cần ưu tiên xử lý?' },
    { text: 'Tổng quan các chỉ số nghiệp vụ và tình trạng dữ liệu hiện tại?' },
    { text: 'Đề xuất ưu tiên xử lý giữa các lĩnh vực Đào tạo, Tuyển sinh và Nhân sự?' },
  ],
}

/**
 * Xác định danh sách câu hỏi gợi ý dựa trên AIAuthContext thực tế từ Backend.
 * Không hiển thị câu hỏi yêu cầu domain hoặc capability không có trong phạm vi được cấp quyền.
 */
export function getSuggestedQuestionsForContext(
  context: AIContextResponse | null | undefined,
  activeDomain?: string
): string[] {
  if (!context) return []

  const capabilities = Array.isArray(context.allowed_capabilities)
    ? context.allowed_capabilities
    : []
  const tools = Array.isArray(context.allowed_tools) ? context.allowed_tools : []
  const domains = Array.isArray(context.allowed_domains) ? context.allowed_domains : []
  const roles = Array.isArray(context.roles) ? context.roles : []

  const hasAnyCapability = capabilities.length > 0 || tools.length > 0
  if (!hasAnyCapability) return []

  const allowedDomains = new Set(domains.map((d) => d.toLowerCase()))
  const allowedCapabilities = new Set(capabilities.map((c) => c.toLowerCase()))

  const candidates: SuggestedQuestionItem[] = []
  for (const rawRole of roles) {
    const role = rawRole.toUpperCase()
    const items = ROLE_SUGGESTION_MAP[role]
    if (items) {
      candidates.push(...items)
    }
  }

  // Fallback nếu role chưa có trong map nhưng có allowed_domains
  if (candidates.length === 0) {
    if (allowedDomains.has('academic')) {
      candidates.push(...(ROLE_SUGGESTION_MAP.ACADEMIC_MANAGER ?? []))
    } else if (allowedDomains.has('admissions')) {
      candidates.push(...(ROLE_SUGGESTION_MAP.ADMISSIONS_MANAGER ?? []))
    } else if (allowedDomains.has('hr')) {
      candidates.push(...(ROLE_SUGGESTION_MAP.HR_MANAGER ?? []))
    } else {
      candidates.push(...(ROLE_SUGGESTION_MAP.VIEWER ?? []))
    }
  }

  const seen = new Set<string>()
  const result: string[] = []

  for (const item of candidates) {
    if (seen.has(item.text)) continue
    if (
      item.requiredDomain &&
      allowedDomains.size > 0 &&
      !allowedDomains.has(item.requiredDomain.toLowerCase())
    ) {
      continue
    }
    if (
      activeDomain &&
      activeDomain !== 'all' &&
      item.requiredDomain &&
      item.requiredDomain.toLowerCase() !== activeDomain.toLowerCase()
    ) {
      continue
    }
    if (
      item.requiredCapabilities &&
      item.requiredCapabilities.length > 0 &&
      !item.requiredCapabilities.some((cap) => allowedCapabilities.has(cap.toLowerCase()))
    ) {
      continue
    }
    seen.add(item.text)
    result.push(item.text)
  }

  return result.slice(0, 4)
}

/**
 * Kiểm tra xem người dùng có quyền chạy kịch bản What-if cụ thể hay không
 * dựa trên AIContextResponse.
 */
export function getAvailableWhatIfScenarios(
  context: AIContextResponse | null | undefined,
  domainHint?: string
): Array<'academic_pending_grade_outcome' | 'admissions_pending_processing'> {
  if (!context) return []

  const capabilities = Array.isArray(context.allowed_capabilities)
    ? context.allowed_capabilities
    : []
  const tools = Array.isArray(context.allowed_tools) ? context.allowed_tools : []
  const domains = Array.isArray(context.allowed_domains) ? context.allowed_domains : []
  const availability = context.tool_availability ?? {}

  const hasWhatIfCapability =
    capabilities.some((c) => c.toLowerCase().includes('what_if')) ||
    tools.some((t) => t.toLowerCase().includes('what_if')) ||
    Object.entries(availability).some(
      ([tool, status]) => tool.toLowerCase().includes('what_if') && status === 'AVAILABLE'
    )

  if (!hasWhatIfCapability) return []

  const allowedDomains = new Set(domains.map((d) => d.toLowerCase()))
  const normalizedHint = domainHint?.toLowerCase()
  const scenarios: Array<'academic_pending_grade_outcome' | 'admissions_pending_processing'> = []

  if (
    (allowedDomains.size === 0 || allowedDomains.has('academic')) &&
    (!normalizedHint || normalizedHint === 'all' || normalizedHint === 'academic')
  ) {
    const toolStatus = availability['what_if_academic_pending_grade_outcome']
    if (!toolStatus || toolStatus === 'AVAILABLE') {
      scenarios.push('academic_pending_grade_outcome')
    }
  }

  if (
    (allowedDomains.size === 0 || allowedDomains.has('admissions')) &&
    (!normalizedHint || normalizedHint === 'all' || normalizedHint === 'admissions')
  ) {
    const toolStatus = availability['what_if_admissions_pending_processing']
    if (!toolStatus || toolStatus === 'AVAILABLE') {
      scenarios.push('admissions_pending_processing')
    }
  }

  return scenarios
}
