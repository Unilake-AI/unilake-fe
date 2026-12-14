import type { BreakdownItem } from '@/api/manager/analytics'

function semesterNumber(value: string | null) {
  const token = value
    ?.trim()
    .toLowerCase()
    .match(/^(?:hk|học kỳ)\s*(1|2|3|hè|he)(?=$|[\s.-])/)?.[1]
  return token === '1' || token === '2' ? Number(token) : token ? 3 : null
}

export function semesterSeries(items: BreakdownItem[]) {
  const points = items.map((item) => {
    const academicYear = String(item.extra?.academic_year ?? '').trim()
    const year = /^([0-9]{4})\s*[-–/]\s*([0-9]{4})$/.exec(academicYear)
    const semester = semesterNumber(item.label) ?? semesterNumber(item.key)
    const start = Number(year?.[1])
    const end = Number(year?.[2])
    const order = semester != null && end === start + 1 ? start * 3 + semester : null
    return {
      ...item,
      label:
        academicYear && !item.label.includes(academicYear)
          ? `${item.label} · ${academicYear}`
          : item.label,
      order,
    }
  })
  const orders = points.map(({ order }) => order)
  const chronological =
    orders.every((order) => order != null) && new Set(orders).size === points.length
  return {
    points: chronological ? points.sort((a, b) => Number(a.order) - Number(b.order)) : points,
    chronological,
  }
}
