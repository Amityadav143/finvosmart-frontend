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
  BillableTime, MilestoneInput, ProjectChoice, ProjectDetail, ProjectDoc, ProjectDocs, ProjectInput, ProjectOption, ProjectRow,
  ProjectStatus, ProjectSummary, ProjectTime, TimeDecided, TimeDecision, TimeEntry, TimesheetWeek, TimesheetWeekInput, MilestoneStatus,
} from '@/types/projects'

export interface ProjectListParams { status?: string; q?: string; customerId?: string; managerId?: string; page?: number; size?: number }

export const projectsApi = {
  list: (p: ProjectListParams) => api.get<ApiResponse<PageResponse<ProjectRow>>>('/projects', { params: p }).then(r => r.data.data!),
  summary: () => api.get<ApiResponse<ProjectSummary>>('/projects/summary').then(r => r.data.data!),
  get: (id: string) => api.get<ApiResponse<ProjectDetail>>(`/projects/${id}`).then(r => r.data.data!),
  create: (body: ProjectInput) => api.post<ApiResponse<ProjectDetail>>('/projects', body).then(r => r.data.data!),
  update: (id: string, body: ProjectInput) => api.put<ApiResponse<ProjectDetail>>(`/projects/${id}`, body).then(r => r.data.data!),
  move: (id: string, status: ProjectStatus) => api.patch<ApiResponse<ProjectDetail>>(`/projects/${id}/status`, null, { params: { status } }).then(r => r.data.data!),
  remove: (id: string) => api.delete<ApiResponse<void>>(`/projects/${id}`).then(() => undefined),
  addMilestone: (id: string, body: MilestoneInput) => api.post<ApiResponse<ProjectDetail>>(`/projects/${id}/milestones`, body).then(r => r.data.data!),
  updateMilestone: (id: string, milestoneId: string, body: MilestoneInput) =>
    api.put<ApiResponse<ProjectDetail>>(`/projects/${id}/milestones/${milestoneId}`, body).then(r => r.data.data!),
  milestoneStatus: (id: string, milestoneId: string, status: MilestoneStatus) =>
    api.patch<ApiResponse<ProjectDetail>>(`/projects/${id}/milestones/${milestoneId}/status`, null, { params: { status } }).then(r => r.data.data!),
  deleteMilestone: (id: string, milestoneId: string) => api.delete<ApiResponse<ProjectDetail>>(`/projects/${id}/milestones/${milestoneId}`).then(r => r.data.data!),
  reorder: (id: string, ids: string[]) => api.put<ApiResponse<ProjectDetail>>(`/projects/${id}/milestones/order`, { ids }).then(r => r.data.data!),
  documents: (id: string) => api.get<ApiResponse<ProjectDocs>>(`/projects/${id}/documents`).then(r => r.data.data!),
  linkable: (id: string, kind: 'INVOICE' | 'BILL', q: string) =>
    api.get<ApiResponse<ProjectDoc[]>>(`/projects/${id}/documents/linkable`, { params: { kind, q: q || undefined } }).then(r => r.data.data ?? []),
  link: (id: string, kind: 'INVOICE' | 'BILL', documentId: string) =>
    api.post<ApiResponse<ProjectDocs>>(`/projects/${id}/documents`, { kind, documentId }).then(r => r.data.data!),
  unlink: (id: string, kind: 'INVOICE' | 'BILL', documentId: string) =>
    api.delete<ApiResponse<ProjectDocs>>(`/projects/${id}/documents/${kind}/${documentId}`).then(r => r.data.data!),
  time: (id: string, from?: string, to?: string) =>
    api.get<ApiResponse<ProjectTime>>(`/projects/${id}/time`, { params: { from: from || undefined, to: to || undefined } }).then(r => r.data.data!),
  billableTime: (id: string, from: string, to: string) =>
    api.get<ApiResponse<BillableTime>>(`/projects/${id}/billable-time`, { params: { from, to } }).then(r => r.data.data!),
  options: (include?: string | null, open = false) =>
    api.get<ApiResponse<ProjectOption[]>>('/projects/options', { params: { include: include || undefined, open: open || undefined } }).then(r => r.data.data ?? []),
  customers: (q: string) => api.get<ApiResponse<ProjectChoice[]>>('/projects/choices/customers', { params: { q } }).then(r => r.data.data ?? []),
  people: (q: string) => api.get<ApiResponse<ProjectChoice[]>>('/projects/choices/people', { params: { q } }).then(r => r.data.data ?? []),
  contracts: (q: string) => api.get<ApiResponse<ProjectChoice[]>>('/projects/choices/contracts', { params: { q } }).then(r => r.data.data ?? []),
}

export const timesheetApi = {
  week: (start?: string) => api.get<ApiResponse<TimesheetWeek>>('/timesheets/week', { params: { start: start || undefined } }).then(r => r.data.data!),
  save: (body: TimesheetWeekInput) => api.put<ApiResponse<TimesheetWeek>>('/timesheets/week', body).then(r => r.data.data!),
  projects: () => api.get<ApiResponse<ProjectOption[]>>('/timesheets/projects').then(r => r.data.data ?? []),
  approvals: (p: { status?: string; projectId?: string; userId?: string; from?: string; to?: string }) =>
    api.get<ApiResponse<TimeEntry[]>>('/timesheets/approvals', { params: p }).then(r => r.data.data ?? []),
  decide: (body: TimeDecision) => api.post<ApiResponse<TimeDecided>>('/timesheets/approvals', body).then(r => r.data.data!),
}
