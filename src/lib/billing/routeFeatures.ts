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

// On its own (no dependencies but a type), so plain-TS checks can load it too.
import type { PlanFeature } from '@/lib/api/billing'

/**
 * The pages of the modules a plan may leave out (Essentials: billing, GST, stock and accounts only), with the feature
 * each needs — the same as the server's PlanRules.featureFor for their requests. On a plan without it the app shows
 * what the module does and which plan has it (PlanGate), instead of a page whose every request would be refused.
 */
export const ROUTE_FEATURES: ReadonlyArray<readonly [string, PlanFeature]> = [
  ['/hrms/payroll', 'PAYROLL_HR'], ['/hrms/attendance', 'PAYROLL_HR'], ['/hrms/leave', 'PAYROLL_HR'], ['/recruitment', 'PAYROLL_HR'],
  ['/performance', 'PAYROLL_HR'], ['/self-service', 'PAYROLL_HR'], ['/expense-claims', 'PAYROLL_HR'],
  ['/projects', 'PROJECTS'], ['/timesheet', 'PROJECTS'], ['/contracts', 'PROJECTS'], ['/tenders', 'PROJECTS'],
  ['/online-store', 'ONLINE_STORE'],
  ['/warranty', 'WARRANTY'],
]

/** The feature a page needs ("/projects/12" → PROJECTS), or null for a page every plan has. */
export function featureForRoute(path: string | null | undefined): PlanFeature | null {
  const p = (path ?? '').split(/[?#]/, 1)[0]
  for (const [prefix, f] of ROUTE_FEATURES) if (p === prefix || p.startsWith(prefix + '/')) return f
  return null
}
