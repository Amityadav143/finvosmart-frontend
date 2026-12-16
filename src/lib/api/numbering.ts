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

/** A numbering series as Settings → Document numbering and the forms show it (DocumentNumberService.View). */
export interface SeriesView extends Series {
  /** the saved series' id; null: a kind's standard series (it has none of its own yet) */
  id: string | null
  label: string
  /** how people pick it when making a document ("Mumbai branch"); none: shown by its numbers */
  name: string | null
  /** new documents of the kind are numbered from it unless another is picked */
  isDefault: boolean
  /** saved by the business (else the standard series) */
  saved: boolean
  /** saved with a style of its own (not the standard one) */
  custom: boolean
  /** the financial year the next number is for (today's, or the form's date) */
  financialYear: string
  /** …and the calendar year, for a series that writes the calendar year */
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
  /** how it is picked when a document is made; "" clears it (left out: unchanged, for the default series) */
  name?: string | null
}

/** A series added (no id) or changed (id), with its name and whether it becomes its kind's default. */
export interface SeriesSave extends SeriesInput {
  id?: string | null
  type: string
  makeDefault?: boolean
}

/** A document's number changed: what it was, what it is, and how many entries in the books and stock register follow. */
export interface Renumbered { type: string; id: string; from: string; to: string; references: number }

/** How a series is called where one is picked: its name, else how its numbers look. */
export const seriesName = (v: Pick<SeriesView, 'name' | 'nextPreview' | 'saved'>) =>
  v.name ?? (v.saved ? (v.nextPreview ? `Numbers like ${v.nextPreview}` : 'Series') : 'Standard numbering')

export const numberingApi = {
  /** Every kind's series (the defaults first), each with the number its next document gets today. */
  list: () => api.get('/document-series').then(r => (r.data.data ?? []) as SeriesView[]),
  /** One kind's series to pick from as a document is made, each with its next number for that date. */
  of: (type: string, date?: string) =>
    api.get('/document-series/of', { params: date ? { type, date } : { type } }).then(r => (r.data.data ?? []) as SeriesView[]),
  /** Change how a kind's default series numbers (and its next number). */
  save: (type: string, body: SeriesInput) => api.put(`/document-series/${type}`, body).then(r => r.data.data as SeriesView),
  /** Add a series (no id) or change one (id) — its name, its numbers, whether it is the default. */
  saveSeries: (body: SeriesSave) => api.post('/document-series', body).then(r => r.data.data as SeriesView),
  makeDefault: (id: string) => api.post(`/document-series/${id}/default`).then(r => r.data.data as SeriesView),
  remove: (id: string) => api.delete(`/document-series/${id}`).then(() => undefined),
  /** The number a new document of this kind and date would get, from a series (the default if none) — nothing is used up. */
  next: (type: string, date?: string, seriesId?: string | null) =>
    api.get('/document-series/next', { params: { type, ...(date ? { date } : {}), ...(seriesId ? { seriesId } : {}) } })
      .then(r => r.data.data as { type: string; number: string | null }),
  /** Another number for one of the business's own documents (a bill, a goods receipt, a claim…), with the reason. */
  renumber: (type: string, id: string, number: string, reason: string) =>
    api.post(`/document-numbers/${type}/${id}`, { number, reason }).then(r => r.data.data as Renumbered),
}
