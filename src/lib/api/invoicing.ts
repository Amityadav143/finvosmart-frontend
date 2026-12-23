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
import type { AddressParts, ShipToParts } from '@/lib/address'
import type { ApiResponse, PageResponse, Invoice, InvoiceStats, InvoicePaymentRecord, InvoiceType, Prescription, ScheduleCheck, DrugRegister, CreditUse, Credits, DocumentRevision } from '@/types'

export interface InvoiceLineInput {
  itemId?: string; description: string; hsnSacCode?: string; quantity: string | number; unit?: string
  /** the description apart from the item's name (up to 2,000 characters, lines kept), printed in italics under it */
  longDescription?: string | null
  unitPrice: string | number; discountPct?: string | number; gstRate: string | number
  /** Tax invoices and credit notes, for an item kept by batch: the batch billed (or taken back); none on a sale: the first to expire */
  batchId?: string | null
}

export interface InvoiceInput {
  invoiceType: InvoiceType; invoiceDate: string; dueDate?: string | null; customerId: string
  /** a number of the user's own (GST rules: up to 16 characters); left out, the next of the series (Settings → Document numbering) */
  invoiceNumber?: string
  /** the numbering series it is numbered from when no number is typed (left out: the kind's default) */
  seriesId?: string | null
  customerName?: string; customerGstin?: string; billingAddress?: string; shippingAddress?: string
  /** the billing address in parts; whether the goods go there; where they go when not */
  billing?: AddressParts; shipSameAsBilling?: boolean; shipping?: ShipToParts | null
  placeOfSupply?: string; reverseCharge?: boolean; lineItems: InvoiceLineInput[]
  paymentTerms?: string; notes?: string; terms?: string; discountAmount?: string | number | null; roundOff?: boolean
  customerPoNumber?: string; workOrderNumber?: string; contractNumber?: string; referenceLetterNumber?: string
  ewayBillNumber?: string; lrNumber?: string; dcReferenceNumber?: string; rfqNumber?: string; additionalReference?: string
  /** Tax invoices and credit notes: move the stock of the items on it when issued (default yes) */
  updateStock?: boolean
  /** the godown the goods leave from (or come back into) — left out, the main godown */
  godownId?: string | null
  /** Tax invoices with Schedule H, H1 or X medicines: the patient and prescriber (needed to issue for H1 and X) */
  prescription?: Prescription | null
  /** A credit note for a customer's warranty claim approved for credit (a new document only; it moves no stock) */
  warrantyClaimId?: string | null
  /** The project (and the milestone of it billed) and the contract the document is for — none when left empty */
  projectId?: string | null; projectMilestoneId?: string | null; contractId?: string | null
}

export interface SendInput { email: boolean; to?: string; cc?: string; message?: string; whatsapp: boolean; phone?: string }
export interface SendResult { invoice: Invoice; emailed: boolean; emailedTo?: string; whatsappStatus?: string; payUrl?: string }
export interface PaymentInput { amount: string | number; tdsAmount?: string | number; paymentDate: string; mode: string; reference?: string; notes?: string }

