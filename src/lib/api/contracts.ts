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
  ContractActivate, ContractCounts, ContractDetail, ContractDocument, ContractInput, ContractOption, ContractParty, ContractRenew,
  ContractRow, ContractTerminate, DocumentLabel,
} from '@/types/contracts'
import type { ProjectChoice } from '@/types/projects'

export interface ContractListParams { status?: string; type?: string; partyType?: string; partyId?: string; q?: string; page?: number; size?: number }

export const contractsApi = {
  list: (p: ContractListParams) => api.get<ApiResponse<PageResponse<ContractRow>>>('/contracts', { params: p }).then(r => r.data.data!),
  counts: () => api.get<ApiResponse<ContractCounts>>('/contracts/counts').then(r => r.data.data!),
  dueSoon: () => api.get<ApiResponse<ContractRow[]>>('/contracts/expiring-soon').then(r => r.data.data ?? []),
  get: (id: string) => api.get<ApiResponse<ContractDetail>>(`/contracts/${id}`).then(r => r.data.data!),
  create: (body: ContractInput) => api.post<ApiResponse<ContractDetail>>('/contracts', body).then(r => r.data.data!),
  update: (id: string, body: ContractInput) => api.put<ApiResponse<ContractDetail>>(`/contracts/${id}`, body).then(r => r.data.data!),
  review: (id: string) => api.post<ApiResponse<ContractDetail>>(`/contracts/${id}/review`).then(r => r.data.data!),
  backToDraft: (id: string) => api.post<ApiResponse<ContractDetail>>(`/contracts/${id}/draft`).then(r => r.data.data!),
  activate: (id: string, body: ContractActivate) => api.patch<ApiResponse<ContractDetail>>(`/contracts/${id}/activate`, body).then(r => r.data.data!),
  terminate: (id: string, body: ContractTerminate) => api.patch<ApiResponse<ContractDetail>>(`/contracts/${id}/terminate`, body).then(r => r.data.data!),
  renew: (id: string, body: ContractRenew) => api.post<ApiResponse<ContractDetail>>(`/contracts/${id}/renew`, body).then(r => r.data.data!),
  remove: (id: string) => api.delete<ApiResponse<void>>(`/contracts/${id}`).then(() => undefined),
  parties: (kind: 'CUSTOMER' | 'VENDOR', q: string) =>
    api.get<ApiResponse<ContractParty[]>>('/contracts/parties', { params: { kind, q } }).then(r => r.data.data ?? []),
  people: (q: string) => api.get<ApiResponse<ProjectChoice[]>>('/contracts/people', { params: { q } }).then(r => r.data.data ?? []),
  options: (kind?: 'CUSTOMER' | 'VENDOR', include?: string | null) =>
    api.get<ApiResponse<ContractOption[]>>('/contracts/options', { params: { kind, include: include || undefined } }).then(r => r.data.data ?? []),
  attach: (id: string, file: File, label: DocumentLabel) => {
    const form = new FormData()
    form.append('file', file, file.name)
    form.append('label', label)
    return api.post<ApiResponse<ContractDocument>>(`/contracts/${id}/documents`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 })
      .then(r => r.data.data!)
  },
  /** A kept file's content. */
  document: (id: string, documentId: string) =>
    api.get(`/contracts/${id}/documents/${documentId}`, { responseType: 'blob', timeout: 120000 }).then(r => r.data as Blob),
  detach: (id: string, documentId: string) => api.delete<ApiResponse<void>>(`/contracts/${id}/documents/${documentId}`).then(() => undefined),
}
