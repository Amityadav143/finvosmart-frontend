/*
 * FINVOSMART — India's Business Operating System
 *
 * Copyright (c) 2025-2026 Navgrow Engineering Service Pvt. Ltd.
 * CIN: U29302WB2025PTC281015
 *
 * All rights reserved. This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this file,
 * via any medium, is strictly prohibited without prior written permission.
 */

/**
 * Automations (22 December 2026): payment reminders and alerts on a schedule, India time, each run as the person who
 * set it up (AutomationController on the server).
 */
import { api } from './client'
import type { ApiResponse } from '@/types'

export type AutomationAction = 'PAYMENT_REMINDERS' | 'OVERDUE_ALERT' | 'LOW_STOCK_ALERT' | 'LEAD_FOLLOWUP_ALERT' | 'INSIGHTS_ALERT' | 'DAILY_BRIEFING'
export type AutomationFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY'
export type AutomationOutcome = 'DONE' | 'NOTHING' | 'SKIPPED' | 'FAILED' | 'RUNNING'

export interface Automation {
  id: string
  name: string
  action: AutomationAction
  actionLabel: string
  does: string
  params: Record<string, unknown>
  settings: string
  frequency: AutomationFrequency
  dayOfWeek: number | null
  dayOfMonth: number | null
  at: string
  schedule: string
  active: boolean
  nextRunAt: string | null
  nextRun: string | null
  lastRunAt: string | null
  lastOutcome: AutomationOutcome | null
  lastSummary: string | null
  failures: number
  createdVia: 'PAGE' | 'COPILOT'
  createdAt: string
  ownerId: string
  owner: string | null
  mine: boolean
}

export interface AutomationRun {
  id: string
  startedAt: string
  finishedAt: string | null
  outcome: AutomationOutcome
  summary: string
  details: Record<string, unknown> | null
  byHand: boolean
}

export interface AutomationOption { action: AutomationAction; label: string; does: string; denied: string | null }

export interface AutomationsPage {
  rules: Automation[]
  actions: AutomationOption[]
  active: number
  maxActive: number
  canManage: boolean
}

export interface AutomationBody {
  name?: string
  action: AutomationAction
  frequency: AutomationFrequency
  dayOfWeek?: number | null
  dayOfMonth?: number | null
  at: string
  params: Record<string, unknown>
}

export const automationsApi = {
  page: async (): Promise<AutomationsPage> => (await api.get<ApiResponse<AutomationsPage>>('/automations')).data.data!,
  runs: async (id: string): Promise<AutomationRun[]> => (await api.get<ApiResponse<AutomationRun[]>>(`/automations/${id}/runs`)).data.data ?? [],
  create: async (b: AutomationBody): Promise<Automation> => (await api.post<ApiResponse<Automation>>('/automations', b)).data.data!,
  update: async (id: string, b: AutomationBody): Promise<Automation> => (await api.put<ApiResponse<Automation>>(`/automations/${id}`, b)).data.data!,
  setActive: async (id: string, active: boolean): Promise<Automation> =>
    (await api.patch<ApiResponse<Automation>>(`/automations/${id}`, { active })).data.data!,
  runNow: async (id: string): Promise<AutomationRun> => (await api.post<ApiResponse<AutomationRun>>(`/automations/${id}/run`)).data.data!,
  remove: async (id: string) => (await api.delete(`/automations/${id}`)).data,
}
