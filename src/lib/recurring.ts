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

import type { RecurringFrequency, RecurringMode, RecurringOutcome, RecurringStatus } from '@/types/recurring'

/**
 * Recurring invoices in the browser, worked out as the server works them out (RecurringRules): the invoice days, the
 * words filled in on each invoice, and how a schedule is described. The server decides; this lets the form show the
 * first invoice days and how a line will read before anything is saved.
 */

export const FREQUENCIES: { value: RecurringFrequency; label: string; many: string; months: number }[] = [
  { value: 'WEEKLY', label: 'Week', many: 'weeks', months: 0 },
  { value: 'MONTHLY', label: 'Month', many: 'months', months: 1 },
  { value: 'QUARTERLY', label: 'Quarter', many: 'quarters', months: 3 },
  { value: 'HALF_YEARLY', label: 'Six months', many: 'half-years', months: 6 },
  { value: 'YEARLY', label: 'Year', many: 'years', months: 12 },
]

export const MODES: { value: RecurringMode; label: string; help: string }[] = [
  { value: 'DRAFT', label: 'Keep each invoice as a draft', help: 'Each invoice waits among your drafts for you to check, issue and send. Safest while amounts change.' },
  { value: 'ISSUE', label: 'Issue each invoice', help: 'Each invoice is issued on its day — numbered, in your books and ready to send — without being emailed.' },
  { value: 'SEND', label: 'Issue and email each invoice', help: 'Each invoice is issued on its day and emailed to the customer with its PDF and pay link.' },
]

export const STATUS_STYLE: Record<RecurringStatus, { bg: string; fg: string }> = {
  ACTIVE: { bg: 'rgba(21,128,61,0.12)', fg: '#15803d' },
  PAUSED: { bg: 'rgba(180,83,9,0.12)', fg: '#b45309' },
  ENDED: { bg: 'rgba(37,99,235,0.10)', fg: '#1d4ed8' },
  STOPPED: { bg: 'rgba(100,116,139,0.14)', fg: '#475569' },
}

export const OUTCOME_STYLE: Record<RecurringOutcome, { bg: string; fg: string }> = {
  MADE: { bg: 'rgba(100,116,139,0.14)', fg: '#475569' },
  ISSUED: { bg: 'rgba(37,99,235,0.10)', fg: '#1d4ed8' },
  SENT: { bg: 'rgba(21,128,61,0.12)', fg: '#15803d' },
  SKIPPED: { bg: 'rgba(180,83,9,0.10)', fg: '#b45309' },
  FAILED: { bg: 'rgba(220,38,38,0.10)', fg: '#b91c1c' },
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-12-01" → the date in parts (no time zone involved). */
function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number)
  return [y, m, d]
}
const iso = (y: number, m: number, d: number) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** A day plus some months, as Java's LocalDate.plusMonths: the 31st of January plus a month is the last day of February. */
export function plusMonths(day: string, n: number): string {
  const [y, m, d] = parts(day)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12), nm = total - ny * 12 + 1
  return iso(ny, nm, Math.min(d, daysIn(ny, nm)))
}

export function plusDays(day: string, n: number): string {
  const [y, m, d] = parts(day)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

/** The n-th invoice day (n = 0 the first), counted from the first so month ends don't drift. */
export function occurrence(start: string, f: RecurringFrequency, every: number, n: number): string {
  const e = Math.max(1, every || 1)
  if (f === 'WEEKLY') return plusDays(start, 7 * n * e)
  return plusMonths(start, n * e * (FREQUENCIES.find(x => x.value === f)?.months ?? 1))
}

/** The first invoice days (up to count), as far as the end allows. */
export function firstDays(start: string, f: RecurringFrequency, every: number, count: number, end?: string | null, max?: number | null): string[] {
  const out: string[] = []
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return out
  for (let n = 0; out.length < count; n++) {
    const d = occurrence(start, f, every, n)
    if ((end && d > end) || (max != null && n >= max)) break
    out.push(d)
  }
  return out
}

/** The last day an invoice covers: the day before the next invoice day. */
export function periodEnd(start: string, f: RecurringFrequency, every: number, n: number): string {
  return plusDays(occurrence(start, f, every, n + 1), -1)
}

export function dayLabel(day: string): string {
  const [y, m, d] = parts(day)
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`
}

function monthLabel(day: string, shift = 0): string {
  const [y, m] = parts(plusMonths(day.slice(0, 8) + '01', shift))
  return `${MONTHS[m - 1]} ${y}`
}

/** The words a schedule fills in on each invoice, with what they become on a day (for the form's help). */
export const TOKENS: { token: string; what: string }[] = [
  { token: '{month}', what: 'the invoice’s month — “December 2026”' },
  { token: '{last_month}', what: 'the month before — for work billed after it is done' },
  { token: '{next_month}', what: 'the month after — for rent or fees billed in advance' },
  { token: '{year}', what: 'the year — “2026”' },
  { token: '{period}', what: 'from the invoice day to the day before the next — “1 Dec 2026 – 31 Dec 2026”' },
  { token: '{date}', what: 'the invoice day — “1 Dec 2026”' },
]

/** A line or note as it will read on the invoice of a day. */
export function fill(text: string | null | undefined, day: string, end: string): string {
  if (!text || !text.includes('{')) return text ?? ''
  return text.split('{month}').join(monthLabel(day)).split('{last_month}').join(monthLabel(day, -1))
    .split('{next_month}').join(monthLabel(day, 1)).split('{year}').join(day.slice(0, 4))
    .split('{period}').join(`${dayLabel(day)} – ${dayLabel(end)}`).split('{date}').join(dayLabel(day))
}

/** "Every month", "Every 2 weeks", "Every quarter", "Every six months", "Every 3 years". */
export function everyLabel(f: RecurringFrequency, every: number): string {
  const x = FREQUENCIES.find(v => v.value === f) ?? FREQUENCIES[1]
  const e = Math.max(1, every || 1)
  return e === 1 ? `Every ${x.label.toLowerCase()}` : `Every ${e} ${x.many}`
}

/** What a schedule bills a month (weekly counts 52 a year), for the list's total. */
export function perMonth(total: number, f: RecurringFrequency, every: number): number {
  const e = Math.max(1, every || 1)
  if (f === 'WEEKLY') return Math.round((total * 52 / (12 * e)) * 100) / 100
  return Math.round((total / ((FREQUENCIES.find(x => x.value === f)?.months ?? 1) * e)) * 100) / 100
}
