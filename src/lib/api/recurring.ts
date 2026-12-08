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
import type { RecurringCounts, RecurringDetail, RecurringInput, RecurringRaised, RecurringRow } from '@/types/recurring'

export interface RecurringListParams { status?: string; q?: string; customerId?: string; page?: number; size?: number }

/** Recurring invoices: the schedules that raise a customer's invoices by themselves (Growth and Enterprise plans). */
export const recurringApi = {
  list: (p: RecurringListParams) => api.get<ApiResponse<PageResponse<RecurringRow>>>('/recurring-invoices', { params: p }).then(r => r.data.data!),
  counts: () => api.get<ApiResponse<RecurringCounts>>('/recurring-invoices/counts').then(r => r.data.data!),
  get: (id: string) => api.get<ApiResponse<RecurringDetail>>(`/recurring-invoices/${id}`).then(r => r.data.data!),
  create: (body: RecurringInput) => api.post<ApiResponse<RecurringDetail>>('/recurring-invoices', body).then(r => r.data.data!),
  update: (id: string, body: RecurringInput) => api.put<ApiResponse<RecurringDetail>>(`/recurring-invoices/${id}`, body).then(r => r.data.data!),
  pause: (id: string) => api.post<ApiResponse<RecurringDetail>>(`/recurring-invoices/${id}/pause`).then(r => r.data.data!),
  resume: (id: string) => api.post<ApiResponse<RecurringDetail>>(`/recurring-invoices/${id}/resume`).then(r => r.data.data!),
  skip: (id: string, reason?: string) => api.post<ApiResponse<RecurringDetail>>(`/recurring-invoices/${id}/skip`, { reason: reason || null }).then(r => r.data.data!),
  raiseNow: (id: string) => api.post<ApiResponse<RecurringRaised>>(`/recurring-invoices/${id}/run-now`).then(r => r.data.data!),
  stop: (id: string, reason?: string) => api.post<ApiResponse<RecurringDetail>>(`/recurring-invoices/${id}/stop`, { reason: reason || null }).then(r => r.data.data!),
  remove: (id: string) => api.delete<ApiResponse<void>>(`/recurring-invoices/${id}`).then(() => undefined),
}
