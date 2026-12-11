import { AlertTriangle, CheckCircle2 } from 'lucide-react'

/** Giờ Việt Nam dạng "14:05 11/12", hoặc "14:05:30" khi cần giây. */
export function localTime(value: string, withSeconds = false) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(value))
      .map((part) => [part.type, part.value])
  )
  const time = `${parts.hour}:${parts.minute}`
  return withSeconds ? `${time}:${parts.second}` : `${time} ${parts.day}/${parts.month}`
}

/** Câu kết luận có biểu tượng: xanh khi ổn, vàng khi cần xem. */
export function Conclusion({ healthy, children }: { healthy: boolean; children: string }) {
  return (
    <p
      className={`flex items-start gap-2 text-sm font-medium ${
        healthy ? 'text-emerald-800' : 'text-amber-900'
      }`}
    >
      {healthy ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
      ) : (
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
      )}
      {children}
    </p>
  )
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-md border border-slate-200 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  )
}
