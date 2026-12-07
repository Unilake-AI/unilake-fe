'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { getApiErrorMessage } from '@/api/http'
import { API_ListDatasets } from '@/api/shared/datasets'
import {
  API_ListImportFaculties,
  API_ListMappingRevisions,
  API_ListPendingValueMappingScopes,
  API_ListValueMappingRequests,
  API_ReviewValueMapping,
  API_ListStaffImportTypes,
  API_UpdateMapping,
  importMappingPath,
} from '@/api/staff/upload'
import { Button, Card, ErrorState, formatDateTime } from '@/components/page/page-parts'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { MappingRevision, MappingSourceType, StaffImportType } from '@/types/staff-upload'

const fieldClass = 'rounded-md border border-slate-300 px-2 py-1.5 text-sm'

function entries(value: string): Record<string, string> {
  const result = new Map<string, string>()
  for (const line of value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)) {
    const [label, field, extra] = line.split('=').map((part) => part.trim())
    if (!label || !field || extra !== undefined || result.has(label)) {
      throw new Error('Mỗi dòng cần một cặp duy nhất theo dạng giá trị nguồn = giá trị chuẩn.')
    }
    result.set(label, field)
  }
  return Object.fromEntries(result)
}

function entryText(value: Record<string, string> = {}) {
  return Object.entries(value)
    .map(([label, field]) => `${label} = ${field}`)
    .join('\n')
}

