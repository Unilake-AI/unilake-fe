import { redirect } from 'next/navigation'

/** Yêu cầu xử lý lỗi thuộc quản trị dữ liệu (/data/quality); admin không có quyền dùng. */
export default function AdminQualityIssuesPage() {
  redirect('/admin/settings')
}
