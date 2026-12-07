'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { useQuery } from '@tanstack/react-query'
import { Eye, FolderGit2, Search } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import { API_ManagerCatalog } from '@/api/manager/catalog'
import type { ExplorerDataset } from '@/api/manager/catalog'
import type { ManagerContext } from '@/api/manager/reports'
import { FilterForm, filterControlClassName } from '@/components/page/filter-bar'
import {
  PageHeader,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Tag,
  formatDateTime,
} from '@/components/page/page-parts'
import { TableSkeleton } from '@/components/ui/table-skeleton'

import { DatasetSummaryDialog } from './dataset-summary-dialog'
import { ManagerGate, Paging, label } from './report-parts'

type Domain = 'hr' | 'academic' | 'admissions'

export function ManagerCatalogView() {
  return (
    <ManagerGate>
      {(context) => <CatalogContent key={context.user_id} context={context} />}
    </ManagerGate>
  )
}

function CatalogContent({ context }: { context: ManagerContext }) {
  const defaultDomain = (context.default_domain ?? context.domains[0]?.domain ?? 'hr') as Domain
  const [domain, setDomain] = useState<Domain>(defaultDomain)
  const [searchInput, setSearchInput] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 20

  const [selectedDataset, setSelectedDataset] = useState<ExplorerDataset | null>(null)
  const detailTrigger = useRef<HTMLButtonElement>(null)

  const departmentName = context.departments[0]?.department_name

  const catalogQuery = useQuery({
    queryKey: [
      'manager',
      'catalog',
      context.user_id,
      { domain, search: appliedSearch, page, pageSize },
    ],
    queryFn: () =>
      API_ManagerCatalog({
        domain,
        search: appliedSearch || undefined,
        limit: pageSize,
        offset: page * pageSize,
      }),
  })

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    setAppliedSearch(searchInput.trim())
    setPage(0)
  }

  const filteredDatasets = catalogQuery.data?.items ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<FolderGit2 />}
        breadcrumb={['Quản lý dữ liệu', label(domain), ...(departmentName ? [departmentName] : [])]}
        title="Chất lượng dữ liệu phòng ban"
        description="Xem tiến trình nạp gần nhất, số dòng cần sửa và báo cáo của từng bộ dữ liệu."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {context.domains.length > 1 && (
              <select
                aria-label="Chọn lĩnh vực"
                value={domain}
                onChange={(e) => {
                  setDomain(e.target.value as Domain)
                  setPage(0)
                  setSelectedDataset(null)
                }}
                className={filterControlClassName}
              >
                {context.domains.map((item) => (
                  <option key={item.domain} value={item.domain}>
                    {item.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        }
      />

      {/* Bộ lọc danh mục */}
      <FilterForm onSubmit={handleSearchSubmit}>
        <div className="relative min-w-0 basis-full sm:basis-80">
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" />
          <input
            type="search"
            aria-label="Tìm bộ dữ liệu theo tên hoặc mã"
            placeholder="Tìm kiếm bộ dữ liệu theo tên hoặc mã…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className={`${filterControlClassName} w-full pl-9`}
          />
        </div>
      </FilterForm>

      {/* Dataset Table */}
      <Card>
        {catalogQuery.isPending ? (
          <TableSkeleton rows={5} columns={4} />
        ) : catalogQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(catalogQuery.error, 'Không thể tải danh mục bộ dữ liệu.')}
            onRetry={() => void catalogQuery.refetch()}
            retrying={catalogQuery.isFetching}
          />
        ) : filteredDatasets.length === 0 ? (
          <EmptyState
            title="Không có bộ dữ liệu nào"
            description="Phòng ban chưa quy hoạch bộ dữ liệu nào hoặc không có dữ liệu khớp bộ lọc."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tên bộ dữ liệu</th>
                    <th className="px-4 py-3 font-semibold">Lĩnh vực</th>
                    <th className="px-4 py-3 font-semibold">Cập nhật báo cáo gần nhất</th>
                    <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {filteredDatasets.map((ds) => (
                    <tr key={ds.dataset_id} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <FolderGit2 className="size-4 shrink-0 text-primary" />
                          <div>
                            <span>{ds.dataset_name}</span>
                            {ds.description && (
                              <p className="line-clamp-1 text-[11px] font-normal text-slate-500">
                                {ds.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Tag tone="indigo">{label(ds.domain)}</Tag>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {ds.last_published_at
                          ? formatDateTime(ds.last_published_at)
                          : 'Chưa có báo cáo'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            className="h-8 px-2 text-xs"
                            onClick={(event) => {
                              detailTrigger.current = event.currentTarget
                              setSelectedDataset(ds)
                            }}
                            icon={<Eye className="size-3.5 text-slate-600" />}
                          >
                            Chi tiết
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paging
              page={page}
              setPage={setPage}
              total={catalogQuery.data?.total}
              count={filteredDatasets.length}
              size={pageSize}
            />
          </>
        )}
      </Card>

      {selectedDataset && (
        <DatasetSummaryDialog
          dataset={selectedDataset}
          userId={context.user_id}
          onClose={() => setSelectedDataset(null)}
          restoreFocus={() => detailTrigger.current?.focus()}
        />
      )}
    </div>
  )
}
