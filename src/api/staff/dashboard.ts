import { http } from '@/api/http'

export type StaffDrilldown = {
  entity: string
  params: Record<string, string | number>
}

export type StaffDashboard = {
  domain: string
  dataset_id: number | null
  sources: { value: number; label: string }[]
  filters: { key: string; label: string; options: { value: string; label: string | null }[] }[]
  metrics: {
    key: string
    label: string
    unit: string
    definition: string
    value: number | null
    state: 'AVAILABLE' | 'NO_SOURCE' | 'NO_DATA' | 'NOT_APPLICABLE'
    updated_at: string | null
    drilldown: StaffDrilldown
  }[]
  charts: {
    key?: string
    id?: string
    label: string
    unit: string
    points: { label: string | null; value: number; drilldown: StaffDrilldown }[]
  }[]
  checks: {
    label: string
    action: string
    value: number
    unit: string
    drilldown: StaffDrilldown
  }[]
}

export async function API_GetStaffDashboard(domain: string, filters: Record<string, string>) {
  return (await http.get<StaffDashboard>('/staff/dashboard', { params: { ...filters, domain } }))
    .data
}

export function staffBusinessHref(domain: string, { entity, params }: StaffDrilldown) {
  const query = new URLSearchParams({ domain, entity })
  Object.entries(params).forEach(([key, value]) => query.set(key, String(value)))
  return `/staff/business?${query.toString()}`
}
