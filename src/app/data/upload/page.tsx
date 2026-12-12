import { redirect } from 'next/navigation'

/**
 * Quản trị dữ liệu không nạp tệp nghiệp vụ mới (phòng ban sở hữu dữ liệu tự nạp). Đường cũ
 * chuyển sang lịch sử tiếp nhận, nơi theo dõi các lần nạp của phòng ban.
 */
export default function Page() {
  redirect('/data/ingestion')
}
