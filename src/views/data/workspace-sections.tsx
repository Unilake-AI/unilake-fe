import Link from 'next/link'

const qualitySections = [
  ['/data/quality', 'Tổng quan chất lượng'],
  ['/data/quarantine', 'Dữ liệu cần sửa'],
  ['/data/quality/requests', 'Yêu cầu sửa lỗi'],
  ['/data/quality/verification', 'Chờ xác minh'],
  ['/data/quality/completed', 'Lịch sử xử lý'],
] as const

const operationsSections = [
  ['/data/pipeline', 'Công việc xử lý'],
  ['/data/ingestion', 'Lịch sử tiếp nhận'],
  ['/data/cleaning', 'Kiểm tra và làm sạch'],
  ['/data/silver', 'Phiên bản dữ liệu'],
  ['/data/gold', 'Tổng hợp và đồng bộ'],
  ['/data/workers', 'Máy xử lý'],
] as const

export function WorkspaceSections({
  area,
  current,
}: {
  area: 'quality' | 'operations'
  current: string
}) {
  return (
    <nav aria-label={area === 'quality' ? 'Trung tâm chất lượng' : 'Vận hành dữ liệu'}>
      <ul className="flex flex-wrap gap-1 rounded-lg border bg-slate-50 p-1 dark:bg-card">
        {(area === 'quality' ? qualitySections : operationsSections).map(([href, title]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? 'page' : undefined}
              className="block rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-card hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-primary"
            >
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
