import { existsSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { ASK_AI_PATHS, ROLE_MENUS } from './menu'
import {
  ROLE_DEFINITIONS,
  ROLE_PRIORITY,
  getWorkspaceForRole,
  getWorkspaceFromPrefix,
} from './roles'

function pageFile(href: string): string {
  return path.join(process.cwd(), 'src/app', href, 'page.tsx')
}

describe('ROLE_MENUS', () => {
  const entries = Object.entries(ROLE_MENUS)

  it.each(entries)(
    'mọi mục menu của %s đều có trang và thuộc đúng không gian',
    (workspace, groups) => {
      for (const item of groups.flatMap((group) => group.items)) {
        expect(existsSync(pageFile(item.href)), `${item.href} chưa có page.tsx`).toBe(true)
        expect(getWorkspaceFromPrefix(item.href)).toBe(workspace)
      }
    }
  )

  it('mục đầu tiên của mỗi vai trò là trang chủ của vai trò đó', () => {
    for (const role of ROLE_PRIORITY) {
      const groups = ROLE_MENUS[getWorkspaceForRole(role)]
      expect(groups[0]?.items[0]?.href).toBe(ROLE_DEFINITIONS[role].homePath)
    }
  })

  it('gộp chức năng Data Admin theo nhóm nghiệp vụ và giữ các lối vào chính', () => {
    expect(ROLE_MENUS.DATA_ADMIN.map(({ groupTitle }) => groupTitle)).toEqual([
      'Tổng quan',
      'Quản lý dữ liệu',
      'Quản trị dữ liệu',
      'Vận hành',
      'Phân tích',
      'Cá nhân',
    ])
    expect(ROLE_MENUS.DATA_ADMIN.flatMap(({ items }) => items.map(({ href }) => href))).toEqual([
      '/data',
      '/data/datasets',
      '/data/sources',
      '/data/files',
      '/data/business',
      '/data/quality',
      '/data/profiles',
      '/data/pipeline',
      '/data/lineage',
      '/data/reports',
      '/data/notifications',
      '/data/activity',
      '/data/profile',
    ])
  })

  it('menu Staff, Manager và Viewer có Hỏi AI, Viewer có các dashboard', () => {
    expect(ASK_AI_PATHS.ADMIN).toBeUndefined()
    expect(ASK_AI_PATHS.VIEWER).toBe('/viewer/ask')
    expect(ASK_AI_PATHS.STAFF).toBe('/staff/ask')
    for (const [workspace, href] of Object.entries(ASK_AI_PATHS)) {
      const hrefs = ROLE_MENUS[workspace as keyof typeof ROLE_MENUS].flatMap((g) =>
        g.items.map((i) => i.href)
      )
      expect(hrefs).toContain(href)
    }
    expect(ROLE_MENUS.VIEWER[0]?.items.map((item) => item.href)).toEqual([
      '/viewer',
      '/viewer/dashboards',
    ])
    expect(ROLE_MENUS.VIEWER[1]?.items.map((item) => item.href)).toEqual(['/viewer/ask'])
    expect(ROLE_MENUS.STAFF[0]?.items.map((item) => item.href)).toEqual([
      '/staff',
      '/staff/ingestion',
      '/staff/quality-issues',
    ])
    expect(ROLE_MENUS.ADMIN[0]?.items.map((item) => item.href)).toContain('/admin')
    expect(ROLE_MENUS.MANAGER.flatMap((g) => g.items.map((item) => item.href))).toEqual([
      '/manager',
      '/manager/records',
      '/manager/files',
      '/manager/work',
      '/manager/activity',
      '/manager/catalog',
      '/manager/quality-issues',
      '/manager/review-queue',
      '/manager/analytics',
      '/manager/ai',
      '/manager/notifications',
      '/manager/profile',
    ])
  })
})
