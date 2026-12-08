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

import { useQuery } from '@tanstack/react-query'
import { api } from './client'

/** A branch on Settings → Branches (admin/service/BranchService.View); id null: the head office before any branch was added. */
export interface BranchView {
  id: string | null; code: string; name: string; address?: string | null; city?: string | null; state?: string | null
  headOffice: boolean; active: boolean; people: number; salesThisYear: number; note?: string | null
}
export interface BranchOverview {
  branches: BranchView[]; gstin?: string | null; state?: string | null
  /** The plan's branches (null: no limit). */
  maxBranches: number | null; planName?: string | null; financialYear: string
}
/** A branch to pick: switched on, the head office first. */
export interface BranchPick { id: string; code: string; name: string; headOffice: boolean }
export interface BranchInput { name: string; code?: string; address?: string; city?: string; state?: string }

export const branchesApi = {
  overview: async (): Promise<BranchOverview> => (await api.get('/admin/branches')).data.data,
  active: async (): Promise<BranchPick[]> => (await api.get('/admin/branches/active')).data.data ?? [],
  create: async (b: BranchInput): Promise<BranchView> => (await api.post('/admin/branches', b)).data.data,
  update: async (id: string, b: BranchInput): Promise<BranchView> => (await api.put(`/admin/branches/${id}`, b)).data.data,
  setActive: async (id: string, active: boolean): Promise<BranchView> =>
    (await api.post(`/admin/branches/${id}/active`, null, { params: { active } })).data.data,
}

/**
 * The branches to pick from — only once a branch has been added beside the head office (until then there is nothing to
 * choose: everything is the head office's), so pickers and filters show only when they mean something.
 */
export function useBranchPicks() {
  const q = useQuery({ queryKey: ['branches-active'], queryFn: branchesApi.active, staleTime: 60_000 })
  const picks = q.data ?? []
  return { picks, many: picks.length > 1, name: (id?: string | null) => (id ? picks.find(b => b.id === id)?.name : picks.find(b => b.headOffice)?.name) ?? null }
}
