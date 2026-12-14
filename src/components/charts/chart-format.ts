const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 20 })
const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const compactNumber = new Intl.NumberFormat('vi-VN', { notation: 'compact' })

export const chartBrand = {
  dark: '#881337',
  primary: '#BE123C',
  medium: '#E11D48',
  light: '#FB7185',
  soft: '#FFF1F2',
  pale: '#FDA4AF',
} as const

export const chartPalette = [
  chartBrand.primary,
  chartBrand.light,
  chartBrand.dark,
  chartBrand.pale,
  chartBrand.medium,
]
export const chartGradient = [chartBrand.light, chartBrand.medium, chartBrand.primary]
export const chartStatus = {
  success: '#15803D',
  warning: '#B45309',
  error: chartBrand.dark,
  neutral: '#64748B',
}

export function chartNumber(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? number.format(value) : '—'
}

export function chartAxisNumber(value: number) {
  return Math.abs(value) >= 10000 ? compactNumber.format(value) : chartNumber(value)
}

export function chartValue(value: number | null | undefined, unit: string) {
  if (value == null || !Number.isFinite(value)) return '—'
  if (unit === '%') return `${percent.format(value)}%`
  return [chartNumber(value), unit].filter(Boolean).join(' ')
}

export function chartNumericValue(value: unknown) {
  const numeric =
    typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : value
  return typeof numeric === 'number' && Number.isFinite(numeric) ? numeric : null
}

export function periodOrder(period: string) {
  const text = period.trim()
  const isoWeek = /^(\d{4})-?W(\d{2})$/i.exec(text)
  if (isoWeek) {
    const year = Number(isoWeek[1])
    const week = Number(isoWeek[2])
    const january4 = new Date(Date.UTC(year, 0, 4))
    const monday = Date.UTC(year, 0, 4 - ((january4.getUTCDay() + 6) % 7))
    const date = monday + (week - 1) * 7 * 86_400_000
    const thursday = new Date(date + 3 * 86_400_000)
    return week >= 1 && thursday.getUTCFullYear() === year ? date : null
  }
  const iso =
    /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(text) ??
    /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}/.exec(text)
  const local = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(period.trim())
  const monthYear = /^(\d{1,2})\/(\d{4})$/.exec(period.trim())
  const parts = iso
    ? [iso[1], iso[2] ?? '1', iso[3] ?? '1']
    : local
      ? [local[3], local[2], local[1]]
      : monthYear
        ? [monthYear[2], monthYear[1], '1']
        : null
  if (!parts) return null
  const year = Number(parts[0])
  const month = Number(parts[1])
  const day = Number(parts[2])
  const key = Date.UTC(year, month - 1, day)
  const date = new Date(key)
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? key
    : null
}

export function orderedPeriods<T>(items: T[], getPeriod: (item: T) => string): T[] | null {
  const dated = items.map((item) => ({ item, order: periodOrder(getPeriod(item)) }))
  if (dated.some(({ order }) => order == null)) return null
  if (new Set(dated.map(({ order }) => order)).size !== dated.length) return null
  return dated.sort((a, b) => Number(a.order) - Number(b.order)).map(({ item }) => item)
}
