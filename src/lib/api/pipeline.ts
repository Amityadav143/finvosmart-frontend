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

import { api } from './client'
import type { ApiResponse } from '@/types'

/** One of a company's own pipeline stages; its kind is one of the seven standard ones, kept as each lead's status. */
export type StageKind = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'PROPOSAL' | 'NEGOTIATION' | 'WON' | 'LOST'
export interface Stage { id: string; name: string; kind: StageKind; color: string; position: number }

export interface LeadCard {
  id: string; name: string; companyName?: string | null; phone?: string | null; email?: string | null
  estimatedValue?: number | null; nextFollowUp?: string | null; status: StageKind; stageId: string
  source?: string | null; sourceDetail?: string | null; assignedTo?: string | null; owner?: string | null
  convertedToCustomerId?: string | null; createdAt?: string | null; lastActivityAt?: string | null; lostReason?: string | null
  requirement?: string | null; city?: string | null; expectedCloseDate?: string | null; openTasks: number
}
export interface Column { stage: Stage; count: number; value: number; cards: LeadCard[] }
export interface Person { id: string; name: string }
export interface Board {
  columns: Column[]; people: Person[]; lostReasons: { reason: string; count: number }[]; closedDays: number; reasons: string[]
}
export interface Activity {
  id: string; kind: 'CREATED' | 'CAPTURED' | 'IMPORTED' | 'STAGE' | 'NOTE' | 'CALL' | 'MEETING' | 'MESSAGE' | 'REPEAT' | 'ASSIGNED' | 'CONVERTED'
  body?: string | null; fromStage?: string | null; toStage?: string | null; at: string; by?: string | null
  sourceName?: string | null; sourceKind?: string | null
}
export interface BoardFilter { owner?: string; source?: string; q?: string; closedDays?: number }

export const STAGE_KINDS: { kind: StageKind; label: string }[] = [
  { kind: 'NEW', label: 'New' }, { kind: 'CONTACTED', label: 'Contacted' }, { kind: 'QUALIFIED', label: 'Qualified' },
  { kind: 'PROPOSAL', label: 'Proposal' }, { kind: 'NEGOTIATION', label: 'Negotiation' }, { kind: 'WON', label: 'Won' }, { kind: 'LOST', label: 'Lost' },
]
export const STAGE_COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#14b8a6', '#f97316', '#22c55e', '#ef4444', '#0ea5e9', '#ec4899', '#64748b']

/** The words for where a lead came from (its source code). */
export const SOURCE_LABELS: Record<string, string> = {
  WEBSITE: 'Website', INDIAMART: 'IndiaMART', JUSTDIAL: 'JustDial', GOOGLE_ADS: 'Google Ads', FACEBOOK: 'Facebook', INSTAGRAM: 'Instagram',
  WHATSAPP: 'WhatsApp', EMAIL: 'Email', API: 'API', IMPORT: 'Import', REFERRAL: 'Referral', COLD_CALL: 'Cold call', EVENT: 'Event',
  WALK_IN: 'Walk-in', MANUAL: 'Added by hand', OTHER: 'Other',
}
export const sourceLabel = (s?: string | null) =>
  !s ? '' : SOURCE_LABELS[s] ?? s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())

export const pipelineApi = {
  board: async (f: BoardFilter = {}): Promise<Board> =>
    (await api.get<ApiResponse<Board>>('/crm/board', { params: f })).data.data!,
  stages: async (): Promise<Stage[]> => (await api.get<ApiResponse<Stage[]>>('/crm/stages')).data.data ?? [],
  /** The stages left to right; moves: a removed stage's id → the stage its leads go to. */
  saveStages: async (stages: { id?: string | null; name: string; kind: StageKind; color: string }[], moves: Record<string, string>) =>
    (await api.put<ApiResponse<Stage[]>>('/crm/stages', { stages, moves })).data.data ?? [],
  move: async (id: string, stageId: string, afterId: string | null, lostReason?: string) =>
    (await api.patch<ApiResponse<LeadCard>>(`/crm/leads/${id}/move`, { stageId, afterId, lostReason })).data.data!,
  card: async (id: string) => (await api.get<ApiResponse<LeadCard>>(`/crm/leads/${id}/card`)).data.data!,
  activities: async (id: string): Promise<Activity[]> => (await api.get<ApiResponse<Activity[]>>(`/crm/leads/${id}/activities`)).data.data ?? [],
  log: async (id: string, kind: string, body: string) =>
    (await api.post<ApiResponse<Activity>>(`/crm/leads/${id}/activities`, { kind, body })).data.data!,
}
