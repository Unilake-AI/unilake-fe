'use client'

import { useState } from 'react'

import { BookOpen, Calendar, ChevronDown, ChevronRight, GraduationCap, Layers, ListOrdered, Users } from 'lucide-react'

import { Card } from '@/components/page/page-parts'

const ROADMAP_BY_DOMAIN: Record<
  string,
  { step: number; title: string; detail: string; icon: typeof Layers }[]
> = {
  academic: [
    { step: 1, title: 'Danh mục đào tạo', detail: 'Khoa, ngành, học kỳ, học phần', icon: Layers },
    { step: 2, title: 'Chương trình đào tạo', detail: 'Chương trình, khung và học phần trong khung', icon: BookOpen },
    { step: 3, title: 'Hồ sơ sinh viên', detail: 'Lớp sinh hoạt, sinh viên', icon: GraduationCap },
    { step: 4, title: 'Tổ chức giảng dạy', detail: 'Lớp học phần, phân công giảng viên', icon: Calendar },
    { step: 5, title: 'Kết quả đào tạo', detail: 'Đăng ký học phần, kết quả học tập', icon: ListOrdered },
  ],
  admissions: [
    { step: 1, title: 'Danh mục tuyển sinh', detail: 'Năm tuyển sinh, phương thức xét tuyển', icon: Layers },
    { step: 2, title: 'Hồ sơ thí sinh', detail: 'Thông tin thí sinh đăng ký', icon: Users },
    { step: 3, title: 'Xét tuyển & Nhập học', detail: 'Hồ sơ xét tuyển, kết quả, xác nhận nhập học', icon: ListOrdered },
  ],
  hr: [
    { step: 1, title: 'Danh mục nhân sự', detail: 'Chức vụ, danh mục trình độ', icon: Layers },
    { step: 2, title: 'Hồ sơ nhân sự', detail: 'Nhân viên, giảng viên, trình độ chuyên môn', icon: Users },
    { step: 3, title: 'Phân công công tác', detail: 'Phân công nhân sự theo đơn vị', icon: ListOrdered },
  ],
}

export function ImportDependencyGuide({ domain }: { domain: string }) {
  const [expanded, setExpanded] = useState(true)
  const steps = ROADMAP_BY_DOMAIN[domain] ?? ROADMAP_BY_DOMAIN.academic

  return (
    <Card
      title="Lộ trình nhập dữ liệu"
      subtitle="Nhập dữ liệu nền tảng trước để đảm bảo các dữ liệu liên quan có thể được liên kết."
      right={
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          <span>{expanded ? 'Thu gọn' : 'Mở rộng'}</span>
        </button>
      }
    >
      {expanded && (
        <ol className="divide-y divide-slate-100 px-4 py-1">
          {steps.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.step} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-slate-100 text-xs font-bold text-slate-700">
                    {item.step}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#172033]">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.detail}</p>
                  </div>
                </div>
                <Icon className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