function FacultyCatalog({ datasetId, workflow }: { datasetId: number; workflow: string }) {
  const [query, setQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const catalog = useQuery({
    queryKey: ['import-faculties', datasetId, workflow, query, offset],
    queryFn: () => API_ListImportFaculties(datasetId, workflow, query, offset),
  })
  return (
    <section aria-label="Danh mục Khoa" className="space-y-2 rounded-md border p-3 text-sm">
      <h3 className="font-medium">Danh mục Khoa</h3>
      <label className="grid gap-1">
        Tìm theo tên hoặc mã khoa
        <input
          className={fieldClass}
          value={query}
          maxLength={150}
          onChange={(event) => {
            setQuery(event.target.value)
            setOffset(0)
          }}
        />
      </label>
      {catalog.isPending && <p role="status">Đang tải danh mục…</p>}
      {catalog.isError && (
        <ErrorState
          message="Không tải được danh mục Khoa."
          onRetry={() => void catalog.refetch()}
        />
      )}
      {catalog.data?.length === 0 && <p>Chưa tìm thấy khoa phù hợp.</p>}
      {catalog.data && catalog.data.length > 0 && (
        <ul className="divide-y">
          {catalog.data.map((faculty) => (
            <li key={faculty.code} className="flex justify-between gap-3 py-1.5">
              <span>
                {faculty.code} · {faculty.name}
              </span>
              <span>
                {faculty.status === 'ACTIVE'
                  ? 'Đang hoạt động'
                  : faculty.status === 'DRAFT'
                    ? 'Bản nháp'
                    : 'Ngừng hoạt động'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        {offset > 0 && <Button onClick={() => setOffset(offset - 25)}>Trang trước</Button>}
        {catalog.data?.length === 25 && (
          <Button onClick={() => setOffset(offset + 25)}>Trang sau</Button>
        )}
      </div>
    </section>
  )
}

function MappingEditor({
  path,
  workflow,
  current,
  valuesOnly = false,
}: {
  path: string
  workflow: StaffImportType
  current?: MappingRevision
  valuesOnly?: boolean
}) {
  const configuration = current?.configuration ?? {}
  const dictionaryFields = workflow.fields.filter(
    (field) => field.kind === 'boolean' || Object.keys(field.accepted_values ?? {}).length > 0
  )
  const [aliases, setAliases] = useState(entryText(configuration.aliases))
  const [synonyms, setSynonyms] = useState(entryText(configuration.synonyms))
  const [extensions, setExtensions] = useState(configuration.extensions?.join('\n') ?? '')
  const [valueAliases, setValueAliases] = useState(() =>
    Object.fromEntries(
      Object.entries(configuration.value_aliases ?? {}).map(([field, aliases]) => [
        field,
        entryText(aliases),
      ])
    )
  )
  const [reason, setReason] = useState('')
  const [removeProfile, setRemoveProfile] = useState('')
  const [editProfile, setEditProfile] = useState<{
    key: string
    fields: string
    ignored: string
  } | null>(null)
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: () =>
      API_UpdateMapping(path, {
        aliases: entries(aliases),
        synonyms: entries(synonyms),
        value_aliases: Object.fromEntries(
          Object.entries(valueAliases)
            .filter(([, lines]) => lines.trim())
            .map(([field, lines]) => [field, entries(lines)])
        ),
        extensions: extensions
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean),
        revision: current?.revision ?? 0,
        reason: reason.trim(),
        ...(removeProfile ? { remove_profile: removeProfile } : {}),
        ...(editProfile
          ? {
              edit_profile: {
                key: editProfile.key,
                fields: entries(editProfile.fields),
                ignored: editProfile.ignored
                  .split('\n')
                  .map((column) => column.trim())
                  .filter(Boolean),
              },
            }
          : {}),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['import-mapping', path] }),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!save.isPending && reason.trim()) save.mutate()
  }

  const profiles = Object.entries(configuration.profiles ?? {})
  return (
    <form onSubmit={submit} className="grid gap-3">
      <div hidden={valuesOnly} className="space-y-3">
        <details>
          <summary className="cursor-pointer text-sm font-medium">Trường chuẩn</summary>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {workflow.fields.map(({ name }) => (
              <li key={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        </details>
        <label className="grid gap-1 text-sm">
          Tên cột thay thế (mỗi dòng tên cột = trường chuẩn)
          <textarea
            className={fieldClass}
            rows={4}
            value={aliases}
            onChange={(event) => setAliases(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Từ đồng nghĩa theo nghiệp vụ (mỗi dòng tên cột = trường chuẩn)
          <textarea
            className={fieldClass}
            rows={3}
            value={synonyms}
            onChange={(event) => setSynonyms(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Cột bổ sung lưu sau khi làm sạch (mỗi dòng một tên cột)
          <textarea
            className={fieldClass}
            rows={3}
            value={extensions}
            onChange={(event) => setExtensions(event.target.value)}
          />
        </label>
      </div>
      <details open={valuesOnly} hidden={!valuesOnly} className="rounded border p-3">
        <summary className="cursor-pointer font-medium">Từ điển giá trị</summary>
        <div className="mt-3 grid gap-3">
          {dictionaryFields.map((field) => (
            <label className="grid gap-1 text-sm" key={field.name}>
              <code>{field.name}</code>
              Giá trị chuẩn{' '}
              {field.kind === 'boolean'
                ? 'true, false'
                : Array.from(new Set(Object.values(field.accepted_values ?? {}))).join(', ')}
              <textarea
                className={fieldClass}
                rows={2}
                placeholder="Giá trị nguồn = Giá trị chuẩn"
                value={valueAliases[field.name] ?? ''}
                onChange={(event) =>
                  setValueAliases({ ...valueAliases, [field.name]: event.target.value })
                }
              />
            </label>
          ))}
          {dictionaryFields.length === 0 && (
            <p className="text-sm text-slate-600">
              Công việc này không có trường enum hoặc boolean.
            </p>
          )}
        </div>
      </details>
      {!valuesOnly && profiles.length > 0 && (
        <fieldset className="grid gap-2 text-sm">
          <legend className="font-medium">Mẫu ánh xạ đã xác nhận</legend>
          {profiles.map(([key, profile]) => (
            <details className="rounded border p-2" key={key}>
              <summary className="cursor-pointer">{profile.columns.join(', ')}</summary>
              <ul className="mt-2">
                {Object.entries(profile.fields).map(([field, column]) => (
                  <li key={field}>
                    {column} → <code>{field}</code>
                  </li>
                ))}
                {profile.ignored.map((column) => (
                  <li key={column}>{column} → Bronze</li>
                ))}
              </ul>
              {editProfile?.key === key ? (
                <div className="mt-2 grid gap-2">
                  <label className="grid gap-1">
                    Ánh xạ (mỗi dòng trường chuẩn = tên cột)
                    <textarea
                      className={fieldClass}
                      rows={4}
                      value={editProfile.fields}
                      onChange={(event) =>
                        setEditProfile({ ...editProfile, fields: event.target.value })
                      }
                    />
                  </label>
                  <label className="grid gap-1">
                    Chỉ lưu tại Bronze (mỗi dòng một tên cột)
                    <textarea
                      className={fieldClass}
                      rows={3}
                      value={editProfile.ignored}
                      onChange={(event) =>
                        setEditProfile({ ...editProfile, ignored: event.target.value })
                      }
                    />
                  </label>
                  <Button type="button" onClick={() => setEditProfile(null)}>
                    Hủy sửa profile
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  onClick={() => {
                    if (removeProfile === key) setRemoveProfile('')
                    setEditProfile({
                      key,
                      fields: entryText(profile.fields),
                      ignored: profile.ignored.join('\n'),
                    })
                  }}
                >
                  Sửa profile
                </Button>
              )}
              <label className="mt-2 flex gap-2">
                <input
                  type="checkbox"
                  checked={removeProfile === key}
                  onChange={(event) => {
                    if (event.target.checked && editProfile?.key === key) setEditProfile(null)
                    setRemoveProfile(event.target.checked ? key : '')
                  }}
                />
                Ngừng dùng profile từ phiên bản tiếp theo
              </label>
            </details>
          ))}
        </fieldset>
      )}
      <label className="grid gap-1 text-sm">
        Lý do thay đổi
        <input
          className={fieldClass}
          required
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      {save.isError && (
        <p role="alert" className="text-sm text-red-700">
          {getApiErrorMessage(save.error, save.error.message || 'Không lưu được cấu hình.')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={!reason.trim() || save.isPending}>
          Lưu phiên bản mới
        </Button>
        <Button
          type="button"
          disabled={save.isPending}
          onClick={() => void queryClient.invalidateQueries({ queryKey: ['import-mapping', path] })}
        >
          Tải lại cấu hình
        </Button>
      </div>
    </form>
  )
}

function ValueMappingRequests({ path, workflow }: { path: string; workflow: StaffImportType }) {
  const queryClient = useQueryClient()
  const [reason, setReason] = useState('')
  const pending = useQuery({
    queryKey: ['value-mapping-requests', path],
    queryFn: () => API_ListValueMappingRequests(path),
  })
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'APPROVED' | 'REJECTED' }) =>
      API_ReviewValueMapping(path, id, { decision, reason: reason.trim() }),
    onSuccess: () => {
      setReason('')
      void queryClient.invalidateQueries({ queryKey: ['value-mapping-requests', path] })
      void queryClient.invalidateQueries({ queryKey: ['value-mapping-inbox'] })
      void queryClient.invalidateQueries({ queryKey: ['import-mapping', path] })
    },
  })
  return (
    <section className="space-y-2 border-t pt-4 text-sm">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-medium">Đề xuất ánh xạ tên cột và giá trị</h3>
        <Button type="button" onClick={() => void pending.refetch()} disabled={pending.isFetching}>
          Kiểm tra đề xuất mới
        </Button>
      </div>
      {pending.isError && (
        <p role="alert">{getApiErrorMessage(pending.error, 'Không tải được đề xuất.')}</p>
      )}
      {pending.data?.length === 0 && <p>Chưa có đề xuất chờ duyệt cho cấu hình này.</p>}
      {!!pending.data?.length && (
        <label className="grid gap-1">
          Lý do duyệt hoặc từ chối
          <input
            className={fieldClass}
            value={reason}
            maxLength={300}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
      )}
      {pending.data?.map((item) => (
        <div
          key={item.request_id}
          className="flex flex-wrap items-center justify-between gap-2 rounded border p-2"
        >
          <p>
            #{item.request_id} · {item.kind === 'HEADER' ? 'Tên cột' : 'Giá trị'} ·{' '}
            {workflow.fields.find(({ name }) => name === item.field)?.aliases[0] ?? item.field} · “
            {item.source_value}” → {item.target_value} · Tài khoản {item.requested_by}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={!reason.trim() || review.isPending}
              onClick={() => review.mutate({ id: item.request_id, decision: 'APPROVED' })}
            >
              Duyệt và lưu phiên bản
            </Button>
            <Button
              type="button"
              disabled={!reason.trim() || review.isPending}
              onClick={() => review.mutate({ id: item.request_id, decision: 'REJECTED' })}
            >
              Từ chối
            </Button>
          </div>
        </div>
      ))}
      {review.isError && (
        <p role="alert">{getApiErrorMessage(review.error, 'Không xử lý được đề xuất.')}</p>
      )}
      {review.isSuccess && (
        <p role="status">
          {review.data.status === 'APPROVED'
            ? `Đã duyệt ở phiên bản ${review.data.revision}.`
            : 'Đã từ chối đề xuất.'}
        </p>
      )}
    </section>
  )
}

function MappingConfiguration({ path, workflow }: { path: string; workflow: StaffImportType }) {
  const [offset, setOffset] = useState(0)
  const current = useQuery({
    queryKey: ['import-mapping', path, 0],
    queryFn: () => API_ListMappingRevisions(path, 0),
  })
  const page = useQuery({
    queryKey: ['import-mapping', path, offset],
    queryFn: () => API_ListMappingRevisions(path, offset),
    enabled: offset > 0,
  })
  const history = offset > 0 ? page : current
  const latest = current.data?.[0]
  if (current.isError && !current.data) {
    return (
      <ErrorState
        message={getApiErrorMessage(current.error, 'Không tải được cấu hình ánh xạ.')}
        onRetry={() => void current.refetch()}
      />
    )
  }
  if (!current.data) return <p aria-live="polite">Đang tải cấu hình…</p>
  return (
    <div className="space-y-6">
      <Tabs defaultValue="columns">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="columns">Ánh xạ tên cột</TabsTrigger>
          <TabsTrigger value="values">Ánh xạ giá trị</TabsTrigger>
          <TabsTrigger value="history">Lịch sử phiên bản</TabsTrigger>
        </TabsList>
        <TabsContent value="columns">
          <ValueMappingRequests key={path} path={path} workflow={workflow} />
          <MappingEditor
            key={latest?.revision ?? 0}
            path={path}
            current={latest}
            workflow={workflow}
          />
        </TabsContent>
        <TabsContent value="values">
          <ValueMappingRequests key={path} path={path} workflow={workflow} />
          <MappingEditor
            valuesOnly
            key={latest?.revision ?? 0}
            path={path}
            current={latest}
            workflow={workflow}
          />
        </TabsContent>
        <TabsContent value="history" className="space-y-2 border-t pt-4 text-sm">
          <h3 className="font-medium">Lịch sử thay đổi</h3>
          {history.isError && <p role="alert">Không tải được trang lịch sử.</p>}
          {history.data?.length === 0 && <p>Chưa có phiên bản trong trang này.</p>}
          {history.data?.map((item) => (
            <details key={item.revision} className="rounded border p-2">
              <summary className="cursor-pointer">
                Phiên bản {item.revision} · {formatDateTime(item.changed_at)}
              </summary>
              <p>
                {item.change_reason === 'PROFILE_CONFIRMED'
                  ? 'Xác nhận Mapping Profile'
                  : item.change_reason}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer">Chi tiết kỹ thuật</summary>
                <pre className="overflow-auto whitespace-pre-wrap">
                  {JSON.stringify(item.configuration, null, 2)}
                </pre>
              </details>
            </details>
          ))}
          {(offset > 0 || history.data?.length === 20) && (
            <div className="flex gap-2">
              <Button type="button" disabled={offset === 0} onClick={() => setOffset(offset - 20)}>
                Trang trước
              </Button>
              <Button
                type="button"
                disabled={history.data?.length !== 20}
                onClick={() => setOffset(offset + 20)}
              >
                Trang sau
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

export function ImportMappingView({
  initialDataset = '',
  initialSourceType = 'CSV',
  initialWorkflow = '',
}: {
  initialDataset?: string
  initialSourceType?: MappingSourceType
  initialWorkflow?: string
}) {
  const [datasetId, setDatasetId] = useState(initialDataset)
  const [sourceType, setSourceType] = useState<MappingSourceType>(initialSourceType)
  const [workflowId, setWorkflowId] = useState(initialWorkflow)
  const [inboxOffset, setInboxOffset] = useState(0)
  const inbox = useQuery({
    queryKey: ['value-mapping-inbox', inboxOffset],
    queryFn: () => API_ListPendingValueMappingScopes(inboxOffset),
  })
  const datasets = useQuery({
    queryKey: ['datasets', 'mapping-admin'],
    queryFn: async () => {
      const pageSize = 100
      const results = []
      for (let offset = 0; ; offset += pageSize) {
        const page = await API_ListDatasets({ limit: pageSize, offset })
        results.push(...page)
        if (page.length < pageSize) return results
      }
    },
  })
  const types = useQuery({
    queryKey: ['mapping-admin', 'workflows'],
    queryFn: API_ListStaffImportTypes,
  })
  const dataset = datasets.data?.find((item) => String(item.dataset_id) === datasetId)
  const workflows =
    types.data?.filter(
      (item) =>
        item.enabled &&
        item.domain === dataset?.domain &&
        (!dataset.upload_import_types || dataset.upload_import_types.includes(item.import_type))
    ) ?? []
  const workflow = workflows.find((item) => item.import_type === workflowId)
  const path =
    dataset && workflow
      ? importMappingPath(dataset.dataset_id, sourceType, workflow.import_type)
      : null

  return (
    <Card title="Ánh xạ tệp nhập">
      <div className="space-y-4">
        <details
          open={initialDataset ? true : undefined}
          className="space-y-2 rounded border p-3 text-sm"
        >
          <summary className="cursor-pointer font-medium">Hộp thư đề xuất ánh xạ giá trị</summary>
          {inbox.isError && (
            <p role="alert">{getApiErrorMessage(inbox.error, 'Không tải được hộp thư.')}</p>
          )}
          {inbox.data?.length === 0 && <p>Chưa có đề xuất chờ duyệt trong trang này.</p>}
          <ul className="space-y-1">
            {inbox.data?.map((scope) => (
              <li key={`${scope.dataset_id}:${scope.source_type}:${scope.workflow}`}>
                <button
                  type="button"
                  className="text-left text-primary underline"
                  onClick={() => {
                    setDatasetId(String(scope.dataset_id))
                    setSourceType(scope.source_type)
                    setWorkflowId(scope.workflow)
                  }}
                >
                  {scope.dataset_name} · {scope.source_type} ·{' '}
                  {types.data?.find((type) => type.import_type === scope.workflow)?.label ??
                    scope.workflow}{' '}
                  · {scope.pending_count} đề xuất
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void inbox.refetch()}>
              Tải lại hộp thư
            </Button>
            {inboxOffset > 0 && (
              <Button type="button" onClick={() => setInboxOffset(inboxOffset - 50)}>
                Trang trước
              </Button>
            )}
            {inbox.data?.length === 50 && (
              <Button type="button" onClick={() => setInboxOffset(inboxOffset + 50)}>
                Trang sau
              </Button>
            )}
          </div>
        </details>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="grid gap-1 text-sm">
            Bộ dữ liệu
            <select
              className={fieldClass}
              value={datasetId}
              onChange={(event) => {
                setDatasetId(event.target.value)
                setWorkflowId('')
              }}
            >
              <option value="">Chọn bộ dữ liệu</option>
              {datasets.data?.map((item) => (
                <option key={item.dataset_id} value={item.dataset_id}>
                  {item.dataset_name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Nguồn tải lên
            <select
              className={fieldClass}
              value={sourceType}
              onChange={(event) => setSourceType(event.target.value === 'CSV' ? 'CSV' : 'EXCEL')}
            >
              <option value="CSV">CSV</option>
              <option value="EXCEL">Excel</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Công việc
            <select
              className={fieldClass}
              value={workflowId}
              onChange={(event) => setWorkflowId(event.target.value)}
            >
              <option value="">Chọn công việc</option>
              {workflows.map((item) => (
                <option key={item.import_type} value={item.import_type}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {(datasets.isError || types.isError) && (
          <ErrorState
            message="Không tải được bộ dữ liệu hoặc công việc."
            onRetry={() => {
              void datasets.refetch()
              void types.refetch()
            }}
          />
        )}
        {dataset &&
          workflow &&
          ['academic_faculty', 'academic_major'].includes(workflow.import_type) && (
            <FacultyCatalog
              key={path}
              datasetId={dataset.dataset_id}
              workflow={workflow.import_type}
            />
          )}
        {path && workflow && <MappingConfiguration key={path} path={path} workflow={workflow} />}
      </div>
    </Card>
  )
}
