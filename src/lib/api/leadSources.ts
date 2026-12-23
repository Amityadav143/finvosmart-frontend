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

export type SourceKind = 'FORM' | 'INDIAMART' | 'JUSTDIAL' | 'GOOGLE' | 'META' | 'WHATSAPP' | 'EMAIL' | 'API'

export interface FormSettings {
  title: string; intro?: string | null; fields: string[]; required: string[]; button: string; thanks: string
  interests: string[]; consent?: string | null; accent: string
}
export interface LeadSource {
  id: string; kind: SourceKind; name: string; token: string; active: boolean; ownerId?: string | null; ownerName?: string | null
  rotate: boolean; stageId?: string | null; stageName?: string | null; createdAt: string; leadsCount: number; lastLeadAt?: string | null
  lastError?: string | null; lastErrorAt?: string | null; pulledTo?: string | null
  settings: Record<string, any>; addresses: Record<string, string>; keyHint?: string | null
  /** A key shown here: Google Ads' (always, it's typed into Google), an API key (only right after it was made). */
  key?: string | null
}
export interface SourcesPage {
  sources: LeadSource[]; kinds: { kind: SourceKind; available: boolean; why?: string | null }[]
  rotation: { userId: string; name: string; lastGivenAt?: string | null }[]; site: string; max: number
  people: { id: string; name: string }[]; stages: { id: string; name: string; kind: string }[]
}
export interface SourceInput {
  kind?: SourceKind; name?: string; form?: FormSettings; ownerId?: string; rotate?: boolean; stageId?: string; active?: boolean
  key?: string; phoneNumberId?: string; appSecret?: string
}
export interface Capture { id: string; outcome: 'CREATED' | 'REPEAT' | 'TEST' | 'REFUSED' | 'SPAM' | 'PENDING'; leadId?: string | null
  leadName?: string | null; who?: string | null; detail?: string | null; at: string }

export const SOURCE_KINDS: { kind: SourceKind; label: string; blurb: string }[] = [
  { kind: 'FORM', label: 'Website form, link & QR', blurb: 'A form for your website, a link to share, and a QR code to print — every enquiry becomes a lead.' },
  { kind: 'INDIAMART', label: 'IndiaMART', blurb: 'Enquiries, buy-leads and calls from your IndiaMART Lead Manager, every ten minutes (and at once with the push).' },
  { kind: 'JUSTDIAL', label: 'JustDial', blurb: 'Leads JustDial sends for your listing, as they come.' },
  { kind: 'GOOGLE', label: 'Google Ads lead forms', blurb: 'Leads from the lead forms on your Google ads, the moment they are sent.' },
  { kind: 'META', label: 'Facebook & Instagram', blurb: 'Leads from your Facebook and Instagram lead ads — connect your pages once.' },
  { kind: 'WHATSAPP', label: 'WhatsApp', blurb: 'Someone new writing to your WhatsApp Business number becomes a lead; someone with an open lead adds to it.' },
  { kind: 'EMAIL', label: 'Forwarded emails', blurb: 'Forward enquiry emails to your own address here — each becomes a lead, with the sender found in it.' },
  { kind: 'API', label: 'API & other tools', blurb: 'Send leads from Pabbly, Zapier, Make, your website code or any tool, with a key.' },
]

export const leadSourcesApi = {
  page: async (): Promise<SourcesPage> => (await api.get<ApiResponse<SourcesPage>>('/crm/lead-sources')).data.data!,
  create: async (b: SourceInput) => (await api.post<ApiResponse<LeadSource>>('/crm/lead-sources', b)).data.data!,
  update: async (id: string, b: SourceInput) => (await api.put<ApiResponse<LeadSource>>(`/crm/lead-sources/${id}`, b)).data.data!,
  newKey: async (id: string) => (await api.post<ApiResponse<LeadSource>>(`/crm/lead-sources/${id}/key`)).data.data!,
  remove: async (id: string) => { await api.delete(`/crm/lead-sources/${id}`) },
  log: async (id: string): Promise<Capture[]> => (await api.get<ApiResponse<Capture[]>>(`/crm/lead-sources/${id}/log`)).data.data ?? [],
  rotation: async (userIds: string[]) => (await api.put<ApiResponse<SourcesPage['rotation']>>('/crm/lead-sources/rotation', { userIds })).data.data ?? [],
  facebookUrl: async () => (await api.get<ApiResponse<{ url: string }>>('/crm/lead-sources/facebook/connect')).data.data!.url,
  facebookBack: async (code: string, state: string) =>
    (await api.post<ApiResponse<{ connected: string[]; skipped: string[] }>>('/crm/lead-sources/facebook/connect', { code, state })).data.data!,
}

/** The public form (no sign-in). */
export interface PublicForm {
  token: string; company: string; title: string; intro?: string | null; button: string; consent?: string | null; accent: string; thanks: string
  stamp: string; fields: { key: string; label: string; required: boolean; choices: string[] }[]
}
export const publicFormApi = {
  get: async (token: string) => (await api.get<ApiResponse<PublicForm>>(`/public/lead-forms/${token}`)).data.data!,
  send: async (token: string, body: Record<string, string>) =>
    (await api.post<ApiResponse<{ thanks: string }>>(`/public/lead-forms/${token}`, body)).data.data!,
}
