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

/** The fixed asset register, as the server sends it (AssetDto). */

export type AssetStatus = 'ACTIVE' | 'DISPOSED'
export type AssetMethod = 'SLM' | 'WDV'
/** How it was bought: from the bank or in cash (posted by the register), on a supplier bill (the bill booked it), or from before Finvosmart. */
export type AssetPaidBy = 'BANK' | 'CASH' | 'BILL' | 'OPENING'
export type AssetAction = 'EDIT' | 'DISPOSE' | 'UNDO_DISPOSAL' | 'DELETE'

export interface AssetInput {
  name: string; category: string; location?: string | null; custodian?: string | null; serialNumber?: string | null
  purchaseDate: string; inServiceDate?: string | null; cost: string | number; salvageValue?: string | number | null
  method: AssetMethod; lifeYears?: number | null; ratePct?: string | number | null; paidBy: AssetPaidBy
  openingDepreciation?: string | number | null; openingAsOf?: string | null
  vendorName?: string | null; invoiceNumber?: string | null; notes?: string | null
}

export interface AssetRow {
  id: string; code?: string | null; name: string; category?: string | null; categoryLabel?: string | null; location?: string | null; custodian?: string | null
  purchaseDate: string; cost: number; accumulated: number; bookValue: number; method: AssetMethod; methodLabel: string; basis: string
  status: AssetStatus; statusLabel: string; depreciatedTo?: string | null; disposedOn?: string | null
}

export interface AssetRun {
  id: string; number: string; upTo: string; total: number; assets: number; status: 'POSTED' | 'UNDONE'; at?: string | null; byName?: string | null; canUndo: boolean
}

export interface AssetCategoryTotal { category?: string | null; label: string; count: number; bookValue: number }

export interface AssetSummary {
  inUse: number; disposed: number; cost: number; accumulated: number; bookValue: number; depreciatedTo?: string | null
  latestRun?: AssetRun | null; suggestedUpTo?: string | null; byCategory: AssetCategoryTotal[]
}

export interface AssetHistory {
  kind: 'RUN' | 'DISPOSAL'; from: string; to: string; opening: number; amount: number; closing: number; runNumber?: string | null
}
export interface AssetYear { fy: string; from: string; to: string; opening: number; depreciation: number; closing: number }

export interface AssetDetail {
  id: string; code?: string | null; name: string; category?: string | null; categoryLabel?: string | null; location?: string | null; custodian?: string | null
  serialNumber?: string | null; purchaseDate: string; inServiceDate: string; cost: number; salvageValue: number; method: AssetMethod; methodLabel: string
  basis: string; lifeYears?: number | null; ratePct?: number | null; paidBy: AssetPaidBy; openingDepreciation: number; openingAsOf?: string | null
  accumulated: number; bookValue: number; depreciatedTo?: string | null; status: AssetStatus; statusLabel: string; disposedOn?: string | null
  disposalKind?: 'SOLD' | 'SCRAPPED' | null; proceeds?: number | null; proceedsTo?: 'BANK' | 'CASH' | null; gainLoss?: number | null
  disposalNote?: string | null; vendorName?: string | null; invoiceNumber?: string | null; notes?: string | null
  history: AssetHistory[]; projection: AssetYear[]; actions: AssetAction[]; financialsFixed: boolean; createdAt?: string | null; createdBy?: string | null
}

export interface AssetRunLine {
  assetId: string; code?: string | null; name: string; from: string; to: string; opening: number; amount: number; closing: number
}
export interface AssetRunPreview { upTo?: string | null; total: number; lines: AssetRunLine[]; problem?: string | null }
export interface AssetRunDetail { run: AssetRun; lines: AssetRunLine[] }

export interface AssetCategory { code: string; label: string; lifeYears: number; wdvRate: number }

export interface AssetDisposal {
  on: string; kind: 'SOLD' | 'SCRAPPED'; proceeds?: string | number | null; proceedsTo?: 'BANK' | 'CASH' | null; note?: string | null
}