export const invoicingApi = {
  /** A page of documents: of one kind (invoiceType), or of any of several (invoiceTypes, e.g. ['CREDIT_NOTE', 'DEBIT_NOTE']). */
  list: async ({ invoiceTypes, ...p }: { page?: number; size?: number; status?: string; query?: string; customerId?: string; invoiceType?: string;
                 invoiceTypes?: string[]; branchId?: string; notInvoiced?: boolean } = {}) =>
    (await api.get<ApiResponse<PageResponse<Invoice>>>('/invoices', { params: { ...p, ...(invoiceTypes?.length ? { invoiceTypes: invoiceTypes.join(',') } : {}) } })).data.data!,
  get: async (id: string) => (await api.get<ApiResponse<Invoice>>(`/invoices/${id}`)).data.data!,
  create: async (d: InvoiceInput) => (await api.post<ApiResponse<Invoice>>('/invoices', d)).data.data!,
  /** Saves a draft — or an issued document, for the people the company allows (Settings → Editing issued documents). */
  update: async (id: string, d: InvoiceInput & { editReason?: string }) => (await api.put<ApiResponse<Invoice>>(`/invoices/${id}`, d)).data.data!,
  /** The changes made to a document after it was issued, the latest first. */
  revisions: async (id: string) => (await api.get<ApiResponse<DocumentRevision[]>>(`/invoices/${id}/revisions`)).data.data ?? [],
  issue: async (id: string) => (await api.post<ApiResponse<Invoice>>(`/invoices/${id}/issue`)).data.data!,
  /** The tax invoice for a quotation, proforma or delivery challan, drafted once and linked both ways. */
  convert: async (id: string) => (await api.post<ApiResponse<Invoice>>(`/invoices/${id}/convert`)).data.data!,
  send: async (id: string, d: SendInput) => (await api.post<ApiResponse<SendResult>>(`/invoices/${id}/send`, d)).data.data!,
  remind: async (id: string) => (await api.post<ApiResponse<Record<string, string>>>(`/invoices/${id}/remind`)).data.data!,
  cancel: async (id: string, reason: string) => (await api.post<ApiResponse<Invoice>>(`/invoices/${id}/cancel`, { reason })).data.data!,
  /** Another number for a document, and why (kept in the audit log): issued ones need the right to cancel invoices or edit the books. */
  changeNumber: async (id: string, number: string, reason: string) =>
    (await api.post<ApiResponse<Invoice>>(`/invoices/${id}/number`, { number, reason })).data.data!,
  /** Older flow: SENT issues, PAID records a payment for the balance, CANCELLED cancels. */
  updateStatus: async (id: string, status: string) =>
    (await api.patch<ApiResponse<Invoice>>(`/invoices/${id}/status`, null, { params: { status } })).data.data!,
  /** The figures over a list: these kinds' counts by status (none: the invoices), what customers owe, the last six months. */
  stats: async (types?: string[]): Promise<InvoiceStats> =>
    (await api.get<ApiResponse<InvoiceStats>>('/invoices/dashboard/stats', { params: types?.length ? { types: types.join(',') } : {} })).data.data!,
  pdf: async (id: string, download = false) =>
    (await api.get(`/invoices/${id}/pdf`, { params: download ? { download: true } : {}, responseType: 'blob' })).data as Blob,
  /** Kept for older callers. */
  download: async (id: string) => api.get(`/invoices/${id}/pdf`, { params: { download: true }, responseType: 'blob' }),
  payments: async (id: string) => (await api.get<ApiResponse<InvoicePaymentRecord[]>>(`/invoices/${id}/payments`)).data.data ?? [],
  recordPayment: async (id: string, d: PaymentInput) =>
    (await api.post<ApiResponse<InvoicePaymentRecord>>(`/invoices/${id}/payments`, d)).data.data!,
  voidPayment: async (paymentId: string, reason: string) =>
    (await api.post<ApiResponse<InvoicePaymentRecord>>(`/invoices/payments/${paymentId}/void`, { reason })).data.data!,
  /** For an invoice: credit notes used on it and the customer's with credit left; for a credit note: where it was used. */
  credits: async (id: string) => (await api.get<ApiResponse<Credits>>(`/invoices/${id}/credits`)).data.data!,
  /** Uses a credit note of the same customer on the invoice (default: all its credit left, at most the balance; today). */
  useCredit: async (invoiceId: string, d: { creditNoteId: string; amount?: number; date?: string }) =>
    (await api.post<ApiResponse<CreditUse>>(`/invoices/${invoiceId}/credits`, d)).data.data!,
  voidCreditUse: async (useId: string, reason: string) =>
    (await api.post<ApiResponse<CreditUse>>(`/invoices/credits/${useId}/void`, { reason })).data.data!,
  /** Money paid back to the customer on a credit note (posted to the books). */
  refund: async (creditNoteId: string, d: PaymentInput) =>
    (await api.post<ApiResponse<InvoicePaymentRecord>>(`/invoices/${creditNoteId}/refunds`, d)).data.data!,
  paymentLink: async (id: string) => (await api.post<ApiResponse<{ url: string }>>(`/invoices/${id}/payment-link`)).data.data!.url,
  sendWhatsApp: async (invoiceId: string, phone: string) =>
    (await api.post('/whatsapp/invoices/send', { invoiceId, recipientPhone: phone, includePaymentLink: true })).data,
  /** Which of these items are Schedule H, H1 or X medicines, and whether the customer holds a drug licence. */
  scheduleCheck: async (customerId: string | undefined, itemIds: string[]): Promise<ScheduleCheck> =>
    (await api.get<ApiResponse<ScheduleCheck>>('/invoices/schedule-check', {
      params: { ...(customerId ? { customerId } : {}), itemIds: itemIds.join(',') },
    })).data.data!,
}

