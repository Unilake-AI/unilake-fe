'use client'

import { useQuery } from '@tanstack/react-query'
import { Activity, CheckCircle2, CircleHelp, RefreshCw, XCircle } from 'lucide-react'

import { getSystemStatus, systemStatusKey } from '@/api/admin/system-status'
import type { ServiceStatus, SystemStatus } from '@/api/admin/system-status'
import { getApiErrorMessage } from '@/api/http'
import { DailyStackChart } from '@/components/charts/daily-stack-chart'
import {
  Card,
  ErrorState,
  LoadingState,
  PageHeader,
  formatNumber,
} from '@/components/page/page-parts'
import { Conclusion, Stat, localTime } from '@/components/page/status-parts'
import { Button } from '@/components/ui/button'

const PROVIDER_NAME: Record<string, string> = {
  anthropic: 'Claude (Anthropic)',
  groq: 'Groq',
  gemini: 'Gemini',
  openrouter: 'OpenRouter',
  mock: 'Mô hình giả lập',
}

const AI_ERRORS: Record<string, string> = {
  NLQ_UNAVAILABLE: 'Mô hình AI không phản hồi',
  LLM_QUOTA_EXCEEDED: 'Hết hạn mức gọi mô hình',
  LLM_ALL_PROVIDERS_FAILED: 'Mọi mô hình đều lỗi',
}

const STATE_LABEL = {
  up: { text: 'Đang chạy', className: 'text-emerald-700', Icon: CheckCircle2 },
  down: { text: 'Đã dừng', className: 'text-rose-700', Icon: XCircle },
  unknown: { text: 'Chưa rõ', className: 'text-amber-700', Icon: CircleHelp },
} as const

function ServiceTile({ service }: { service: ServiceStatus }) {
  const { text, className, Icon } = STATE_LABEL[service.state]
  const isWorker = !['api', 'database', 'storage'].includes(service.key)
  return (
    <li
      className={`rounded-md border p-3 ${service.state === 'up' ? 'border-slate-200' : 'border-rose-200 bg-rose-50/40'}`}
      data-testid={`service-${service.key}`}
    >
      <p className="text-sm font-medium text-slate-900">{service.name}</p>
      <p className={`mt-1 flex items-center gap-1 text-xs font-semibold ${className}`}>
        <Icon className="size-3.5" aria-hidden="true" />
        {text}
      </p>
      <p className="mt-1 text-[11px] text-slate-500">
        {service.detail ??
          (isWorker && service.last_seen_at
            ? `Tín hiệu gần nhất ${localTime(service.last_seen_at, true)}`
            : isWorker
              ? 'Chưa từng gửi tín hiệu'
              : ' ')}
      </p>
      {service.state !== 'up' && <p className="mt-1 text-xs text-slate-700">{service.impact}</p>}
    </li>
  )
}

function minutesText(minutes: number) {
  if (minutes % 60 === 0) return `${minutes / 60} giờ`
  return minutes > 60 ? `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút` : `${minutes} phút`
}

