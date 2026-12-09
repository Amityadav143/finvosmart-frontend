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

// On its own (no dependencies), so plain-TS checks can load it too.

/*
 * Paying micro and small enterprises on time — the MSMED Act, 2006, as the server's BillRules applies it to supplier
 * bills, for the website's free MSME payment calculator.
 *  · Section 15: pay on or before the day agreed in writing, and the agreed period can't be more than 45 days from the
 *    day the goods or services were accepted; with no written agreement, before the "appointed day" — the day after
 *    15 days from acceptance.
 *  · Section 2(b): goods or services are accepted on the day of delivery unless the buyer objects in writing within
 *    15 days.
 *  · Section 16: paid late, the buyer owes compound interest with monthly rests at three times the bank rate notified
 *    by the Reserve Bank, from the day after that date.
 *  · Covered: micro and small enterprises in manufacturing or services; not medium enterprises, and not traders
 *    (retail and wholesale trade are on Udyam for priority-sector lending only).
 * Dates are calendar days, YYYY-MM-DD, worked out in UTC so the time zone of the browser can't move them.
 */

export const MSME_MAX_DAYS = 45
export const MSME_DAYS_WITHOUT_AGREEMENT = 15

/** Whether a supplier is covered: micro or small, in manufacturing or services (not trading). */
export function msmeCoveredSupplier(category?: string | null, activity?: string | null): boolean {
  const c = (category ?? '').trim().toUpperCase()
  if (c !== 'MICRO' && c !== 'SMALL') return false
  return (activity ?? '').trim().toUpperCase() !== 'TRADING'
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** A real calendar day written YYYY-MM-DD (not 2026-02-30). */
export function isDay(s?: string | null): boolean {
  if (!s || !DAY.test(s)) return false
  const d = new Date(s + 'T00:00:00Z')
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** A day plus some days. */
export function plusDays(day: string, days: number): string {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Whole days from a to b (negative when b is before a). */
export function daysFrom(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000)
}

/** A day plus calendar months, kept within the month (31 January + 1 month = 28 or 29 February). */
export function plusMonths(day: string, months: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(d, last))
  return first.toISOString().slice(0, 10)
}

/**
 * The last day to pay a covered supplier: the day accepted plus the days agreed in writing, at most 45 — or plus 15
 * days when nothing was agreed in writing. why: how the date was found, in words.
 */
export function msmePayByDay(accepted: string, agreedDays: number | null): { payBy: string; days: number; why: string } {
  if (agreedDays === null || !Number.isFinite(agreedDays)) {
    return { payBy: plusDays(accepted, MSME_DAYS_WITHOUT_AGREEMENT), days: MSME_DAYS_WITHOUT_AGREEMENT,
      why: `No credit period agreed in writing: ${MSME_DAYS_WITHOUT_AGREEMENT} days from acceptance (Section 15).` }
  }
  const agreed = Math.max(0, Math.floor(agreedDays))
  if (agreed > MSME_MAX_DAYS) {
    return { payBy: plusDays(accepted, MSME_MAX_DAYS), days: MSME_MAX_DAYS,
      why: `You agreed ${agreed} days, but the law allows at most ${MSME_MAX_DAYS} days from acceptance (Section 15).` }
  }
  return { payBy: plusDays(accepted, agreed), days: agreed, why: `The ${agreed} days agreed in writing (at most ${MSME_MAX_DAYS} are allowed).` }
}

/**
 * Interest for paying late (Section 16): compound interest with monthly rests at three times the bank rate, from the
 * day after the pay-by date to the day paid — compounded for each whole calendar month late, and simple interest for
 * the days after them (the yearly rate ÷ 365 a day). An estimate, rounded to the paisa.
 */
export function msmeLateInterest(amount: number, bankRatePercent: number, payBy: string, paidOn: string):
  { daysLate: number; months: number; days: number; ratePercent: number; interest: number } {
  const daysLate = Math.max(0, daysFrom(payBy, paidOn))
  const ratePercent = Math.round(bankRatePercent * 3 * 10_000) / 10_000
  if (daysLate === 0 || !(amount > 0) || !(bankRatePercent > 0)) return { daysLate, months: 0, days: daysLate, ratePercent, interest: 0 }
  let months = 0
  while (plusMonths(payBy, months + 1) <= paidOn) months++
  const days = daysFrom(plusMonths(payBy, months), paidOn)
  const yearly = ratePercent / 100
  const owed = amount * Math.pow(1 + yearly / 12, months) * (1 + yearly * days / 365)
  return { daysLate, months, days, ratePercent, interest: Math.round((owed - amount) * 100) / 100 }
}

/**
 * The standard payment notice of a micro or small enterprise with a Udyam number — the server's own wording
 * (InvoiceRules.msmeNote); null for anyone else.
 */
export function msmeNotice(category?: string | null, udyam?: string | null): string | null {
  const c = (category ?? '').toUpperCase()
  if ((c !== 'MICRO' && c !== 'SMALL') || !udyam?.trim()) return null
  return `We are a ${c.toLowerCase()} enterprise registered under the MSMED Act, 2006 (Udyam registration ${udyam.trim().toUpperCase()}). `
    + `Payment is due within the agreed period, and in any case within ${MSME_MAX_DAYS} days of acceptance (Section 15); delayed payments carry `
    + 'compound interest at three times the RBI bank rate (Section 16).'
}

export type PaymentNoticeMode = 'STANDARD' | 'CUSTOM' | 'OFF'
export const MAX_PAYMENT_NOTICE = 600

/** The notice as kept and printed: trimmed, at most a blank line between paragraphs; null when empty (InvoiceRules.cleanNotice). */
export function cleanNotice(text?: string | null): string | null {
  if (text == null) return null
  const t = text.replace(/\r/g, '').replace(/[\t\v\f ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return t || null
}

/** What prints under an invoice's totals and on its pay page (InvoiceRules.paymentNotice): the standard notice, the company's words, or none. */
export function paymentNotice(mode: PaymentNoticeMode | string | null | undefined, text: string | null | undefined,
                              category?: string | null, udyam?: string | null): string | null {
  const m = (mode ?? '').trim().toUpperCase() || 'STANDARD'
  if (m === 'OFF') return null
  if (m === 'CUSTOM') return cleanNotice(text)
  return msmeNotice(category, udyam)
}
