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
import type { ApiResponse } from '@/types'

export type TaskStatus = 'TODO' | 'DOING' | 'DONE'
export type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'
export type TaskLink = 'LEAD' | 'CUSTOMER' | 'PROJECT' | 'INVOICE' | 'QUOTATION' | 'PURCHASE_ORDER' | 'BILL'

export interface Task {
  id: string; title: string; notes?: string | null; status: TaskStatus; priority: TaskPriority
  assigneeId?: string | null; assignee?: string | null; due?: string | null; dueText?: string | null
  linkKind?: TaskLink | null; linkId?: string | null; linkLabel?: string | null; linkPath?: string | null
  createdBy?: string | null; creator?: string | null; createdAt?: string | null; doneAt?: string | null; canChange: boolean
}
export interface TaskBoard { tasks: Task[]; people: { id: string; name: string }[]; seesAll: boolean; manages: boolean; me: string }
/** A task as sent: an empty string clears assignee, due or link when changing; absent leaves it. */
export interface TaskBody {
  title?: string; notes?: string; status?: TaskStatus; priority?: TaskPriority; assigneeId?: string; due?: string
  linkKind?: TaskLink | ''; linkId?: string
}

export const TASK_COLUMNS: { key: TaskStatus; label: string; color: string }[] = [
  { key: 'TODO', label: 'To do', color: '#3b82f6' }, { key: 'DOING', label: 'Doing', color: '#f59e0b' }, { key: 'DONE', label: 'Done', color: '#22c55e' },
]
export const PRIORITIES: { key: TaskPriority; label: string; color: string }[] = [
  { key: 'LOW', label: 'Low', color: '#64748b' }, { key: 'NORMAL', label: 'Normal', color: '#3b82f6' },
  { key: 'HIGH', label: 'High', color: '#f97316' }, { key: 'URGENT', label: 'Urgent', color: '#dc2626' },
]
export const LINK_LABELS: Record<TaskLink, string> = {
  LEAD: 'Lead', CUSTOMER: 'Customer', PROJECT: 'Project', INVOICE: 'Invoice', QUOTATION: 'Quotation', PURCHASE_ORDER: 'Purchase order', BILL: 'Bill',
}

export const tasksApi = {
  board: async (p: { who?: string; q?: string; linkKind?: string; linkId?: string } = {}): Promise<TaskBoard> =>
    (await api.get<ApiResponse<TaskBoard>>('/tasks', { params: p })).data.data!,
  get: async (id: string) => (await api.get<ApiResponse<Task>>(`/tasks/${id}`)).data.data!,
  create: async (b: TaskBody) => (await api.post<ApiResponse<Task>>('/tasks', b)).data.data!,
  update: async (id: string, b: TaskBody) => (await api.put<ApiResponse<Task>>(`/tasks/${id}`, b)).data.data!,
  move: async (id: string, status: TaskStatus, afterId: string | null) =>
    (await api.patch<ApiResponse<Task>>(`/tasks/${id}/move`, { status, afterId })).data.data!,
  remove: async (id: string) => { await api.delete(`/tasks/${id}`) },
}