function AiCard({ data }: { data: SystemStatus['ai'] }) {
  return (
    <Card title="Hỏi AI" subtitle="Mô hình trả lời câu hỏi về dữ liệu">
      <div className="space-y-4">
        <Conclusion healthy={data.healthy}>{data.conclusion}</Conclusion>
        <div>
          <p className="text-xs font-semibold text-slate-700">Thứ tự dùng mô hình</p>
          <ol className="mt-1 space-y-1 text-sm">
            {data.models.slice(0, 4).map((model, index) => (
              <li key={`${model.provider}-${model.model}`} className="flex min-w-0 gap-2">
                <span className="w-5 shrink-0 text-right tabular-nums text-slate-500">
                  {index + 1}.
                </span>
                <span className="min-w-0 truncate">
                  {PROVIDER_NAME[model.provider] ?? model.provider}{' '}
                  <span className="font-mono text-xs text-slate-600">{model.model}</span>
                  {index === 0 && (
                    <span className="ml-1 text-xs text-emerald-700">· đang dùng</span>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {data.models.length > 4 && (
            <p className="ml-7 text-xs text-slate-500">
              và {data.models.length - 4} mô hình dự phòng khác
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat
            label="Câu hỏi hôm nay"
            value={formatNumber(data.questions_today)}
            hint={data.failed_today ? `${data.failed_today} bị lỗi` : 'Không có lỗi'}
          />
          <Stat
            label="Hạn mức mỗi ngày"
            value={`${formatNumber(data.requests_per_day_limit)} lượt`}
            hint={`${formatNumber(data.daily_token_budget)} token`}
          />
          <Stat
            label="Lỗi gần nhất"
            value={data.last_error_at ? localTime(data.last_error_at) : 'Chưa có'}
            hint={
              data.last_error_code
                ? (AI_ERRORS[data.last_error_code] ?? data.last_error_code)
                : undefined
            }
          />
        </div>
        <DailyStackChart
          title="Câu hỏi Hỏi AI 14 ngày qua"
          unit="câu hỏi"
          data={data.daily}
          series={[
            { key: 'ok', label: 'Có kết quả' },
            { key: 'failed', label: 'Lỗi' },
            { key: 'other', label: 'Không có dữ liệu' },
          ]}
        />
        <p className="text-[11px] text-slate-500">
          Số câu hỏi lấy từ lịch sử Hỏi AI của trưởng phòng. Hệ thống chưa lưu phần hạn mức đã dùng,
          nên chỉ hiện mức tối đa.
        </p>
      </div>
    </Card>
  )
}

function SessionCard({ data }: { data: SystemStatus['sessions'] }) {
  return (
    <Card title="Phiên đăng nhập" subtitle="Chỉ để xem, đổi trong cấu hình máy chủ">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          <Stat
            label="Hết hạn đăng nhập sau"
            value={minutesText(data.access_token_minutes)}
            hint="sau đó tự gia hạn nếu vẫn đang dùng"
          />
          <Stat label="Tự gia hạn tối đa" value={`${data.refresh_token_days} ngày`} />
          <Stat
            label="Phiên đang mở"
            value={formatNumber(data.active_sessions)}
            hint="trong 7 ngày"
          />
        </div>
        <DailyStackChart
          title="Số người đăng nhập mỗi ngày"
          unit="người"
          data={data.daily_logins}
          series={[{ key: 'ok', label: 'Người đăng nhập' }]}
        />
      </div>
    </Card>
  )
}

export function SystemStatusView() {
  const status = useQuery({
    queryKey: systemStatusKey,
    queryFn: getSystemStatus,
    refetchInterval: 30_000,
  })

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<Activity />}
        breadcrumb={['Quản trị hệ thống']}
        title="Tình trạng hệ thống"
        description="Xem nhanh dịch vụ nào đang chạy và Hỏi AI có lỗi không, để trả lời khi người dùng báo sự cố."
        actions={
          <Button
            variant="outline"
            onClick={() => void status.refetch()}
            disabled={status.isFetching}
          >
            <RefreshCw className={`mr-1.5 size-4 ${status.isFetching ? 'animate-spin' : ''}`} />
            Kiểm tra lại
          </Button>
        }
      />

      {status.isPending && <LoadingState label="Đang kiểm tra hệ thống…" />}
      {status.isError && (
        <ErrorState
          message={getApiErrorMessage(
            status.error,
            'Không lấy được tình trạng hệ thống. Có thể máy chủ API đang dừng.'
          )}
          onRetry={() => void status.refetch()}
        />
      )}

      {status.data && (
        <>
          <section
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 ${
              status.data.healthy
                ? 'border-emerald-200 bg-emerald-50'
                : 'border-amber-200 bg-amber-50'
            }`}
            data-testid="system-conclusion"
          >
            <Conclusion healthy={status.data.healthy}>{status.data.conclusion}</Conclusion>
            <span className="text-xs text-slate-600">
              Kiểm tra lúc {localTime(status.data.checked_at, true)}, tự làm mới mỗi 30 giây
            </span>
          </section>

          <Card
            title="Dịch vụ nền"
            subtitle="Tiến trình gửi tín hiệu mỗi 10 giây, quá 90 giây không thấy là đã dừng"
          >
            <div className="space-y-3">
              <Conclusion healthy={status.data.services.every((s) => s.state === 'up')}>
                {status.data.services_conclusion}
              </Conclusion>
              <ul className="grid grid-cols-2 gap-2 xl:grid-cols-3">
                {status.data.services.map((service) => (
                  <ServiceTile key={service.key} service={service} />
                ))}
              </ul>
            </div>
          </Card>
          <div className="grid gap-5 xl:grid-cols-2">
            <AiCard data={status.data.ai} />
            <SessionCard data={status.data.sessions} />
          </div>
        </>
      )}
    </div>
  )
}
