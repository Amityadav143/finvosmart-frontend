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
import type { ApiResponse, PageResponse, Invoice, InvoiceStats, InvoicePaymentRecord, InvoiceType, Prescription, ScheduleCheck, DrugRegister } from '@/types'

export interface InvoiceLineInput {
  itemId?: string; description: string; hsnSacCode?: string; quantity: string | number; unit?: string
  unitPrice: string | number; discountPct?: string | number; gstRate: string | number
  /** Tax invoices and credit notes, for an item kept by batch: the batch billed (or taken back); none on a sale: the first to expire */
  batchId?: string | null
}

export interface InvoiceInput {
  invoiceType: InvoiceType; invoiceDate: string; dueDate?: string | null; customerId: string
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
  list: async (p: { page?: number; size?: number; status?: string; query?: string; customerId?: string; invoiceType?: string; branchId?: string } = {}) =>
    (await api.get<ApiResponse<PageResponse<Invoice>>>('/invoices', { params: p })).data.data!,
  get: async (id: string) => (await api.get<ApiResponse<Invoice>>(`/invoices/${id}`)).data.data!,
  create: async (d: InvoiceInput) => (await api.post<ApiResponse<Invoice>>('/invoices', d)).data.data!,
  update: async (id: string, d: InvoiceInput) => (await api.put<ApiResponse<Invoice>>(`/invoices/${id}`, d)).data.data!,
  issue: async (id: string) => (await api.post<ApiResponse<Invoice>>(`/invoices/${id}/issue`)).data.data!,
  /** The tax invoice for a quotation, proforma or delivery challan, drafted once and linked both ways. */
  convert: async (id: string) => (await api.post<ApiResponse<Invoice>>(`/invoices/${id}/convert`)).data.data!,
  send: async (id: string, d: SendInput) => (await api.post<ApiResponse<SendResult>>(`/invoices/${id}/send`, d)).data.data!,
  remind: async (id: string) => (await api.post<ApiResponse<Record<string, string>>>(`/invoices/${id}/remind`)).data.data!,
  cancel: async (id: string, reason: string) => (await api.post<ApiResponse<Invoice>>(`/invoices/${id}/cancel`, { reason })).data.data!,
  /** Older flow: SENT issues, PAID records a payment for the balance, CANCELLED cancels. */
  updateStatus: async (id: string, status: string) =>
    (await api.patch<ApiResponse<Invoice>>(`/invoices/${id}/status`, null, { params: { status } })).data.data!,
  stats: async (): Promise<InvoiceStats> => (await api.get<ApiResponse<InvoiceStats>>('/invoices/dashboard/stats')).data.data!,
  pdf: async (id: string, download = false) =>
    (await api.get(`/invoices/${id}/pdf`, { params: download ? { download: true } : {}, responseType: 'blob' })).data as Blob,
  /** Kept for older callers. */
  download: async (id: string) => api.get(`/invoices/${id}/pdf`, { params: { download: true }, responseType: 'blob' }),
  payments: async (id: string) => (await api.get<ApiResponse<InvoicePaymentRecord[]>>(`/invoices/${id}/payments`)).data.data ?? [],
  recordPayment: async (id: string, d: PaymentInput) =>
    (await api.post<ApiResponse<InvoicePaymentRecord>>(`/invoices/${id}/payments`, d)).data.data!,
  voidPayment: async (paymentId: string, reason: string) =>
    (await api.post<ApiResponse<InvoicePaymentRecord>>(`/invoices/payments/${paymentId}/void`, { reason })).data.data!,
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
  msmeNotePreview?: string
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
