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

/** Recurring invoices, as the server sends them (RecurringDto). */

export type RecurringFrequency = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'YEARLY'
export type RecurringStatus = 'ACTIVE' | 'PAUSED' | 'ENDED' | 'STOPPED'
/** what each invoice becomes: a draft to check, issued, or issued and emailed */
export type RecurringMode = 'DRAFT' | 'ISSUE' | 'SEND'
export type RecurringOutcome = 'MADE' | 'ISSUED' | 'SENT' | 'SKIPPED' | 'FAILED'
export type RecurringAction = 'EDIT' | 'PAUSE' | 'RESUME' | 'RAISE' | 'SKIP' | 'STOP' | 'COPY' | 'DELETE'

/** The invoice a schedule raises, as it is kept: a tax invoice without its dates (each invoice gets its own). */
export interface RecurringInvoice {
  invoiceType?: 'TAX_INVOICE'; customerId: string; placeOfSupply?: string | null; reverseCharge?: boolean
  lineItems: {
    itemId?: string | null; description: string; hsnSacCode?: string | null; quantity: string | number; unit?: string | null
    unitPrice: string | number; discountPct?: string | number | null; gstRate: string | number
    /** the description apart from the item's name ({month} and the like filled in on each invoice) */
    longDescription?: string | null
  }[]
  paymentTerms?: string | null; notes?: string | null; terms?: string | null; discountAmount?: string | number | null; roundOff?: boolean | null
  customerPoNumber?: string | null; workOrderNumber?: string | null; contractNumber?: string | null; referenceLetterNumber?: string | null
  rfqNumber?: string | null; additionalReference?: string | null
  updateStock?: boolean | null; godownId?: string | null; projectId?: string | null; contractId?: string | null
  /** the series its invoices are numbered from (none: the tax invoices' default) */
  seriesId?: string | null
}

export interface RecurringInput {
  title: string; frequency: RecurringFrequency; every: number; startDate: string; endDate?: string | null; maxInvoices?: number | null
  mode: RecurringMode; emailTo?: string | null; invoice: RecurringInvoice
  /** a number typed for a new schedule (else the next of its series), or the series picked */
  documentNumber?: string; seriesId?: string
}

export interface RecurringRow {
  id: string; scheduleNumber: string; title: string; customerId: string; customerName: string; frequency: RecurringFrequency; every: number
  everyLabel: string; startDate: string; endDate?: string | null; maxInvoices?: number | null; runsLabel: string; mode: RecurringMode; modeLabel: string
  status: RecurringStatus; statusLabel: string; nextDate?: string | null; invoiceTotal: number; perMonth: number; invoicesMade: number
  lastRunOn?: string | null; lastOutcome?: RecurringOutcome | null; lastError?: string | null
}

/** dueWeek: running, with an invoice due today or in the six days after */
export interface RecurringCounts { running: number; paused: number; finished: number; dueWeek: number; failing: number; perMonth: number }

export interface RecurringRun {
  id: string; index: number; date: string; outcome: RecurringOutcome; outcomeLabel: string; detail?: string | null
  invoiceId?: string | null; invoiceNumber?: string | null; invoiceStatus?: string | null; invoiceTotal?: number | null
  byName?: string | null; at?: string | null
}

export interface RecurringDetail {
  id: string; scheduleNumber: string; title: string; customerId: string; customerName: string; customerEmail?: string | null
  frequency: RecurringFrequency; every: number; everyLabel: string; startDate: string; endDate?: string | null; maxInvoices?: number | null
  runsLabel: string; mode: RecurringMode; modeLabel: string; emailTo?: string | null; status: RecurringStatus; statusLabel: string
  nextDate?: string | null; nextIndex: number; invoicesMade: number; taxable: number; tax: number; invoiceTotal: number; perMonth: number
  invoice: RecurringInvoice; upcoming: string[]; runs: RecurringRun[]
  lastError?: string | null; lastErrorAt?: string | null; pausedOn?: string | null; stoppedOn?: string | null; stopReason?: string | null
  /** an invoice day has passed: how often, the first day and the customer stay */
  timingFixed: boolean
  actions: RecurringAction[]; createdAt?: string | null; createdBy?: string | null
}

export interface RecurringRaised {
  date: string; outcome: RecurringOutcome; outcomeLabel: string; detail?: string | null; invoiceId?: string | null; invoiceNumber?: string | null
  schedule: RecurringDetail
}
