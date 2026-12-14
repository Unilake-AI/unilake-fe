export interface QualityEvidenceData {
  version: string
  binding: {
    bronze_version?: string | null
    mapping_revision?: number
    batch_id?: string | null
    contract_fingerprint?: string | null
  }
  counts: {
    source_rows: number | null
    valid_rows: number | null
    normalized_rows: number
    quarantined_rows: number
    blocked_rows: number
    blocking_groups: number
  }
  publication?: string | null
  publication_reason?: string | null
  groups_truncated?: boolean
  groups: {
    rule_id: string
    severity: 'CRITICAL' | 'ERROR' | 'WARNING' | 'INFO'
    scope: string
    action: string
    reason: string
    stage: string
    field?: string | null
    affected_rows: number
    locations: {
      locator: string
      sheet?: string | null
      row_number?: number | null
      value?: string
    }[]
  }[]
}

const severity = {
  CRITICAL: 'Nghiêm trọng',
  ERROR: 'Lỗi',
  WARNING: 'Cảnh báo',
  INFO: 'Thông tin',
}
const scopeLabels: Record<string, string> = {
  DATASET: 'Bộ dữ liệu',
  DEPENDENCY: 'Nhóm phụ thuộc',
  ROW: 'Dòng nguồn',
  FIELD: 'Trường dữ liệu',
}
const actionLabels: Record<string, string> = {
  BLOCK: 'Chặn công bố',
  QUARANTINE: 'Cách ly',
  REVIEW: 'Cần rà soát',
  RECORD: 'Ghi nhận',
  NORMALIZED: 'Đã chuẩn hóa',
  COLLAPSED: 'Đã gộp trùng',
}
const reasons: Record<string, string> = {
  SILVER_CHECKS_PASSED: 'Tập dữ liệu đạt kiểm tra an toàn của Silver.',
  PARTIAL_PUBLICATION_NOT_ALLOWED: 'Lượt này chưa đủ điều kiện công bố từng phần.',
  SILVER_PARTIAL_KEY_SAFETY_BLOCKED: 'Chưa chứng minh được an toàn của khóa và nhóm phụ thuộc.',
  QUALITY_INTEGRITY_BLOCKED: 'Còn lỗi ảnh hưởng tính toàn vẹn dữ liệu.',
  QUALITY_COURSE_KEY_COLLISION: 'Cùng mã học phần xuất hiện nhiều lần.',
  QUALITY_COURSE_DEPENDENTS: 'Còn lớp học phần hoặc khung chương trình phụ thuộc.',
  IMPORT_VALUE_INVALID: 'Giá trị sai kiểu hoặc không thuộc tập giá trị cho phép.',
  IMPORT_VALUE_REQUIRED: 'Thiếu giá trị bắt buộc.',
  IMPORT_VALUE_OUT_OF_RANGE: 'Giá trị nằm ngoài giới hạn của trường.',
}
const publications: Record<string, string> = {
  BLOCKED: 'Bị chặn',
  SKIPPED: 'Không công bố ở lượt kiểm tra này',
  PUBLISHED: 'Đã công bố',
  PUBLISHED_WITH_QUARANTINE: 'Đã công bố phần hợp lệ',
}

export function QualityEvidence({
  evidence,
  preview = false,
  plainLabels = false,
}: {
  evidence?: QualityEvidenceData | null
  preview?: boolean
  plainLabels?: boolean
}) {
  if (!evidence?.counts || !Array.isArray(evidence.groups)) return null
  const { counts, binding } = evidence
  const reasonText = (code: string) =>
    plainLabels && code === 'SILVER_CHECKS_PASSED'
      ? 'Dữ liệu đã qua kiểm tra.'
      : (reasons[code] ?? (plainLabels ? 'Cần kiểm tra kết quả xử lý.' : code))
  return (
    <section aria-label="Bằng chứng chất lượng" className="space-y-3 rounded-lg border p-4 text-sm">
      <div>
        <h3 className="font-semibold">
          {preview ? 'Kết quả kiểm tra chất lượng dự kiến' : 'Bằng chứng chất lượng'}
        </h3>
        <p className="text-xs text-slate-600">
          {evidence.version} · {plainLabels ? 'Phiên bản ghép cột' : 'Mapping revision'}{' '}
          {binding.mapping_revision ?? '—'}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['Dòng nguồn', counts.source_rows],
          ['Hợp lệ', counts.valid_rows],
          ['Đã chuẩn hóa', counts.normalized_rows],
          [
            plainLabels ? 'Dòng cần sửa' : preview ? 'Dòng dự kiến cách ly' : 'Cách ly',
            counts.quarantined_rows,
          ],
          ['Dòng bị chặn', counts.blocked_rows],
          ['Nhóm chặn', counts.blocking_groups],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-600">{label}</dt>
            <dd>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      {evidence.publication && (
        <p>
          {plainLabels ? 'Kiểm tra và làm sạch' : 'Silver'} ·{' '}
          {publications[evidence.publication] ??
            (plainLabels ? 'Chưa có kết quả' : evidence.publication)}
          {evidence.publication_reason && <> · {reasonText(evidence.publication_reason)}</>}
        </p>
      )}
      {evidence.groups.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {evidence.groups.map((group) => (
            <li
              key={JSON.stringify([group.rule_id, group.field, group.stage, group.action])}
              className="p-2"
            >
              <details>
                <summary className="cursor-pointer">
                  {severity[group.severity]} · {group.field ?? group.rule_id}
                  {' · '}
                  {scopeLabels[group.scope] ?? group.scope} · {group.affected_rows} dòng
                </summary>
                <p>
                  {reasonText(group.reason)} ·{' '}
                  {plainLabels && group.action === 'QUARANTINE'
                    ? 'Cần sửa dữ liệu'
                    : (actionLabels[group.action] ?? (plainLabels ? 'Cần kiểm tra' : group.action))}
                </p>
                <ul className="pl-4">
                  {group.locations.map((item) => (
                    <li key={item.locator}>
                      {item.sheet && item.row_number
                        ? `${item.sheet} · Dòng ${item.row_number}`
                        : item.locator}
                      {item.value !== undefined && <> · {item.value}</>}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
      {evidence.groups_truncated && <p className="text-xs">Chỉ hiển thị một phần nhóm lỗi.</p>}
      <details className="text-xs text-slate-600">
        <summary className="cursor-pointer">Phiên bản dữ liệu nguồn</summary>
        <dl className="mt-1 break-all">
          <dt>{plainLabels ? 'Phiên bản tệp tiếp nhận' : 'Bronze'}</dt>
          <dd>{binding.bronze_version ?? '—'}</dd>
          <dt>{plainLabels ? 'Mã đợt nạp' : 'Batch ID'}</dt>
          <dd>{binding.batch_id ?? '—'}</dd>
          {!plainLabels && (
            <>
              <dt>ImportContract</dt>
              <dd>{binding.contract_fingerprint ?? '—'}</dd>
            </>
          )}
        </dl>
      </details>
    </section>
  )
}
