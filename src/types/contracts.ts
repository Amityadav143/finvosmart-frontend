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

import type { ProjectDoc } from './projects'

/** Contracts, as the server sends them (ContractDto). */

export type ContractStatus = 'DRAFT' | 'UNDER_REVIEW' | 'ACTIVE' | 'EXPIRED' | 'TERMINATED' | 'RENEWED'
export type ContractType = 'SERVICE_AGREEMENT' | 'MAINTENANCE_AMC' | 'PURCHASE_AGREEMENT' | 'EMPLOYMENT' | 'NDA' | 'LEASE' | 'FRANCHISE'
  | 'PARTNERSHIP' | 'LOAN' | 'OTHER'
export type PartyType = 'CUSTOMER' | 'VENDOR' | 'EMPLOYEE' | 'OTHER'
export type BillingFrequency = 'ONE_TIME' | 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'YEARLY'
export type ContractAction = 'EDIT' | 'REVIEW' | 'DRAFT' | 'ACTIVATE' | 'RENEW' | 'TERMINATE' | 'DELETE' | 'FILES' | 'INVOICE' | 'BILL'
export type DocumentLabel = 'SIGNED' | 'DRAFT' | 'AMENDMENT' | 'OTHER'

export interface ContractRow {
  id: string; contractNumber?: string | null; title: string; type: ContractType; typeLabel: string; status: ContractStatus; statusLabel: string
  partyType?: PartyType | null; partyId?: string | null; partyName: string; partyGstin?: string | null; startDate: string; endDate?: string | null
  /** days to the end (negative once past); null when it has none */
  daysLeft?: number | null
  /** running and inside its reminder window */
  reminderDue: boolean
  noticeBy?: string | null; renewalReminderDays: number; noticePeriodDays?: number | null; autoRenew: boolean
  contractValue?: number | null; currency: string; billingFrequency?: BillingFrequency | null; documents: number
  ownerId?: string | null; ownerName?: string | null
}

export interface ContractCounts { active: number; dueSoon: number; pending: number; expired: number; ended: number; activeValue: number }

export interface ContractRef {
  id: string; contractNumber?: string | null; title: string; status: ContractStatus; statusLabel: string; startDate?: string | null; endDate?: string | null
}

export interface ContractDocument { id: string; label: DocumentLabel; fileName: string; contentType: string; size: number; uploadedAt: string; uploadedBy?: string | null }

export interface ContractEvent { event: string; label: string; detail?: string | null; by?: string | null; at: string }

export interface Instalment { no: number; due: string; amount: number }

export interface ContractBilling {
  frequency?: BillingFrequency | null; frequencyLabel: string; side?: 'CUSTOMER' | 'VENDOR' | null; plan: Instalment[]
  dueToDate?: number | null; billed?: number | null; behind?: number | null; next?: Instalment | null; nextLeft?: number | null
  /** whether this person sees what was billed */
  shown: boolean
}

export interface ContractProjectRef { id: string; projectCode: string; name: string; status: string }

export interface ContractDetail {
  id: string; contractNumber?: string | null; title: string; type: ContractType; typeLabel: string; status: ContractStatus; statusLabel: string
  partyType?: PartyType | null; partyId?: string | null; partyName: string; partyGstin?: string | null; startDate: string; endDate?: string | null
  signedDate?: string | null; daysLeft?: number | null; reminderDue: boolean; noticeBy?: string | null; renewalReminderDays: number
  noticePeriodDays?: number | null; autoRenew: boolean; contractValue?: number | null; currency: string; billingFrequency?: BillingFrequency | null
  paymentTerms?: string | null; description?: string | null; keyTerms?: string | null; ownerId?: string | null; ownerName?: string | null
  terminatedOn?: string | null; terminationReason?: string | null; renewedFrom?: ContractRef | null; renewedBy?: ContractRef | null
  documents: ContractDocument[]; events: ContractEvent[]; billing: ContractBilling; invoices: ProjectDoc[]; bills: ProjectDoc[]
  projects: ContractProjectRef[]; actions: ContractAction[]; createdAt?: string | null; createdBy?: string | null
}

export interface ContractInput {
  title: string; type?: ContractType | null; partyType?: PartyType | null; partyId?: string | null; partyName?: string | null
  partyGstin?: string | null; startDate?: string | null; endDate?: string | null; renewalReminderDays?: number | null; autoRenew?: boolean | null
  noticePeriodDays?: number | null; contractValue?: number | null; currency?: string | null; billingFrequency?: BillingFrequency | null
  paymentTerms?: string | null; description?: string | null; keyTerms?: string | null; ownerId?: string | null
  /** a number typed for a new contract (else the next of its series), or the series picked */
  documentNumber?: string; seriesId?: string
}

export interface ContractActivate { signedDate?: string | null }
export interface ContractTerminate { endedOn?: string | null; reason: string }
export interface ContractRenew { startDate?: string | null; endDate: string; contractValue?: number | null; activate?: boolean | null }

export interface ContractParty { id: string; name: string; gstin?: string | null; city?: string | null }

export interface ContractOption {
  id: string; contractNumber?: string | null; title: string; partyType?: PartyType | null; partyId?: string | null; partyName: string; status: ContractStatus
}
