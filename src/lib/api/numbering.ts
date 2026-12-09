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
import type { Series } from '@/lib/numbering'

/** A kind of document's numbering, as Settings → Document numbering shows it. */
export interface SeriesView extends Series {
  label: string
  /** the company saved a series of its own (else the standard one) */
  custom: boolean
  /** the financial year the next number is for (today's) */
  financialYear: string
  /** today's calendar year: the year a purchase order series that writes the calendar year numbers in */
  calendarYear: string
  /** the running number the next document gets (numbers already used are skipped) */
  nextNumber: number
  /** the number the next document gets */
  nextPreview: string | null
  /** the standard series' first number, for comparison */
  standardExample: string
}

export interface SeriesInput {
  prefix: string; yearStyle: string; yearPosition: string; separator: string; digits: number; restartYearly: boolean
  /** the running number the next document gets; left out, unchanged */
  nextNumber?: number | null
}

export const numberingApi = {
  list: () => api.get('/document-series').then(r => (r.data.data ?? []) as SeriesView[]),
  save: (type: string, body: SeriesInput) => api.put(`/document-series/${type}`, body).then(r => r.data.data as SeriesView),
  /** The number a new document of this kind and date would get (nothing is used up). */
  next: (type: string, date?: string) =>
    api.get('/document-series/next', { params: date ? { type, date } : { type } }).then(r => r.data.data as { type: string; number: string | null }),
}
