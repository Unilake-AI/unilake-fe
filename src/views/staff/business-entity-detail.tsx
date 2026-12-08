'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'

import { Database, GitBranch, History, Info, Search, ShieldCheck } from 'lucide-react'

import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Tag,
} from '@/components/page/page-parts'
import { cn } from '@/lib/utils'

type RecordRow = Record<string, string | number | boolean | null>

type TabKey = 'overview' | 'relations' | 'provenance' | 'quality' | 'history'

export function BusinessEntityDetail({
  heading,
  selectedId,
  item,
  fields,
  fieldTitle,
  display,
  relations,
  relation,
  onSelectRelation,
  relationLabel,
  relatedLoading,
  relatedError,
  onRetryRelated,
  relatedRows,
  relatedTotal,
  relatedOffset,
  limit,
  onPrevRelated,
  onNextRelated,
  renderRelatedTable,
  correctionSlot,
}: {
  heading: string
  selectedId: string
  item: RecordRow
  fields: string[]
  fieldTitle: (key: string) => string
  display: (key: string, value: RecordRow[string] | undefined) => string
  relations: string[]
  relation: string
  onSelectRelation: (kind: string) => void
  relationLabel: (kind: string) => string
  relatedLoading: boolean
  relatedError: boolean
  onRetryRelated: () => void
  relatedRows: RecordRow[]
  relatedTotal?: number
  relatedOffset: number
  limit: number
  onPrevRelated: () => void
  onNextRelated: () => void
  renderRelatedTable: (rows: RecordRow[]) => ReactNode
  correctionSlot?: ReactNode
}) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [relationSearch, setRelationSearch] = useState('')

  const rawTitle =
    (typeof item.full_name === 'string' && item.full_name) ||
    (typeof item.name === 'string' && item.name) ||
    (typeof item.course_name === 'string' && item.course_name) ||
    (typeof item.program_name === 'string' && item.program_name) ||
    (typeof item.title === 'string' && item.title) ||
    heading

  const rawStatus =
    (typeof item.status === 'string' && item.status) ||
    (typeof item.enrollment_status === 'string' && item.enrollment_status) ||
    (typeof item.admission_status === 'string' && item.admission_status) ||
    null

  const tabs: { key: TabKey; label: string; icon: typeof Info; show: boolean }[] = [
    { key: 'overview', label: 'Tổng quan', icon: Info, show: true },
    {
      key: 'relations',
      label: `Dữ liệu liên quan (${relations.length})`,
      icon: GitBranch,
      show: relations.length > 0,
    },
    { key: 'provenance', label: 'Nguồn gốc dữ liệu', icon: Database, show: true },
    { key: 'quality', label: 'Chất lượng dữ liệu', icon: ShieldCheck, show: true },
    { key: 'history', label: 'Lịch sử thay đổi', icon: History, show: true },
  ]

  const filteredRelatedRows = relationSearch.trim()
    ? relatedRows.filter((row) =>
        Object.values(row).some(
          (val) =>
            (typeof val === 'string' || typeof val === 'number') &&
            String(val).toLowerCase().includes(relationSearch.trim().toLowerCase())
        )
      )
    : relatedRows

  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab)
    const firstRelation = relations[0]
    if (tab === 'relations' && !relation && firstRelation) {
      onSelectRelation(firstRelation)
    }
  }

  return (
    <section aria-label="Chi tiết bản ghi" className="space-y-5">
      {/* Entity Header */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">{heading}</span>
              <span>·</span>
              <span className="font-mono">ID: {selectedId}</span>
            </div>
            <h3 className="truncate text-lg font-bold text-[#172033]">{rawTitle}</h3>
          </div>
          {rawStatus && (
            <Tag tone={rawStatus === 'ACTIVE' || rawStatus === 'ACCEPTED' || rawStatus === 'CONFIRMED' ? 'emerald' : 'slate'}>
              {display('status', rawStatus)}
            </Tag>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200" role="tablist">
        {tabs
          .filter((t) => t.show)
          .map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors',
                  isActive
                    ? 'border-[#BE123C] text-[#BE123C]'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            )
          })}
      </div>

      {/* Tab 1: Tổng quan */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <dl className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((key) => (
              <div key={key} className="space-y-0.5">
                <dt className="text-xs font-medium text-slate-500">{fieldTitle(key)}</dt>
                <dd className="break-words text-sm font-medium text-[#172033]">
                  {display(key, item[key])}
                </dd>
              </div>
            ))}
          </dl>
          {correctionSlot}
        </div>
      )}

      {/* Tab 2: Dữ liệu liên quan */}
      {activeTab === 'relations' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {relations.map((kind) => (
                <Button
                  key={kind}
                  variant={relation === kind ? 'primary' : 'outline'}
                  onClick={() => {
                    onSelectRelation(kind)
                    setRelationSearch('')
                  }}
                >
                  {relationLabel(kind)}
                </Button>
              ))}
            </div>

            {relation && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-slate-400" />
                <input
                  type="text"
                  value={relationSearch}
                  onChange={(e) => setRelationSearch(e.target.value)}
                  placeholder="Tìm trong danh sách…"
                  aria-label="Tìm trong dữ liệu liên quan"
                  className="h-8 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-700 focus:border-[#BE123C] focus:outline-none"
                />
              </div>
            )}
          </div>

          {relation &&
            (relatedLoading ? (
              <LoadingState />
            ) : relatedError ? (
              <ErrorState
                message="Không thể đọc bản ghi liên quan."
                onRetry={onRetryRelated}
              />
            ) : filteredRelatedRows.length === 0 ? (
              <EmptyState title="Không có bản ghi liên quan phù hợp" />
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Hiển thị {filteredRelatedRows.length} / {relatedTotal ?? filteredRelatedRows.length} bản ghi liên quan
                  </span>
                </div>
                {renderRelatedTable(filteredRelatedRows)}
              </div>
            ))}

          {relation && relatedTotal !== undefined && relatedTotal > limit && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" disabled={!relatedOffset} onClick={onPrevRelated}>
                Trang trước
              </Button>
              <Button
                variant="outline"
                disabled={relatedOffset + limit >= relatedTotal}
                onClick={onNextRelated}
              >
                Trang sau
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Nguồn gốc dữ liệu */}
      {activeTab === 'provenance' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-slate-500">Dataset ID</dt>
              <dd className="text-sm font-medium text-[#172033]">
                {typeof item.dataset_id === 'number' || typeof item.dataset_id === 'string'
                  ? String(item.dataset_id)
                  : 'Theo bộ dữ liệu đang chọn'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Phiên bản bản ghi (Revision)</dt>
              <dd className="text-sm font-medium text-[#172033]">
                {typeof item.revision === 'number' || typeof item.revision === 'string'
                  ? `v${String(item.revision)}`
                  : 'Chưa có thông tin'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Cập nhật gần nhất</dt>
              <dd className="text-sm font-medium text-[#172033]">
                {item.updated_at ? display('updated_at', item.updated_at) : 'Chưa có thông tin'}
              </dd>
            </div>
          </dl>
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            Lưu ý: Thông tin nguồn gốc chi tiết đến từng dòng tệp nguồn (source file, sheet, row, job_id) hiện chưa được Backend cung cấp ở cấp bản ghi.
          </p>
        </div>
      )}

      {/* Tab 4: Chất lượng dữ liệu */}
      {activeTab === 'quality' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <Tag tone="slate">Đồng bộ nghiệp vụ</Tag>
            <span className="text-xs text-slate-500">
              Bản ghi đã được đồng bộ vào bảng nghiệp vụ phòng ban
            </span>
          </div>
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            Lưu ý: Kết quả kiểm tra chất lượng (validation rules, normalization evidence, quality issues) ở cấp từng bản ghi hiện chưa được Backend trả về trực tiếp tại màn hình này. Vui lòng theo dõi tại mục Kiểm tra chất lượng hoặc Yêu cầu sửa lỗi.
          </p>
        </div>
      )}

      {/* Tab 5: Lịch sử thay đổi */}
      {activeTab === 'history' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Thời điểm tạo</dt>
              <dd className="text-sm font-medium text-[#172033]">
                {item.created_at ? display('created_at', item.created_at) : 'Chưa có thông tin'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Thời điểm cập nhật</dt>
              <dd className="text-sm font-medium text-[#172033]">
                {item.updated_at ? display('updated_at', item.updated_at) : 'Chưa có thông tin'}
              </dd>
            </div>
          </dl>
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            Lưu ý: Nhật ký thay đổi chi tiết (giá trị trước/sau, người thực hiện, lý do thay đổi) ở cấp bản ghi hiện chưa được Backend cung cấp.
          </p>
        </div>
      )}
    </section>
  )
}
