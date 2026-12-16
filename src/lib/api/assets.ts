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
import type { ApiResponse, PageResponse } from '@/types'
import type {
  AssetCategory, AssetDetail, AssetDisposal, AssetInput, AssetRow, AssetRun, AssetRunDetail, AssetRunPreview, AssetSummary,
} from '@/types/assets'

export interface AssetListParams { status?: string; category?: string; q?: string; page?: number; size?: number }

/** The fixed asset register: assets, their depreciation runs, and sales or scrapping — all posted to the books. */
export const assetsApi = {
  list: (p: AssetListParams) => api.get<ApiResponse<PageResponse<AssetRow>>>('/fixed-assets', { params: p }).then(r => r.data.data!),
  summary: () => api.get<ApiResponse<AssetSummary>>('/fixed-assets/summary').then(r => r.data.data!),
  categories: () => api.get<ApiResponse<AssetCategory[]>>('/fixed-assets/categories').then(r => r.data.data ?? []),
  get: (id: string) => api.get<ApiResponse<AssetDetail>>(`/fixed-assets/${id}`).then(r => r.data.data!),
  create: (body: AssetInput) => api.post<ApiResponse<AssetDetail>>('/fixed-assets', body).then(r => r.data.data!),
  update: (id: string, body: AssetInput) => api.put<ApiResponse<AssetDetail>>(`/fixed-assets/${id}`, body).then(r => r.data.data!),
  remove: (id: string) => api.delete<ApiResponse<void>>(`/fixed-assets/${id}`).then(() => undefined),
  dispose: (id: string, body: AssetDisposal) => api.post<ApiResponse<AssetDetail>>(`/fixed-assets/${id}/dispose`, body).then(r => r.data.data!),
  undoDisposal: (id: string) => api.post<ApiResponse<AssetDetail>>(`/fixed-assets/${id}/undo-disposal`).then(r => r.data.data!),
  runs: () => api.get<ApiResponse<AssetRun[]>>('/fixed-assets/runs').then(r => r.data.data ?? []),
  run: (id: string) => api.get<ApiResponse<AssetRunDetail>>(`/fixed-assets/runs/${id}`).then(r => r.data.data!),
  preview: (upTo: string) => api.post<ApiResponse<AssetRunPreview>>('/fixed-assets/runs/preview', { upTo }).then(r => r.data.data!),
  /** posts depreciation up to the day: numbered from its series (the one picked), or with a number typed for it */
  post: (upTo: string, number: { documentNumber?: string; seriesId?: string } = {}) =>
    api.post<ApiResponse<AssetRun>>('/fixed-assets/runs', { upTo, ...number }).then(r => r.data.data!),
  undo: (id: string) => api.post<ApiResponse<AssetRun>>(`/fixed-assets/runs/${id}/undo`).then(r => r.data.data!),
}

/** Kinds of asset, with the useful life (Companies Act, Schedule II) and WDV rate (Income-tax) suggested for each — as the server has them. */
export const ASSET_CATEGORIES: AssetCategory[] = [
  { code: 'BUILDING', label: 'Buildings', lifeYears: 30, wdvRate: 10 },
  { code: 'PLANT', label: 'Plant and machinery', lifeYears: 15, wdvRate: 15 },
  { code: 'FURNITURE', label: 'Furniture and fittings', lifeYears: 10, wdvRate: 10 },
  { code: 'VEHICLE', label: 'Motor vehicles', lifeYears: 8, wdvRate: 15 },
  { code: 'COMPUTER', label: 'Computers and laptops', lifeYears: 3, wdvRate: 40 },
  { code: 'SERVER', label: 'Servers and networks', lifeYears: 6, wdvRate: 40 },
  { code: 'OFFICE', label: 'Office equipment', lifeYears: 5, wdvRate: 15 },
  { code: 'ELECTRICAL', label: 'Electrical installations', lifeYears: 10, wdvRate: 10 },
  { code: 'SOFTWARE', label: 'Software and other intangibles', lifeYears: 5, wdvRate: 25 },
  { code: 'OTHER', label: 'Other', lifeYears: 5, wdvRate: 15 },
]

export const PAID_BY: { value: 'BANK' | 'CASH' | 'BILL' | 'OPENING'; label: string; hint: string }[] = [
  { value: 'BANK', label: 'Paid from the bank', hint: 'Posted now: Fixed Assets against Bank.' },
  { value: 'CASH', label: 'Paid in cash', hint: 'Posted now: Fixed Assets against Cash in Hand.' },
  { value: 'BILL', label: 'On a supplier bill', hint: 'The bill books it — book the bill’s line to 1500 Fixed Assets (at cost). Nothing more is posted here.' },
  { value: 'OPENING', label: 'Owned before Finvosmart', hint: 'Brought in at cost with its depreciation so far, against your opening balances.' },
]
