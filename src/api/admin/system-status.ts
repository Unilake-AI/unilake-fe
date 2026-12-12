import { http } from '@/api/http'

export type ServiceState = 'up' | 'down' | 'unknown'

export interface ServiceStatus {
  key: string
  name: string
  state: ServiceState
  last_seen_at: string | null
  detail: string | null
  impact: string
}

export interface DailyCount {
  day: string
  ok: number
  failed: number
  other: number
}

export interface SystemStatus {
  checked_at: string
  conclusion: string
  healthy: boolean
  services: ServiceStatus[]
  services_conclusion: string
  ai: {
    conclusion: string
    healthy: boolean
    mode: 'mock' | 'cloud'
    models: { provider: string; model: string; tier: string }[]
    requests_per_day_limit: number
    daily_token_budget: number
    questions_today: number
    failed_today: number
    last_error_at: string | null
    last_error_code: string | null
    daily: DailyCount[]
  }
  sessions: {
    access_token_minutes: number
    refresh_token_days: number
    active_sessions: number
    daily_logins: DailyCount[]
  }
}

export interface IngestionStatus {
  conclusion: string
  healthy: boolean
  failed_24h: number
  waiting: number
  stages: {
    key: string
    name: string
    waiting: number
    oldest_waiting_at: string | null
    failed_24h: number
  }[]
  daily: DailyCount[]
}

export const systemStatusKey = ['admin', 'system-status'] as const

export async function getSystemStatus() {
  const { data } = await http.get<SystemStatus>('/system/status')
  return data
}

export const ingestionStatusKey = ['data', 'ingestion-status'] as const

export async function getIngestionStatus() {
  const { data } = await http.get<IngestionStatus>('/system/ingestion-status')
  return data
}
