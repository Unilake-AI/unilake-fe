'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, CheckCircle2, CircleAlert, Loader2, X } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_DownloadAdmissionsUpdate,
  API_GetStaffImportReport,
  API_SearchImportReference,
} from '@/api/staff/upload'
import { Button, ErrorState, formatNumber } from '@/components/page/page-parts'
import { QualityEvidence } from '@/components/page/quality-evidence'
import type {
  StaffImportIssue,
  StaffImportLayout,
  StaffImportReport,
  StaffImportType,
  MappingSourceType,
} from '@/types/staff-upload'

import { INGESTION_POLL_INTERVAL_MS } from './staff-helpers'

export const ignoreSourceColumn = '__ignore__'

const issueMessages: Record<string, string> = {
  IMPORT_COLUMN_REQUIRED: 'Thiếu cột bắt buộc',
  IMPORT_MAPPING_AMBIGUOUS: 'Có nhiều cột cùng khớp. Hãy chọn cột sẽ dùng.',
  IMPORT_MAPPING_REQUIRED: 'Cột chưa được ánh xạ',
  IMPORT_MAPPING_INVALID: 'Ánh xạ cột chưa hợp lệ',
  IMPORT_COLUMN_USED_TWICE_OR_UNKNOWN: 'Mỗi cột chỉ được dùng một lần',
  IMPORT_VALUE_REQUIRED: 'Thiếu giá trị bắt buộc',
  IMPORT_REFERENCE_WORKBOOK_AMBIGUOUS: 'Nhiều bước trong workbook có thể cung cấp cùng tham chiếu.',
  IMPORT_INSERT_TARGET_EXISTS: 'Bản ghi đã tồn tại. Hãy xem lại cách ghi dữ liệu đã chọn.',
  IMPORT_UPDATE_TARGET_MISSING: 'Chưa có bản ghi để cập nhật.',
  IMPORT_REQUIRED_FIELD: 'Thiếu giá trị bắt buộc',
  IMPORT_CONTEXT_MISMATCH: 'Giá trị trong tệp khác với thông tin đã chọn cho lần nạp.',
  IMPORT_DEPARTMENT_TYPE_CONFLICT: 'Mã phòng ban hệ thống phải có loại đơn vị là Phòng.',
  IMPORT_FIXED_VALUE_CONFLICT: 'Loại đơn vị phải là Khoa cho công việc đã chọn.',
  IMPORT_FACULTY_SYSTEM_CODE: 'Mã này thuộc phòng ban phân quyền. Hãy dùng mã khoa.',
  IMPORT_FACULTY_REIMPORT_REQUIRED:
    'Lần nạp này dùng danh mục cũ. Hãy tạo lần nạp mới từ tệp đã tiếp nhận.',
  IMPORT_VALUE_INVALID: 'Giá trị không đúng kiểu hoặc không nằm trong danh mục cho phép',
  IMPORT_VALUE_OUT_OF_RANGE: 'Giá trị nằm ngoài giới hạn cho phép',
  IMPORT_DECIMAL_OUT_OF_RANGE: 'Điểm hoặc số thập phân vượt giới hạn độ chính xác',
  IMPORT_DATE_RANGE_INVALID: 'Ngày nằm ngoài khoảng cho phép',
  IMPORT_CONFLICTING_ROWS: 'Trùng mã với một dòng khác trong tệp nhưng khác nội dung',
  BUSINESS_ROWS_QUARANTINED:
    'Có dòng lỗi nghiệp vụ bị giữ lại ở bước kiểm tra Silver. Mở yêu cầu sửa lỗi, sửa các dòng được liệt kê rồi nộp lại tệp.',
  IMPORT_REFERENCE_SAMPLE_MISSING: 'Có giá trị mẫu chưa khớp danh mục tham chiếu',
  IMPORT_REFERENCE_SAMPLE_AMBIGUOUS: 'Có giá trị mẫu khớp nhiều mục trong danh mục',
  IMPORT_REFERENCE_SAMPLE_EMPTY: 'Chưa có giá trị mẫu để đối chiếu tham chiếu',
  IMPORT_REFERENCE_MISSING: 'Mã tham chiếu chưa có trong danh mục',
  IMPORT_REFERENCE_AMBIGUOUS: 'Mã tham chiếu khớp với nhiều bản ghi',
  IMPORT_QUALIFICATION_NAME_AMBIGUOUS: 'Tên văn bằng khớp nhiều mục đã có. Cần rà lại danh mục.',
  IMPORT_QUALIFICATION_TYPE_IN_USE:
    'Văn bằng này đã gắn với hồ sơ nhân viên. Cần rà soát trước khi đổi loại.',
  IMPORT_ADMISSION_YEARS_OVERLAP: 'Khoảng thời gian trùng với một năm tuyển sinh đang mở',
  IMPORT_ADMISSION_METHOD_SCORE_IN_USE: 'Thang điểm mới xung đột với kết quả xét tuyển đã lưu',
  IMPORT_ADMISSION_METHOD_INACTIVE: 'Phương thức đã ngừng nhận hồ sơ đăng ký mới',
  IMPORT_ACADEMIC_ENROLLMENT_REQUIRED: 'Sinh viên chưa đăng ký lớp học phần này',
  IMPORT_GRADE_REQUIRED: 'Mỗi dòng cần có ít nhất một giá trị điểm',
  IMPORT_GRADE_REGISTRATION_DATE_MISMATCH: 'Ngày đăng ký khác với lượt đăng ký học phần',
  IMPORT_CLASS_REFERENCE_CHANGE: 'Mã lớp đã gắn với học phần hoặc học kỳ khác',
  IMPORT_STUDENT_REFERENCE_CHANGE: 'Hồ sơ đã liên kết với chương trình hoặc khóa tuyển sinh khác',
  ADMISSION_REGISTRATION_MISSING: 'Chưa tìm thấy đăng ký tuyển sinh',
  ADMISSION_APPLICANT_MAPPING_MISSING: 'Chưa tìm thấy mã thí sinh trong nguồn của bộ dữ liệu này',
  ADMISSION_REVISION_CONFLICT: 'Hồ sơ đã thay đổi. Hãy tải danh sách cập nhật và đối chiếu lại.',
  ADMISSION_FINAL_RESULT_LOCKED: 'Kết quả đã chốt. Hãy gửi yêu cầu đính chính cho quản lý.',
  ADMISSION_NOT_ACCEPTED: 'Chỉ có thể xác nhận nhập học cho đăng ký đã trúng tuyển',
  AUTO_PIPELINE_DATA_OR_CONFIGURATION_INVALID:
    'Dữ liệu hoặc cấu hình xử lý tự động chưa hợp lệ. Vui lòng kiểm tra lại tệp nguồn hoặc liên hệ quản trị viên.',
  IMPORT_CONTRACT_NOT_REGISTERED:
    'Hệ thống chưa hỗ trợ xử lý bộ dữ liệu này. Vui lòng liên hệ quản trị viên.',
  IMPORT_DOMAIN_MISMATCH: 'Lĩnh vực của hợp đồng không khớp với lĩnh vực nhận dữ liệu.',
  IMPORT_PREPARATION_UNSUPPORTED: 'Hệ thống chưa hỗ trợ lập kế hoạch cập nhật cho lần nạp này.',
  IMPORT_WORKFLOW_TARGET_UNAVAILABLE: 'Bộ dữ liệu chưa được thiết lập để cập nhật vào hệ thống.',
  IMPORT_MAPPING_REVISION_MISMATCH: 'Phiên bản ánh xạ của bản ghi không khớp phiên bản đã ghim.',
  IMPORT_SOURCE_BINDING_MISMATCH: 'Thông tin bộ dữ liệu hoặc nguồn của bản ghi không khớp.',
  IMPORT_SHEET_BINDING_MISMATCH: 'Vị trí dòng không thuộc các sheet được chọn cho lần nạp này.',
  IMPORT_TYPE_OR_DOMAIN_INVALID:
    'Loại dữ liệu hoặc lĩnh vực chưa khớp với bộ dữ liệu đã chọn. Vui lòng kiểm tra lại.',
}

