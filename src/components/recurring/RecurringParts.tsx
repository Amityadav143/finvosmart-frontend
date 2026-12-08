'use client'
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

import { OUTCOME_STYLE, STATUS_STYLE } from '@/lib/recurring'
import type { RecurringOutcome, RecurringStatus } from '@/types/recurring'

/** A schedule's status as a chip: running, paused, finished, stopped. */
export function RecurringChip({ status, label }: { status: RecurringStatus; label: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.STOPPED
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap" style={{ background: s.bg, color: s.fg }}
      data-testid="recurring-status">{label}</span>
  )
}

/** What an invoice day did: a draft made, issued, emailed, skipped, or couldn't be made. */
export function OutcomeChip({ outcome, label }: { outcome: RecurringOutcome; label: string }) {
  const s = OUTCOME_STYLE[outcome] ?? OUTCOME_STYLE.MADE
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap" style={{ background: s.bg, color: s.fg }}
      data-testid="run-outcome">{label}</span>
  )
}
