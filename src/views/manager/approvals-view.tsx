'use client'

import { useId, useState } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardCheck, History } from 'lucide-react'

import { getApiErrorMessage } from '@/api/http'
import {
  API_ApproveProfile,
  API_ProfileRevisions,
  API_ReviewQueue,
  API_ReviewHistory,
  API_RevokeApproval,
} from '@/api/manager/reviews'
import type { ReviewProfile } from '@/api/manager/reviews'
import {
  PageHeader,
  EmptyState,
  ErrorState,
  LoadingState,
  formatDateTime,
} from '@/components/page/page-parts'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

import { ManagerGate, label } from './report-parts'

export function ManagerApprovalsView() {
  return (
    <ManagerGate>
      {(context) => <ReviewList key={context.user_id} userId={context.user_id} />}
    </ManagerGate>
  )
}

function ReviewList({ userId }: { userId: number }) {
  const [tab, setTab] = useState('pending')
  const query = useQuery({
    queryKey: ['manager', 'reviews', userId],
    queryFn: API_ReviewQueue,
    refetchInterval: 15_000,
  })

  const history = useQuery({
    queryKey: ['manager', 'reviews', userId, 'history'],
    queryFn: API_ReviewHistory,
    enabled: tab === 'history' && Boolean(query.data?.grants.length) && !query.isError,
    refetchInterval: 15_000,
  })
  const pending = query.data?.items.filter((profile) => profile.status === 'PENDING') ?? []
  const completed =
    history.data?.items.filter(
      (profile) => profile.status === 'APPROVED' || profile.status === 'REVOKED'
    ) ?? []
  function cards(items: ReviewProfile[]) {
    return items.map((profile) => {
      const grant = query.data?.grants.find((item) => item.domain === profile.definition.domain)
      return grant ? (
        <ReviewItem
          key={JSON.stringify([
            profile.profile_id,
            profile.revision,
            profile.status,
            profile.can_approve,
            profile.can_revoke,
          ])}
          profile={profile}
          grantId={grant.grant_id}
        />
      ) : null
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ClipboardCheck />}
        breadcrumb={['Quản lý đơn vị', 'Phê duyệt dữ liệu']}
        title="Phê duyệt quy tắc chuẩn hóa dữ liệu"
        description="Xem thay đổi trong quy tắc kiểm tra dữ liệu và quyết định trong phạm vi được giao."
      />

      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          message={getApiErrorMessage(query.error, 'Không thể tải cấu hình cần duyệt.')}
          onRetry={() => void query.refetch()}
        />
      ) : !query.data.grants.length ? (
        <EmptyState
          title="Bạn chưa được cấp quyền phê duyệt"
          description="Liên hệ quản trị viên để kiểm tra quyền phê duyệt của phòng ban."
        />
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="pending">Chờ phê duyệt</TabsTrigger>
            <TabsTrigger value="history">Lịch sử phê duyệt</TabsTrigger>
          </TabsList>
          <TabsContent value="pending" className="space-y-3">
            {pending.length ? (
              cards(pending)
            ) : (
              <EmptyState title="Không có yêu cầu chờ phê duyệt" />
            )}
          </TabsContent>
          <TabsContent value="history" className="space-y-3">
            {history.isPending ? (
              <LoadingState />
            ) : history.isError ? (
              <ErrorState
                message="Không thể tải lịch sử phê duyệt."
                onRetry={() => void history.refetch()}
              />
            ) : completed.length ? (
              cards(completed)
            ) : (
              <EmptyState title="Chưa có quyết định phê duyệt" />
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

function ReviewItem({ profile, grantId }: { profile: ReviewProfile; grantId: string }) {
  const evidenceId = useId()
  const partialId = useId()
  const [evidence, setEvidence] = useState('')
  const [partial, setPartial] = useState('')
  const [showRevisions, setShowRevisions] = useState(false)
  const client = useQueryClient()

  const revisionsQuery = useQuery({
    queryKey: ['manager', 'reviews', 'revisions', profile.profile_id],
    queryFn: () => API_ProfileRevisions(profile.profile_id),
    staleTime: 15_000,
  })

  const mutation = useMutation({
    mutationFn: (action: 'approve' | 'revoke') =>
      action === 'approve'
        ? API_ApproveProfile(profile.profile_id, {
            expected_revision: profile.revision,
            expected_fingerprint: profile.fingerprint,
            grant_id: grantId,
            evidence: evidence.trim(),
            allow_partial_publication: partial === 'yes',
          })
        : API_RevokeApproval(profile.profile_id, profile.revision, evidence.trim()),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['manager', 'reviews'] })
    },
  })

  const definition = profile.definition
  const isApproved = profile.status === 'APPROVED'
  const isRevoked = profile.status === 'REVOKED'

  const datasetName = profile.dataset_name || label(definition.entity)
  const previous = revisionsQuery.data?.find(
    (entry) => Number(entry.revision) === profile.revision - 1
  )?.definition
  const fieldNames = new Set([
    ...Object.keys(previous?.field_mapping ?? {}),
    ...Object.keys(definition.field_mapping),
  ])
  const changes = [...fieldNames].filter(
    (field) => previous?.field_mapping[field] !== definition.field_mapping[field]
  )
  const approval = revisionsQuery.data?.find((item) => Number(item.revision) === profile.revision)
  return (
    <div className="shadow-xs space-y-6 rounded-xl border border-slate-200/90 bg-white p-6">
      {/* Header status */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{datasetName}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {label(definition.domain)} · {label(definition.entity)} · Phiên bản {profile.revision}
          </p>
        </div>

        <span
          className={cn(
            'rounded-full px-3 py-1 text-xs font-semibold',
            isApproved
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
              : isRevoked
                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                : 'border border-amber-200 bg-amber-50 text-amber-700'
          )}
        >
          {isApproved ? 'Đã phê duyệt' : isRevoked ? 'Đã thu hồi' : 'Chờ phê duyệt'}
        </span>
      </div>

      <dl className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-2">
        {profile.proposed_by && (
          <div>
            <dt className="text-muted-foreground">Người đề xuất</dt>
            <dd>{profile.proposed_by}</dd>
          </div>
        )}
        {profile.proposed_at && (
          <div>
            <dt className="text-muted-foreground">Ngày đề xuất</dt>
            <dd>{formatDateTime(profile.proposed_at)}</dd>
          </div>
        )}
        {profile.decided_at && (
          <div>
            <dt className="text-muted-foreground">Ngày quyết định</dt>
            <dd>{formatDateTime(profile.decided_at)}</dd>
          </div>
        )}
        <div>
          <dt className="text-muted-foreground">Bộ dữ liệu</dt>
          <dd>{datasetName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Phạm vi ảnh hưởng</dt>
          <dd>
            {label(definition.domain)} · {label(definition.entity)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Có hiệu lực từ</dt>
          <dd>{formatDateTime(definition.effective_at)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Dòng trùng hoàn toàn</dt>
          <dd>
            {definition.collapse_exact_duplicates
              ? 'Gộp thành một dòng'
              : 'Giữ theo quy tắc của bộ dữ liệu'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Kết quả kiểm tra</dt>
          <dd>Chưa có kết quả kiểm thử đính kèm.</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Lý do đề xuất</dt>
          <dd>{approval?.note || 'Chưa có lý do đề xuất đính kèm.'}</dd>
        </div>
        {approval?.evidence && (
          <div>
            <dt className="text-muted-foreground">Căn cứ quyết định</dt>
            <dd>{approval.evidence}</dd>
          </div>
        )}
      </dl>
      <section className="space-y-2 rounded-lg border p-4 text-sm">
        <h3 className="font-semibold">
          {previous ? 'Cột thay đổi so với phiên bản trước' : 'Cột nguồn được sử dụng'}
        </h3>
        {changes.length ? (
          <ul className="space-y-1">
            {changes.map((field) => (
              <li key={field}>
                {label(field)} ·{' '}
                {previous ? (previous.field_mapping[field] ?? 'Chưa sử dụng') + ' → ' : ''}
                {definition.field_mapping[field] ?? 'Ngừng sử dụng'}
              </li>
            ))}
          </ul>
        ) : (
          <p>Danh sách cột không đổi.</p>
        )}
        {previous &&
          previous.collapse_exact_duplicates !== definition.collapse_exact_duplicates && (
            <p>Quy tắc gộp dòng trùng hoàn toàn đã thay đổi.</p>
          )}
      </section>

      {/* Technical details & revision history toggles */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRevisions((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <History className="size-3.5 text-primary" aria-hidden="true" />
            <span>{showRevisions ? 'Ẩn lịch sử phiên bản' : 'Xem lịch sử phiên bản'}</span>
          </button>
        </div>

        {showRevisions && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-xs">
            <h3 className="mb-2.5 font-semibold text-slate-800">Lịch sử phiên bản quy tắc</h3>
            {revisionsQuery.isPending ? (
              <LoadingState label="Đang tải lịch sử phiên bản…" />
            ) : revisionsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(
                  revisionsQuery.error,
                  'Không thể tải lịch sử phiên bản quy tắc.'
                )}
                onRetry={() => void revisionsQuery.refetch()}
              />
            ) : !revisionsQuery.data?.length ? (
              <p className="text-slate-500">Chưa có lịch sử phiên bản nào được ghi nhận.</p>
            ) : (
              <div className="space-y-2">
                {revisionsQuery.data.map((rev, idx) => (
                  <div
                    key={`${rev.revision}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">
                        Phiên bản {rev.revision}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                          rev.status === 'APPROVED'
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : rev.status === 'REVOKED'
                              ? 'border border-rose-200 bg-rose-50 text-rose-700'
                              : 'border border-amber-200 bg-amber-50 text-amber-700'
                        )}
                      >
                        {label(rev.status)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(rev.revoked_at ?? rev.approved_at ?? rev.created_at ?? null)}
                    </p>
                    {(rev.evidence || rev.note) && (
                      <p className="mt-1.5 rounded bg-slate-50 p-2 text-slate-700">
                        {rev.evidence || rev.note}
                      </p>
                    )}
                    {(rev.revocation_reason || rev.reason) && (
                      <p className="mt-1.5 rounded bg-rose-50 p-2 text-rose-700">
                        Lý do thu hồi: {rev.revocation_reason || rev.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Decision form */}
      {(profile.can_approve || profile.can_revoke) && (
        <form
          className="space-y-4 border-t border-slate-100 pt-4"
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate(profile.can_approve ? 'approve' : 'revoke')
          }}
        >
          <div>
            <label
              htmlFor={evidenceId}
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              {profile.can_approve ? 'Căn cứ phê duyệt nghiệp vụ' : 'Lý do thu hồi quyết định'}
            </label>
            <textarea
              id={evidenceId}
              required
              minLength={10}
              maxLength={2000}
              value={evidence}
              onChange={(event) => setEvidence(event.target.value)}
              placeholder="Nhập căn cứ nghiệp vụ (tối thiểu 10 ký tự)..."
              className="shadow-xs mt-1.5 min-h-20 w-full rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {profile.can_approve && (
            <div>
              <label
                htmlFor={partialId}
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Khi có bản ghi lỗi, có cho phép công bố phần dữ liệu hợp lệ?
              </label>
              <select
                id={partialId}
                required
                value={partial}
                onChange={(event) => setPartial(event.target.value)}
                className="shadow-xs mt-1.5 rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Chọn quyết định</option>
                <option value="no">Không cho phép</option>
                <option value="yes">Cho phép</option>
              </select>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={
                mutation.isPending ||
                evidence.trim().length < 10 ||
                (profile.can_approve && !partial)
              }
              className="shadow-xs rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {mutation.isPending
                ? 'Đang gửi…'
                : profile.can_approve
                  ? `Phê duyệt phiên bản ${profile.revision}`
                  : 'Thu hồi quyết định phê duyệt'}
            </button>
          </div>
        </form>
      )}

      {mutation.isError && (
        <ErrorState
          message={getApiErrorMessage(
            mutation.error,
            'Không thể lưu quyết định. Tải lại để kiểm tra phiên bản và quyền phê duyệt.'
          )}
        />
      )}
    </div>
  )
}