const DEFAULT_FRIENDLY_ERROR =
  'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại tệp nguồn hoặc liên hệ quản trị viên.'

export function formatIssueMessage(code?: string | null, message?: string | null) {
  if (message && !/^[A-Z0-9_]+$/.test(message.trim())) {
    return message
  }
  if (code && issueMessages[code]) {
    return issueMessages[code]
  }
  if (message && issueMessages[message.trim()]) {
    return issueMessages[message.trim()]
  }
  return DEFAULT_FRIENDLY_ERROR
}

function fieldLabel(workflow: StaffImportType, field: string) {
  return workflow.fields.find((item) => item.name === field)?.aliases[0] ?? field
}

function issueText(issue: StaffImportIssue, workflow?: StaffImportType) {
  const field =
    issue.column || (issue.field && (workflow ? fieldLabel(workflow, issue.field) : issue.field))
  const columns = Array.isArray(issue.columns) ? issue.columns.join(', ') : null
  const message = formatIssueMessage(issue.code, issue.message)
  const location = issue.locator
    ?.replace(/^record:(\d+)$/, 'Bản ghi $1')
    .replace(/^sheet:(.+):row:(\d+)$/, 'Sheet $1, dòng $2')
  return [location, field || columns, message].filter(Boolean).join(' · ')
}

