import { redirect } from 'next/navigation'

// Trang "Phân tích số liệu" đã gỡ: các chủ đề trùng với trang Tổng quan và các trang phân tích nghiệp vụ.
export default function ManagerAnalyticsExplorePage() {
  redirect('/manager')
}
