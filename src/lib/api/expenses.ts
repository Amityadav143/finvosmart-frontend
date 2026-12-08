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
import type { ApiResponse, PageResponse } from '@/types'
import type { ExpenseClaimCounts, ExpenseClaimDetail, ExpenseClaimInput, ExpenseClaimPerson, ExpenseClaimReceipt, ExpenseClaimRow, ExpenseClaimScope } from '@/types/expenses'

export interface ClaimListParams { scope?: ExpenseClaimScope; status?: string; q?: string; page?: number; size?: number }

/** Expense claims: staff's spends for the business, claimed with receipts, approved and reimbursed. */
export const expensesApi = {
  list: (p: ClaimListParams) => api.get<ApiResponse<PageResponse<ExpenseClaimRow>>>('/expense-claims', { params: p }).then(r => r.data.data!),
  counts: () => api.get<ApiResponse<ExpenseClaimCounts>>('/expense-claims/counts').then(r => r.data.data!),
  people: (q: string) => api.get<ApiResponse<ExpenseClaimPerson[]>>('/expense-claims/people', { params: { q: q || undefined } }).then(r => r.data.data ?? []),
  get: (id: string) => api.get<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}`).then(r => r.data.data!),
  create: (body: ExpenseClaimInput) => api.post<ApiResponse<ExpenseClaimDetail>>('/expense-claims', body).then(r => r.data.data!),
  update: (id: string, body: ExpenseClaimInput) => api.put<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}`, body).then(r => r.data.data!),
  submit: (id: string) => api.post<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/submit`).then(r => r.data.data!),
  withdraw: (id: string) => api.post<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/withdraw`).then(r => r.data.data!),
  approve: (id: string, body: { note?: string | null; lines?: { lineId: string; amount: string | number }[] }) =>
    api.post<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/approve`, body).then(r => r.data.data!),
  sendBack: (id: string, note: string) => api.post<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/send-back`, { note }).then(r => r.data.data!),
  reject: (id: string, note: string) => api.post<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/reject`, { note }).then(r => r.data.data!),
  pay: (id: string, body: { paidOn: string; mode: 'BANK' | 'CASH'; reference?: string | null }) =>
    api.post<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/pay`, body).then(r => r.data.data!),
  cancel: (id: string, note: string) => api.post<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/cancel`, { note }).then(r => r.data.data!),
  remove: (id: string) => api.delete<ApiResponse<void>>(`/expense-claims/${id}`).then(() => undefined),
  addReceipt: (id: string, file: File) => {
    const fd = new FormData(); fd.append('file', file)
    return api.post<ApiResponse<ExpenseClaimReceipt>>(`/expense-claims/${id}/receipts`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data.data!)
  },
  receipt: (id: string, receiptId: string) => api.get<Blob>(`/expense-claims/${id}/receipts/${receiptId}`, { responseType: 'blob' }).then(r => r.data),
  removeReceipt: (id: string, receiptId: string) => api.delete<ApiResponse<ExpenseClaimDetail>>(`/expense-claims/${id}/receipts/${receiptId}`).then(r => r.data.data!),
}

export const CATEGORIES: { value: string; label: string }[] = [
  { value: 'TRAVEL', label: 'Travel and conveyance' }, { value: 'LODGING', label: 'Hotel and lodging' }, { value: 'MEALS', label: 'Meals and refreshments' },
  { value: 'FUEL', label: 'Fuel and vehicle' }, { value: 'PHONE', label: 'Phone and internet' }, { value: 'CLIENT', label: 'Client entertainment' },
  { value: 'OFFICE', label: 'Office supplies' }, { value: 'OTHER', label: 'Other' },
]