export function ImportLayoutReview({
  workflow,
  columns,
  analysis,
  choices,
  disabled,
  onChoose,
}: {
  workflow: StaffImportType
  columns: string[]
  analysis: StaffImportLayout
  choices: Record<string, string>
  disabled: boolean
  onChoose: (column: string, field: string) => void
}) {
  const optional = analysis.bronze_only ?? []
  const approvedExtensions = analysis.extensions ?? []
  if (analysis.status === 'MAPPED' && !optional.length && !approvedExtensions.length) return null

  const issues = analysis.issues ?? []
  const reviewColumns = new Set(
    issues.flatMap((item) => [
      ...(item.column ? [item.column] : []),
      ...(Array.isArray(item.columns) ? item.columns : []),
    ])
  )
  const usedColumns = new Set(Object.values(analysis.field_mapping))
  const missingFields = [
    ...new Set(
      issues.flatMap((issue) =>
        issue.code === 'IMPORT_COLUMN_REQUIRED' && issue.field ? [issue.field] : []
      )
    ),
  ]
  const columnsToReview = columns.filter((column) =>
    analysis.status === 'MAPPED'
      ? optional.includes(column) || Object.hasOwn(choices, column)
      : reviewColumns.has(column) ||
        (!usedColumns.has(column) && !analysis.extensions?.includes(column)) ||
        Object.hasOwn(choices, column)
  )
  const hasErrors = Boolean(
    analysis.suggested_workflow ||
    issues.length > 0 ||
    columnsToReview.some((col) => !optional.includes(col))
  )
  const extensionColumns = columnsToReview.filter((col) => optional.includes(col))
  const requiredColumns = columnsToReview.filter((col) => !optional.includes(col))

  const handleBulkExtensionChoice = (value: string) => {
    for (const col of extensionColumns) {
      onChoose(col, value)
    }
  }

  const firstExtensionCol = extensionColumns[0]
  const bulkExtensionValue =
    firstExtensionCol !== undefined &&
    extensionColumns.every((col) => choices[col] === choices[firstExtensionCol])
      ? (choices[firstExtensionCol] ?? '')
      : ''

  return (
    <div
      className={
        hasErrors
          ? 'space-y-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950'
          : 'space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-800'
      }
    >
      <p className="font-semibold" role={hasErrors ? 'alert' : undefined}>
        {analysis.suggested_workflow
          ? `Tệp phù hợp với công việc “${analysis.suggested_workflow}”. Hãy kiểm tra lại lựa chọn.`
          : hasErrors
            ? 'Cần kiểm tra ánh xạ tên cột'
            : 'Dữ liệu bổ sung'}
      </p>
      {!hasErrors && (
        <p className="text-slate-600">
          Các cột dưới đây nằm ngoài mẫu chuẩn. Hệ thống vẫn tiếp nhận bình thường.
        </p>
      )}
      {issues.length > 0 && (
        <ul className="list-disc space-y-1 pl-4">
          {issues.map((item, index) => (
            <li key={index}>{issueText(item, workflow)}</li>
          ))}
        </ul>
      )}
      {approvedExtensions.length > 0 && (
        <p className="text-slate-600">Cột mở rộng đã cấu hình · {approvedExtensions.join(', ')}</p>
      )}
      {!analysis.suggested_workflow &&
        missingFields.map((field) => {
          const selected = Object.keys(choices).find((column) => choices[column] === field)
          const score = (column: string) =>
            analysis.suggestions?.[column]?.find((item) => item.field === field)?.score ?? 0
          const available = columns
            .filter(
              (column) => column === selected || (!usedColumns.has(column) && !choices[column])
            )
            .sort((a, b) => score(b) - score(a))
          return (
            <label className="grid gap-1" key={field}>
              <span className="font-medium">Cột nguồn cho {fieldLabel(workflow, field)}</span>
              <select
                className="min-w-0 rounded border border-amber-300 bg-white px-2 py-1.5"
                value={selected ?? ''}
                disabled={disabled}
                onChange={(event) => {
                  if (selected) onChoose(selected, '')
                  if (event.target.value) onChoose(event.target.value, field)
                }}
              >
                <option value="">Chọn cột nguồn</option>
                {available.map((column) => (
                  <option key={column} value={column}>
                    {column}
                    {score(column) > 0 ? ' (gợi ý)' : ''}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
      {!analysis.suggested_workflow &&
        requiredColumns.map((column) => (
          <label className="grid gap-1" key={column}>
            <span className="font-medium">Cột {column}</span>
            <select
              className="min-w-0 rounded border border-amber-300 bg-white px-2 py-1.5"
              value={Object.hasOwn(choices, column) ? choices[column] : ''}
              disabled={disabled}
              onChange={(event) => onChoose(column, event.target.value)}
            >
              <option value="">Chọn trường tương ứng</option>
              {workflow.fields.map(({ name }) => (
                <option
                  key={name}
                  value={name}
                  disabled={Boolean(
                    (analysis.field_mapping[name] &&
                      analysis.field_mapping[name] !== column &&
                      !reviewColumns.has(analysis.field_mapping[name])) ||
                    Object.entries(choices).some(
                      ([other, field]) => other !== column && field === name
                    )
                  )}
                >
                  {fieldLabel(workflow, name)}
                  {analysis.suggestions?.[column]?.some((item) => item.field === name)
                    ? ' (gợi ý)'
                    : ''}
                </option>
              ))}
              <option value={ignoreSourceColumn}>Bỏ qua cột này</option>
            </select>
          </label>
        ))}

      {!analysis.suggested_workflow && extensionColumns.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <label className="grid gap-1">
            <span className="font-medium text-slate-700">
              Cách xử lý chung cho {extensionColumns.length} cột bổ sung
            </span>
            <select
              className="min-w-0 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800"
              value={bulkExtensionValue}
              disabled={disabled}
              onChange={(event) => handleBulkExtensionChoice(event.target.value)}
            >
              <option value="">Giữ ở dạng dữ liệu gốc</option>
              <option value={ignoreSourceColumn}>Chỉ giữ dữ liệu gốc, không lưu mở rộng</option>
            </select>
          </label>

          <details className="rounded border border-slate-200 bg-white p-2.5">
            <summary className="cursor-pointer font-medium text-slate-700">
              Nâng cao (cấu hình từng cột)
            </summary>
            <div className="mt-2.5 space-y-2">
              {extensionColumns.map((column) => (
                <label className="grid gap-1" key={column}>
                  <span className="font-medium text-slate-700">Cột {column}</span>
                  <select
                    className="min-w-0 rounded border border-slate-300 bg-white px-2 py-1.5 text-slate-800"
                    value={Object.hasOwn(choices, column) ? choices[column] : ''}
                    disabled={disabled}
                    onChange={(event) => onChoose(column, event.target.value)}
                  >
                    <option value="">Giữ ở dạng dữ liệu gốc</option>
                    {workflow.fields.map(({ name }) => (
                      <option
                        key={name}
                        value={name}
                        disabled={Boolean(
                          (analysis.field_mapping[name] &&
                            analysis.field_mapping[name] !== column &&
                            !reviewColumns.has(analysis.field_mapping[name])) ||
                          Object.entries(choices).some(
                            ([other, field]) => other !== column && field === name
                          )
                        )}
                      >
                        {fieldLabel(workflow, name)}
                      </option>
                    ))}
                    <option value={ignoreSourceColumn}>
                      Chỉ giữ dữ liệu gốc, không lưu mở rộng
                    </option>
                  </select>
                </label>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  )
}

export const catalogLabels: Record<string, string> = {
  department: 'Phòng ban hệ thống',
  faculty: 'Khoa',
  major: 'Ngành đào tạo',
  position: 'Chức vụ',
  program: 'Chương trình',
  course: 'Học phần',
  employee: 'Nhân viên',
  student: 'Sinh viên',
  lecturer: 'Giảng viên',
  admission_method: 'Phương thức tuyển sinh',
  admission_year: 'Năm tuyển sinh',
  class: 'Lớp học phần',
  cohort_class: 'Lớp sinh hoạt',
  semester: 'Học kỳ',
  qualification: 'Văn bằng / chứng chỉ',
  applicant: 'Thí sinh',
  admission: 'Hồ sơ tuyển sinh',
  enrollment: 'Đăng ký học phần',
}

export const DUPLICATE_KEY_ISSUE = 'IMPORT_CONFLICTING_ROWS'

/** Các dòng trùng khóa nghiệp vụ trong cùng tệp: người nạp phải sửa tệp rồi kiểm tra lại. */
export function ImportDuplicateKeyReview({ issues }: { issues: StaffImportIssue[] }) {
  const rows = [
    ...new Map(
      issues.map((item) => [`${item.sheet ?? ''}:${item.row_number ?? ''}:${item.field}`, item])
    ).values(),
  ]
  return (
    <section
      aria-label="Dòng trùng mã trong tệp"
      className="space-y-3 rounded-md border border-rose-200 p-3 text-sm"
    >
      <div>
        <p role="alert" className="font-semibold">
          Có dòng trùng mã nhưng khác nội dung
        </p>
        <p className="text-xs text-slate-600">
          Mỗi mã chỉ được xuất hiện một lần với cùng một nội dung. Nếu tải lên nguyên trạng, các
          dòng này sẽ bị giữ lại ở bước kiểm tra Silver và trả về cho bạn sửa.
        </p>
      </div>
      <div className="max-h-56 overflow-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-slate-500">
              <th className="pb-1.5 pr-3 font-medium">Mã bị trùng</th>
              <th className="whitespace-nowrap pb-1.5 pr-3 font-medium">Dòng</th>
              <th className="whitespace-nowrap pb-1.5 pr-3 font-medium">Trùng với dòng</th>
              <th className="pb-1.5 pr-3 font-medium">Cột khác nhau</th>
              <th className="pb-1.5 font-medium">Giá trị (dòng gốc → dòng này)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item, index) => (
              <tr key={index} className="border-t">
                <td className="py-1.5 pr-3 font-medium text-slate-900">{item.key_label ?? '—'}</td>
                <td className="whitespace-nowrap py-1.5 pr-3 text-slate-600">
                  {item.sheet ? `${item.sheet} · ` : ''}Dòng {item.row_number ?? '—'}
                </td>
                <td className="whitespace-nowrap py-1.5 pr-3 text-slate-600">
                  Dòng {item.previous_row_number ?? '—'}
                </td>
                <td className="py-1.5 pr-3 text-slate-700">
                  {item.field_label ?? item.column ?? item.field ?? '—'}
                </td>
                <td className="py-1.5 text-rose-700">
                  {item.previous_value !== undefined || item.value !== undefined
                    ? `${item.previous_value ?? '—'} → ${item.value ?? '—'}`
                    : 'Thông tin cá nhân, không hiển thị'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function ImportReferenceReview({
  workflow,
  datasetId,
  datasetName,
  sourceType,
  issues,
}: {
  workflow: StaffImportType
  datasetId: number
  datasetName: string
  sourceType: MappingSourceType
  issues: StaffImportIssue[]
}) {
  const [field, setField] = useState(issues[0]?.field ?? '')
  const [term, setTerm] = useState('')
  const [draft, setDraft] = useState('')
  const search = useMutation({
    mutationFn: () =>
      API_SearchImportReference(datasetId, sourceType, workflow.import_type, field, term.trim()),
  })
  const fields = [
    ...new Map(issues.filter((item) => item.field).map((item) => [item.field, item])).values(),
  ]

  return (
    <section
      aria-label="Lỗi giá trị tham chiếu"
      className="space-y-3 rounded-md border border-rose-200 p-3 text-sm"
    >
      <p role="alert" className="font-semibold">
        Cần xử lý giá trị tham chiếu trước khi đồng bộ
      </p>
      <div className="max-h-56 overflow-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-slate-500">
              <th className="pb-1.5 pr-3 font-medium">Giá trị</th>
              <th className="pb-1.5 pr-3 font-medium">Danh mục</th>
              <th className="whitespace-nowrap pb-1.5 pr-3 font-medium">Vị trí</th>
              <th className="whitespace-nowrap pb-1.5 font-medium">Vấn đề</th>
            </tr>
          </thead>
          <tbody>
            {issues.map((item, index) => (
              <tr key={index} className="border-t">
                <td className="py-1.5 pr-3 font-medium text-slate-900">{item.value ?? '—'}</td>
                <td className="py-1.5 pr-3 text-slate-700">
                  {catalogLabels[item.catalog ?? ''] ?? item.catalog} · {item.column}
                </td>
                <td className="whitespace-nowrap py-1.5 pr-3 text-slate-600">
                  {item.sheet ? `${item.sheet} · ` : ''}Dòng {item.row_number ?? '—'}
                </td>
                <td className="whitespace-nowrap py-1.5 text-rose-700">
                  {item.code === 'IMPORT_REFERENCE_SAMPLE_AMBIGUOUS'
                    ? 'Khớp nhiều mục'
                    : 'Chưa có mục khớp'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">
          Danh mục cần tra
          <select
            className="rounded border p-1"
            value={field}
            onChange={(event) => {
              setField(event.target.value)
              search.reset()
            }}
          >
            {fields.map((item) => (
              <option key={item.field} value={item.field ?? ''}>
                {catalogLabels[item.catalog ?? ''] ?? item.catalog ?? item.field}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Nhập mã hoặc tên
          <input
            className="rounded border p-1"
            maxLength={150}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </label>
        <Button
          type="button"
          disabled={!field || !term.trim() || search.isPending}
          onClick={() => search.mutate()}
        >
          Tra cứu danh mục
        </Button>
      </div>
      {search.isError && <p role="alert">Không tra cứu được danh mục.</p>}
      {search.data && (
        <ul className="space-y-1" aria-label="Kết quả tra cứu">
          {search.data.length === 0 && <li>Không tìm thấy mục phù hợp.</li>}
          {search.data.map(({ code, name }) => (
            <li key={`${code}/${name ?? ''}`}>
              {code}
              {name && name !== code ? ` · ${name}` : ''}
            </li>
          ))}
        </ul>
      )}
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          setDraft(
            [
              `Nhờ đối chiếu hoặc bổ sung danh mục cho bộ dữ liệu ${datasetName} (#${datasetId}).`,
              ...issues.map(
                (item) =>
                  `- ${catalogLabels[item.catalog ?? ''] ?? item.catalog}: ${item.value ?? '—'} · ${item.sheet ?? 'Tệp CSV'}, dòng ${item.row_number ?? '—'}`
              ),
            ].join('\n')
          )
        }
      >
        Soạn yêu cầu bổ sung danh mục
      </Button>
      {draft && (
        <label className="grid gap-1">
          Nội dung gửi người quản lý danh mục
          <textarea
            className="rounded border p-2"
            rows={4}
            value={draft}
            readOnly
            onFocus={(event) => event.target.select()}
          />
        </label>
      )}
    </section>
  )
}

export function AdmissionsUpdateDownload({
  datasetId,
  workflow,
  filters,
}: {
  datasetId: number
  workflow: 'results' | 'enrollment'
  filters?: Parameters<typeof API_DownloadAdmissionsUpdate>[3]
}) {
  const [offset, setOffset] = useState(0)
  const download = useMutation({
    mutationFn: () => API_DownloadAdmissionsUpdate(datasetId, workflow, offset, filters),
    onSuccess: ({ blob, nextOffset }) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `danh-sach-${workflow === 'results' ? 'xet-tuyen' : 'nhap-hoc'}-${offset}.csv`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setOffset(nextOffset ?? 0)
    },
  })

  return (
    <div className="space-y-1 text-xs">
      <button
        type="button"
        className="font-medium text-primary hover:underline disabled:opacity-60"
        disabled={download.isPending}
        onClick={() => download.mutate()}
      >
        {download.isPending
          ? 'Đang tải danh sách…'
          : offset > 0
            ? 'Tải phần tiếp theo'
            : 'Tải danh sách để cập nhật'}
      </button>
      {download.isError && (
        <p role="alert" className="text-rose-700">
          {getApiErrorMessage(download.error, 'Không tải được danh sách cập nhật.')}
        </p>
      )}
    </div>
  )
}

function importFailed(report: StaffImportReport) {
  return (
    ['FAILED', 'QUARANTINED', 'CANCELED', 'EMPTY', 'BLOCKED'].includes(
      report.silver_status ?? ''
    ) ||
    ['FAILED', 'SUPERSEDED'].includes(report.gold_status ?? '') ||
    ['FAILED', 'BLOCKED', 'SUPERSEDED'].includes(report.database_status ?? '')
  )
}

const stageLabels: Record<string, string> = {
  SUCCESS: 'Đã xuất bản',
  SUCCEEDED: 'Đã hoàn tất',
  SYNCED: 'Cập nhật thành công',
  QUEUED: 'Đang chờ',
  RUNNING: 'Đang xử lý',
  RETRY_WAIT: 'Chờ thử lại',
  FAILED: 'Thất bại',
  QUARANTINED: 'Có dữ liệu cần sửa',
  PUBLISHED: 'Đã công bố',
  PUBLISHED_WITH_QUARANTINE: 'Đã công bố phần hợp lệ',
  BLOCKED: 'Cần xử lý lỗi',
  EMPTY: 'Không có dữ liệu',
  CANCELED: 'Đã hủy',
  SUPERSEDED: 'Đã có lượt thay thế',
}

/** Câu ngắn cho trạng thái chung của một lần nạp nghiệp vụ; dùng chung cho thẻ và dòng "Giai đoạn". */
export function businessImportStageLabel(report: StaffImportReport): string {
  if (report.bronze_only) return 'Đã tiếp nhận tệp · chưa cập nhật vào hệ thống'
  if (report.database_committed) return 'Đã lưu vào hệ thống'
  if (importFailed(report)) return 'Chưa lưu được dữ liệu'
  if (report.quality_review && !report.silver_status) return 'Chờ kiểm tra chất lượng'
  return 'Đang xử lý dữ liệu'
}

export const businessImportQueryKey = (jobId: number) =>
  ['ingestion-jobs', jobId, 'business-import'] as const

type StepState = 'done' | 'partial' | 'failed' | 'running' | 'waiting'

function stepState(status: string | null | undefined): StepState {
  if (!status) return 'waiting'
  if (['SUCCESS', 'SUCCEEDED', 'SYNCED', 'PUBLISHED'].includes(status)) return 'done'
  if (status === 'PUBLISHED_WITH_QUARANTINE') return 'partial'
  if (['QUEUED', 'RUNNING', 'RETRY_WAIT'].includes(status)) return 'running'
  return 'failed'
}

const STEP_STYLE: Record<StepState, { dot: string; text: string; word?: string }> = {
  done: { dot: 'bg-emerald-600 text-white', text: 'text-slate-600', word: 'Xong' },
  partial: { dot: 'bg-amber-500 text-white', text: 'text-amber-700' },
  failed: { dot: 'bg-[#BE123C] text-white', text: 'text-[#BE123C]' },
  running: { dot: 'bg-amber-100 text-amber-700 ring-1 ring-amber-300', text: 'text-amber-700' },
  waiting: { dot: 'bg-slate-100 text-slate-400', text: 'text-slate-400', word: 'Chưa chạy' },
}

/** Bốn bước xử lý của một lần nạp, dạng thanh tiến trình ngang, lời lẽ cho nhân viên nghiệp vụ. */
function ImportSteps({ report }: { report: StaffImportReport }) {
  const steps: [string, string | null | undefined][] = [
    ['Nhận tệp', report.bronze_status],
    ['Kiểm tra dữ liệu', report.silver_status],
    ['Tổng hợp', report.gold_status],
    ['Lưu vào hệ thống', report.database_status],
  ]
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label="Các bước xử lý">
      {steps.map(([label, status], index) => {
        const state = stepState(status)
        const style = STEP_STYLE[state]
        const word = style.word ?? (status ? (stageLabels[status] ?? status) : '')
        return (
          <li key={label} className="relative flex flex-col items-center text-center">
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2 ${
                  stepState(steps[index - 1]?.[1]) === 'done' ? 'bg-emerald-300' : 'bg-slate-200'
                }`}
              />
            )}
            <span
              className={`relative z-10 flex size-6 items-center justify-center rounded-full text-[11px] font-semibold ${style.dot}`}
              aria-hidden="true"
            >
              {state === 'done' ? (
                <Check className="size-3.5" />
              ) : state === 'failed' ? (
                <X className="size-3.5" />
              ) : state === 'running' ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                index + 1
              )}
            </span>
            <span className="mt-1.5 text-xs font-medium text-slate-800">{label}</span>
            <span className={`text-[11px] ${style.text}`}>{word}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function StaffBusinessImportStatus({
  jobId,
  rows,
}: {
  jobId: number
  /** Số dòng của lần nạp, để câu kết luận nói rõ đã nạp bao nhiêu. */
  rows?: { read: number; written: number; rejected: number }
}) {
  const query = useQuery({
    queryKey: businessImportQueryKey(jobId),
    queryFn: () => API_GetStaffImportReport(jobId),
    refetchInterval: ({ state }) =>
      state.status === 'error' ||
      (state.data &&
        (state.data.bronze_only || state.data.database_committed || importFailed(state.data)))
        ? false
        : INGESTION_POLL_INTERVAL_MS,
  })

  if (query.isPending) return <p role="status">Đang kiểm tra trạng thái xử lý dữ liệu…</p>
  if (query.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, 'Không tải được kết quả lưu dữ liệu.')}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    )
  }
  const report = query.data
  if (report.bronze_only) {
    return <p role="status">Đã tiếp nhận tệp · chưa cập nhật vào hệ thống</p>
  }
  const issues = report.error_report?.issues ?? []
  const errorCode =
    report.error_report?.code || report.database_error || report.gold_error || report.silver_error
  const missingField = issues[0]?.field_label
  const errorSummary =
    missingField &&
    (errorCode === 'IMPORT_REQUIRED_FIELD' || errorCode === 'IMPORT_VALUE_REQUIRED') &&
    issues.every((item) => item.code === errorCode && item.field_label === missingField)
      ? `Thiếu thông tin “${missingField}”. Hãy bổ sung vào tệp rồi nạp lại.`
      : formatIssueMessage(errorCode)
  const groupedIssues = new Map<string, StaffImportIssue[]>()
  for (const issue of issues) {
    const key = JSON.stringify([issue.code, issue.field ?? null])
    const group = groupedIssues.get(key) ?? []
    group.push(issue)
    groupedIssues.set(key, group)
  }
  const issueCounts = new Map(
    report.error_report?.issue_groups?.map(({ code, field, count }) => [
      JSON.stringify([code, field]),
      count,
    ])
  )
  const committed = report.database_committed
  const failed = importFailed(report)
  const headline = businessImportStageLabel(report)
  const issueCount = report.error_report?.issue_count ?? issues.length
  // Thất bại mà không có lỗi theo dòng/cột nào: sự cố của hệ thống, người dùng không cần sửa tệp.
  const explanation = failed ? report.failure_explanation : null
  const systemFailure =
    failed && issueCount === 0 && !report.error_report && explanation?.system_fault !== false
  const failedStep = (
    [
      ['Nhận tệp', report.bronze_status],
      ['Kiểm tra dữ liệu', report.silver_status],
      ['Tổng hợp', report.gold_status],
      ['Lưu vào hệ thống', report.database_status],
    ] as const
  ).find(([, status]) => stepState(status) === 'failed')?.[0]
  const detail = committed
    ? rows
      ? `Đã nạp ${formatNumber(rows.written)}/${formatNumber(rows.read)} dòng${
          rows.rejected ? `, loại ${formatNumber(rows.rejected)} dòng` : ', không dòng nào bị loại'
        }.`
      : 'Dữ liệu đã cập nhật, các trang nghiệp vụ dùng số liệu mới.'
    : systemFailure
      ? `Tệp không có lỗi dữ liệu. Hệ thống gặp sự cố ở bước ${failedStep ?? 'xử lý'} nên ${
          rows ? `${formatNumber(rows.read)} dòng` : 'dữ liệu'
        } chưa được lưu. Bạn không cần sửa tệp.`
      : failed && explanation
        ? `${explanation.reason} Chưa dòng nào được lưu.`
        : failed
          ? issueCount
            ? `Có ${formatNumber(issueCount)} lỗi cần sửa, chưa dòng nào được lưu. Sửa các lỗi bên dưới rồi nạp lại tệp.`
            : 'Dữ liệu chưa vào hệ thống. Sửa các lỗi bên dưới rồi nạp lại tệp.'
          : 'Hệ thống đang xử lý, trang tự cập nhật.'
  return (
    <div className="space-y-4 text-sm">
      <div
        className={`flex items-start gap-3 rounded-lg border p-3.5 ${
          committed
            ? 'border-emerald-200 bg-emerald-50'
            : failed
              ? 'border-rose-200 bg-rose-50'
              : 'border-amber-200 bg-amber-50'
        }`}
      >
        {committed ? (
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" />
        ) : failed ? (
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-[#BE123C]" aria-hidden="true" />
        ) : (
          <Loader2
            className="mt-0.5 size-5 shrink-0 animate-spin text-amber-600"
            aria-hidden="true"
          />
        )}
        <div>
          <p
            role="status"
            className={`font-semibold ${
              committed ? 'text-emerald-900' : failed ? 'text-[#9F1239]' : 'text-amber-900'
            }`}
          >
            {headline}
          </p>
          <p className="mt-0.5 text-slate-700">{detail}</p>
        </div>
      </div>
      <ImportSteps report={report} />
      {explanation && (
        <dl
          className="grid gap-x-4 gap-y-1.5 rounded-lg border border-slate-200 p-3.5 sm:grid-cols-[8rem_1fr]"
          data-testid="failure-explanation"
        >
          <dt className="text-slate-500">Hỏng ở</dt>
          <dd className="text-slate-900">
            Bước {failedStep ?? 'xử lý'}
            {explanation.stage_label && `, lúc ${explanation.stage_label}`}
          </dd>
          <dt className="text-slate-500">Nguyên nhân</dt>
          <dd className="text-slate-900">{explanation.reason}</dd>
          {explanation.system_fault && explanation.similar_failures > 0 && (
            <>
              <dt className="text-slate-500">Không chỉ tệp này</dt>
              <dd className="text-slate-900">
                {formatNumber(explanation.similar_failures)} lần nạp khác trong 7 ngày gặp cùng lỗi,
                nên lỗi không nằm ở tệp của bạn.
              </dd>
            </>
          )}
          <dt className="text-slate-500">Cần làm</dt>
          <dd className="font-semibold text-slate-900">{explanation.action}</dd>
        </dl>
      )}
      {report.workbook_batch && (
        <Link
          className="text-xs font-medium text-[#BE123C] hover:text-[#9F1239] hover:underline"
          href={`/staff/ingestion/workbooks/${report.workbook_batch.batch_id}`}
        >
          Xem các bước nạp tệp Excel · Bước {report.workbook_batch.step_id}
        </Link>
      )}
      <QualityEvidence evidence={report.quality_evidence} plainLabels />
      {errorCode && !systemFailure && (
        <p className="rounded bg-rose-50 px-2.5 py-1.5 text-rose-700">{errorSummary}</p>
      )}
      {issues.length > 0 && (
        <details open>
          <summary className="cursor-pointer font-medium text-rose-800">
            {formatNumber(report.error_report?.issue_count ?? issues.length)} lỗi cần kiểm tra
          </summary>
          <div className="mt-2 space-y-2">
            {Array.from(groupedIssues, ([key, items]) => {
              const first = items[0]
              if (!first) return null
              const field = first.field_label || first.column || first.field
              const message = formatIssueMessage(first.code, first.message)
              const count = issueCounts.get(key)
              return (
                <details key={key} className="rounded border border-rose-100 bg-rose-50/50 p-2">
                  <summary className="cursor-pointer font-medium text-rose-900">
                    {[field, message, count === undefined ? null : `${formatNumber(count)} lỗi`]
                      .filter(Boolean)
                      .join(' · ')}
                  </summary>
                  <ul className="mt-2 space-y-1 text-rose-800">
                    {items.map((item, index) => {
                      const location = item.locator
                        ?.replace(/^(?:record|line):(\d+)$/, 'Dòng $1')
                        .replace(/^sheet:(.+):row:(\d+)$/, 'Sheet $1 · Dòng $2')
                      return (
                        <li key={index}>
                          {[
                            location,
                            item.column,
                            Array.isArray(item.columns) ? item.columns.join(', ') : null,
                            item.message,
                          ]
                            .filter(Boolean)
                            .join(' · ') || message}
                        </li>
                      )
                    })}
                  </ul>
                </details>
              )
            })}
          </div>
          {(report.error_report?.issue_count ?? 0) > issues.length && (
            <p className="mt-1.5 text-slate-600">
              Đang hiển thị {formatNumber(issues.length)} lỗi đầu tiên. Hãy sửa các lỗi trên rồi tải
              lên lại.
            </p>
          )}
        </details>
      )}
    </div>
  )
}
