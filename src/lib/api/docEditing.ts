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
import type { ApiResponse } from '@/types'

/** Who may change documents after they're issued (Settings → Editing issued documents, 22 December 2026). */
export type EditWho = 'NOBODY' | 'CHOSEN' | 'EVERYONE'

/** One of the company's people: their roles, whether they're an admin, may edit documents at all, and were chosen. */
export interface EditPerson {
  id: string; name: string; email: string; roles?: string | null
  admin: boolean; editsDocuments: boolean; chosen: boolean
}

export interface DocumentEditingView {
  who: EditWho; whoText: string; changedAt?: string | null; changedBy?: string | null
  people: EditPerson[]; choices: Record<EditWho, string>
}

export const docEditingApi = {
  get: async () => (await api.get<ApiResponse<DocumentEditingView>>('/settings/document-editing')).data.data!,
  /** Saves the choice; users: the people chosen (replacing those before). */
  save: async (who: EditWho, users: string[]) =>
    (await api.put<ApiResponse<DocumentEditingView>>('/settings/document-editing', { who, users })).data.data!,
}
