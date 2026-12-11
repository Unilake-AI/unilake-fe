/**
 * Chuyển câu chữ từ Backend sang ngôn ngữ người dùng nghiệp vụ đọc được:
 * bỏ tên bảng, mã cột, mã phiên bản, thuật ngữ thuật toán. Câu chỉ toàn kỹ thuật thì bỏ hẳn.
 */

const DOMAIN_NAMES: Record<string, string> = {
  academic: 'Đào tạo',
  admissions: 'Tuyển sinh',
  hr: 'Nhân sự',
}

// Ngoặc chứa mã kỹ thuật: (class_code), (exp-academic_course_review-v1), (gold.x)
const TECH_PAREN = /\s*\((?=[^)]*[a-z0-9][_.][a-z0-9])[^)]*\)/gi
// Ngoặc chỉ chứa từ tiếng Anh viết thường: (attendance), (midterm_score, final_score)
const ENGLISH_PAREN = /\s*\([a-z0-9_.,\-\s]+\)/g
const GOLD_NAME = /\b(?:gold|silver|bronze|gov_meta)\.[a-z_*]+\b/gi
const DOMAIN_PHRASE = /\b(?:thuộc\s+)?domain\s+'?(academic|admissions|hr)'?/gi
// Còn những dấu hiệu này thì câu vẫn là câu kỹ thuật, không hiển thị.
const TECH_MARKERS =
  /[a-z]+_[a-z]+|\bsnapshot\b|\bdataset\b|\brecipe\b|\bWSM\b|\bTOPSIS\b|\bMCDA\b|\bphase\s*\d|\bevidence\b|\bfeasibility gate\b|\bpipeline\b|\bquarantine\b|\bschema\b/i

export function toBusinessText(text: string | null | undefined): string | null {
  if (!text) return null
  let cleaned = text
    .replace(TECH_PAREN, '')
    .replace(ENGLISH_PAREN, '')
    .replace(GOLD_NAME, 'dữ liệu đã công bố')
    .replace(
      DOMAIN_PHRASE,
      (_m, code: string) => `thuộc mảng ${DOMAIN_NAMES[code.toLowerCase()] ?? code}`
    )
    .replace(/\s{2,}/g, ' ')
    .trim()
  if (!cleaned || TECH_MARKERS.test(cleaned)) return null
  cleaned = cleaned.replace(/\s+([.,;:])/g, '$1')
  return cleaned
}

/** Lọc danh sách, bỏ câu kỹ thuật và câu trùng. */
export function toBusinessList(items: (string | null | undefined)[] | null | undefined): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of items ?? []) {
    const text = toBusinessText(item)
    if (text && !seen.has(text)) {
      seen.add(text)
      result.push(text)
    }
  }
  return result
}
