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

/** Expense claims, as the server sends them (ExpenseClaimDto). */

export type ExpenseClaimStatus = 'DRAFT' | 'SUBMITTED' | 'SENT_BACK' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED'
export type ExpenseClaimScope = 'MINE' | 'TEAM' | 'APPROVE' | 'PAY' | 'ALL'
export type ExpenseClaimCategory = 'TRAVEL' | 'LODGING' | 'MEALS' | 'FUEL' | 'PHONE' | 'CLIENT' | 'OFFICE' | 'OTHER'
export type ExpenseClaimAction = 'EDIT' | 'SUBMIT' | 'WITHDRAW' | 'APPROVE' | 'SEND_BACK' | 'REJECT' | 'PAY' | 'CANCEL' | 'DELETE' | 'RECEIPTS'

export interface ExpenseClaimLineInput {
  spentOn: string; category: ExpenseClaimCategory; description: string; amount: string | number
  gstAmount?: string | number | null; supplierGstin?: string | null; claimCredit?: boolean
}
export interface ExpenseClaimInput {
  title: string; employeeId?: string | null; lines: ExpenseClaimLineInput[]
  /** a number typed for a new claim (else the next of its series), or the series picked */
  documentNumber?: string; seriesId?: string
}

export interface ExpenseClaimRow {
  id: string; claimNumber: string; title: string; status: ExpenseClaimStatus; statusLabel: string; employeeId: string; person: string
  claimed: number; approved?: number | null; lines: number; receipts: number; firstDay?: string | null; lastDay?: string | null
  submittedAt?: string | null; paidOn?: string | null; createdAt?: string | null
}

export interface ExpenseClaimCounts {
  mineToFinish: number; mineWaiting: number; owedToMe: number; toApprove: number; toPay: number; toPayAmount: number
  approver: boolean; payer: boolean; seesAll: boolean; employee: boolean
}

export interface ExpenseClaimLine {
  id: string; no: number; spentOn: string; category: ExpenseClaimCategory; categoryLabel: string; description: string; amount: number
  gstAmount?: number | null; supplierGstin?: string | null; claimCredit: boolean; approvedAmount?: number | null; creditTaken: boolean; flags: string[]
}
export interface ExpenseClaimReceipt { id: string; fileName: string; contentType: string; sizeBytes: number; at?: string | null }
export interface ExpenseClaimEvent { action: string; detail?: string | null; byName?: string | null; at?: string | null }

export interface ExpenseClaimDetail {
  id: string; claimNumber: string; title: string; status: ExpenseClaimStatus; statusLabel: string; employeeId: string; person: string; mine: boolean
  claimed: number; approved?: number | null; lines: ExpenseClaimLine[]; receipts: ExpenseClaimReceipt[]; events: ExpenseClaimEvent[]; byCategory: Record<string, number>
  submittedAt?: string | null; decidedAt?: string | null; decidedBy?: string | null; decisionNote?: string | null
  paidOn?: string | null; paymentMode?: 'BANK' | 'CASH' | null; paymentReference?: string | null; paidBy?: string | null; paidWords?: string | null
  actions: ExpenseClaimAction[]; createdAt?: string | null; createdBy?: string | null
}

export interface ExpenseClaimPerson { id: string; name: string; sub?: string | null }