/** The Schedule H1 register, from the bills issued. schedule: 'H1', 'X' or both (left out). */
export const drugRegisterApi = {
  get: async (p: { from?: string; to?: string; schedule?: string }): Promise<DrugRegister> =>
    (await api.get<ApiResponse<DrugRegister>>('/drug-register', { params: p })).data.data!,
  file: async (kind: 'csv' | 'pdf', p: { from?: string; to?: string; schedule?: string }) =>
    (await api.get(`/drug-register/${kind}`, { params: p, responseType: 'blob' })).data as Blob,
}

export interface CompanyPaymentSettings {
  upiId?: string; upiPayeeName?: string; bankName?: string; bankAccountName?: string; bankAccountNumber?: string
  bankIfsc?: string; bankBranch?: string; udyamNumber?: string; msmeCategory?: string; msmeActivity?: string
  defaultPaymentTerms?: string; invoiceTerms?: string; invoiceNotes?: string; remindersEnabled?: boolean
  /** the MSME notice's standard wording (micro and small enterprises with a Udyam number) */
  msmeNotePreview?: string
  /** the payment notice under the totals: the standard one, the company's own words, or none — and what prints with that */
  paymentNoticeMode?: 'STANDARD' | 'CUSTOM' | 'OFF'; paymentNoticeText?: string | null; paymentNoticePreview?: string | null
  paymentNoticeMax?: number
  razorpay?: { connected: boolean; keyId?: string; webhookSecretSet: boolean; webhookUrl: string; webhookEvents: string; encryptionReady: boolean }
}

/** The logo and the footer line on the company's documents (Settings → Company → Payments & invoices), on every plan. */
export interface CompanyDocumentSettings {
  showLogo: boolean; hasLogo: boolean; logoId: string | null
  footer: string | null; draftFooter: string | null
  /** What prints when no footer of its own is set. */
  standardFooter: string; maxFooter: number
}

export const companyDocumentsApi = {
  get: async () => (await api.get<ApiResponse<CompanyDocumentSettings>>('/admin/company/documents')).data.data!,
  save: async (d: { showLogo: boolean; footer: string | null; draftFooter: string | null }) =>
    (await api.put<ApiResponse<CompanyDocumentSettings>>('/admin/company/documents', d)).data.data!,
  uploadLogo: async (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return (await api.post<ApiResponse<CompanyDocumentSettings>>('/admin/company/documents/logo', form)).data.data!
  },
  removeLogo: async () => (await api.delete<ApiResponse<CompanyDocumentSettings>>('/admin/company/documents/logo')).data.data!,
  logo: async () => (await api.get('/admin/company/documents/logo', { responseType: 'blob' })).data as Blob,
}

export const companyPaymentsApi = {
  get: async () => (await api.get<ApiResponse<CompanyPaymentSettings>>('/admin/company/payments')).data.data!,
  save: async (d: CompanyPaymentSettings) => (await api.put<ApiResponse<CompanyPaymentSettings>>('/admin/company/payments', d)).data.data!,
  connectRazorpay: async (d: { keyId: string; keySecret?: string; webhookSecret?: string }) =>
    (await api.put<ApiResponse<CompanyPaymentSettings['razorpay']>>('/admin/company/payments/razorpay', d)).data.data!,
  disconnectRazorpay: async () => (await api.delete<ApiResponse<CompanyPaymentSettings['razorpay']>>('/admin/company/payments/razorpay')).data.data!,
}
