/*
 * FINVOSMART — Finvosmart by Navgrow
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

const data = <T,>(r: { data: ApiResponse<T> }) => r.data.data as T

/** CALL: a free setup call; IMPORT: the team imports the company's data, free (leads.calc.ServiceRequestRules). */
export type ServiceKind = 'CALL' | 'IMPORT'

/** What the forms offer: the days a call can be on (next working days), the times, the languages, what can be imported. */
export interface ServiceOptions {
  days: string[]
  times: Record<string, string>
  languages: Record<string, string>
  imports: Record<string, string>
  /** the signed-in person's own mobile number (+91…), to start the call form with */
  phone?: string | null
}

export interface ServiceRequestInput {
  kind: ServiceKind
  /** a call: the day (YYYY-MM-DD, one of options.days) and the time (MORNING, AFTERNOON, EVENING) */
  day?: string | null; time?: string | null
  /** EN or HI */
  language?: string | null
  phone?: string | null
  /** an import: what to bring in (options.imports' codes) and from what (the software or files used now) */
  imports?: string[]; from?: string | null
  note?: string | null
}

export interface ServiceSent { message: string; already: boolean }

/** A request as the company sees it; followedUp once the team marked it done. */
export interface MyServiceRequest {
  id: string; kind: ServiceKind; summary: string
  day?: string | null; time?: string | null; language?: string | null
  askedAt?: string | null; followedUp: boolean
}

export const supportApi = {
  options: async () => data<ServiceOptions>(await api.get('/support/options')),
  mine: async () => data<MyServiceRequest[]>(await api.get('/support/requests')) ?? [],
  request: async (r: ServiceRequestInput) => data<ServiceSent>(await api.post('/support/requests', r)),
}
