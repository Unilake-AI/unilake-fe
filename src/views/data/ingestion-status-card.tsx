'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'

import { getIngestionStatus, ingestionStatusKey } from '@/api/admin/system-status'
import { getApiErrorMessage } from '@/api/http'
import { DailyStackChart } from '@/components/charts/daily-stack-chart'
import { Card, ErrorState, LoadingState, formatNumber } from '@/components/page/page-parts'
import { Conclusion, Stat } from '@/components/page/status-parts'
import { Button } from '@/components/ui/button'

/** Hàng chờ từng bước, lỗi 24 giờ và lượt nạp 14 ngày cho quản trị dữ liệu. */
export function IngestionStatusCard() {
  const status = useQuery({
    queryKey: ingestionStatusKey,
    queryFn: getIngestionStatus,
    refetchInterval: 30_000,
  })

  return (
    <Card
      title="Tình trạng nạp dữ liệu"
      subtitle="Tệp đi qua 3 bước: đọc tệp → làm sạch → tổng hợp"
    >
      {status.isPending && <LoadingState label="Đang kiểm tra hàng chờ…" />}
      {status.isError && (
        <ErrorState
          message={getApiErrorMessage(status.error, 'Không lấy được tình trạng nạp dữ liệu.')}
          onRetry={() => void status.refetch()}
        />
      )}
      {status.data && (
        <div className="space-y-4" data-testid="ingestion-status">
          <Conclusion healthy={status.data.healthy}>{status.data.conclusion}</Conclusion>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              {status.data.stages.map((stage) => (
                <Stat
                  key={stage.key}
                  label={stage.name}
                  value={`${formatNumber(stage.waiting)} chờ`}
                  hint={
                    stage.failed_24h > 0
                      ? `${stage.failed_24h} lỗi trong 24 giờ`
                      : 'Không lỗi trong 24 giờ'
                  }
                />
              ))}
            </div>
            <DailyStackChart
              title="Lượt nạp tệp 14 ngày qua"
              unit="lượt nạp"
              data={status.data.daily}
              series={[
                { key: 'ok', label: 'Thành công' },
                { key: 'failed', label: 'Lỗi' },
                { key: 'other', label: 'Đang xử lý' },
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/data/files">Xem các tệp đã nạp</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/data/quality">Xem chất lượng dữ liệu</Link>
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
