import { redirect } from 'next/navigation'

// Đường dẫn cũ của trang Báo cáo.
export default function ManagerAnalyticsPage() {
  redirect('/manager/reports')
}
