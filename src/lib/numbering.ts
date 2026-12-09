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

/**
 * How documents are numbered — the same rules as the server's (invoicing/calc/NumberingRules.java), so Settings →
 * Document numbering, the invoice form and the purchase order form can show a number as it will be before anything is
 * saved. GST (Rule 46 and the e-invoice schema): 16 characters at most; letters, digits, "/" and "-"; a letter or a
 * digit from 1 to 9 first. Purchase orders aren't GST documents: up to 30 characters, and the calendar year if wanted.
 */

export type DocSeriesType = 'TAX_INVOICE' | 'PROFORMA' | 'QUOTATION' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'DELIVERY_CHALLAN' | 'PURCHASE_ORDER'
export type YearStyle = 'SHORT' | 'LONG' | 'COMPACT' | 'NONE' | 'CALENDAR'

export interface Series {
  type: string
  prefix: string
  yearStyle: YearStyle
  yearPosition: 'BEFORE' | 'AFTER'
  separator: '/' | '-' | ''
  digits: number
  restartYearly: boolean
}

export const SERIES_TYPES: DocSeriesType[] = ['TAX_INVOICE', 'PROFORMA', 'QUOTATION', 'CREDIT_NOTE', 'DEBIT_NOTE', 'DELIVERY_CHALLAN', 'PURCHASE_ORDER']
export const PURCHASE_ORDER = 'PURCHASE_ORDER'
export const MAX_LENGTH = 16
export const MAX_PO_LENGTH = 30
export const MAX_PREFIX = 10
export const MAX_DIGITS = 8
export const MAX_SEQUENCE = 99_999_999

export const SERIES_LABEL: Record<string, string> = {
  TAX_INVOICE: 'Tax invoices', PROFORMA: 'Proforma invoices', QUOTATION: 'Quotations',
  CREDIT_NOTE: 'Credit notes', DEBIT_NOTE: 'Debit notes', DELIVERY_CHALLAN: 'Delivery challans', PURCHASE_ORDER: 'Purchase orders',
}

/** Whether GST's numbering rules apply to a kind of document: to all but purchase orders. */
export const gst = (type?: string) => type !== PURCHASE_ORDER

/** The longest number a kind of document can have: 16 characters under GST; 30 for a purchase order. */
export const maxLength = (type?: string) => (gst(type) ? MAX_LENGTH : MAX_PO_LENGTH)

/** The Indian financial year of a date ("2026-12-08" → "2026-27"). */
export function financialYear(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number)
  const start = m >= 4 ? y : y - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

/**
 * The year a document of this date is numbered in, as its series writes years: the calendar year ("2026") in a series
 * that writes the calendar year, else the financial year ("2026-27").
 */
export function when(style: string, isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(isoDate ?? '')) return ''
  return style === 'CALENDAR' ? isoDate.slice(0, 4) : financialYear(isoDate)
}

/** The year as a series writes it: of "2026-27", 26-27, 2026-27 or 2627; of "2026" (the calendar year), 2026 — or nothing. */
export function year(style: string, fy: string): string {
  if (style === 'CALENDAR') return /^\d{4}$/.test(fy) ? fy : ''
  if (!/^\d{4}-\d{2}$/.test(fy)) return ''
  switch (style) {
    case 'LONG': return fy
    case 'COMPACT': return fy.slice(2, 4) + fy.slice(5)
    case 'NONE': return ''
    default: return fy.slice(2)
  }
}

/** Whether numbers start again at 1 each year (financial, or calendar as the series writes it): only when the year is part of them. */
export function yearly(s: Series): boolean {
  return s.restartYearly && s.yearStyle !== 'NONE'
}

/** The document number with this running number. */
export function formatNumber(s: Series, fy: string, sequence: number): string {
  const y = year(s.yearStyle, fy)
  const prefix = (s.prefix ?? '').trim()
  let head = ''
  if (prefix) head += prefix + s.separator
  if (y && s.yearPosition !== 'AFTER') head += y + s.separator
  const tail = y && s.yearPosition === 'AFTER' ? s.separator + y : ''
  return head + String(Math.max(0, Math.floor(sequence))).padStart(s.digits, '0') + tail
}

/** What is wrong with a document number someone types, or null — a purchase order's by its own rules (type given). */
export function numberProblem(number: string, type?: string): string | null {
  if (!gst(type)) return orderNumberProblem(number)
  const n = (number ?? '').trim()
  if (!n) return 'Enter the document number.'
  if (n.length > MAX_LENGTH) return `A document number can have ${MAX_LENGTH} characters at most (GST rules); this one has ${n.length}.`
  if (!/^[A-Za-z0-9/-]+$/.test(n)) return 'A document number can have letters, digits, “/” and “-” only.'
  if (!/^[A-Za-z1-9]/.test(n)) return 'A document number starts with a letter or a digit from 1 to 9 (GST e-invoice rules).'
  return null
}

/** A purchase order's number: up to 30 characters — letters, digits, "/" and "-" — starting with a letter or a digit. */
function orderNumberProblem(number: string): string | null {
  const n = (number ?? '').trim()
  if (!n) return 'Enter the purchase order number.'
  if (n.length > MAX_PO_LENGTH) return `A purchase order number can have ${MAX_PO_LENGTH} characters at most; this one has ${n.length}.`
  if (!/^[A-Za-z0-9/-]+$/.test(n)) return 'A purchase order number can have letters, digits, “/” and “-” only.'
  if (!/^[A-Za-z0-9]/.test(n)) return 'A purchase order number starts with a letter or a digit.'
  return null
}

/** What is wrong with a series, or null — tried with the widest running number its digits allow. */
export function seriesProblem(s: Series): string | null {
  const isGst = gst(s.type)
  const p = (s.prefix ?? '').trim()
  if (p.length > MAX_PREFIX) return `The prefix can have ${MAX_PREFIX} characters at most.`
  if (!/^[A-Za-z0-9/-]*$/.test(p)) return 'The prefix can have letters, digits, “/” and “-” only.'
  if (s.yearStyle === 'CALENDAR' && isGst) return 'The calendar year is for purchase orders — GST documents are numbered by the financial year.'
  if (!(s.digits >= 1 && s.digits <= MAX_DIGITS)) return `The running number has 1 to ${MAX_DIGITS} digits.`
  if (s.restartYearly && s.yearStyle === 'NONE')
    return isGst ? 'Numbers can start again each financial year only when the year is part of them — otherwise they would repeat last year\'s.'
      : 'Numbers can start again each year only when the year is part of them — otherwise they would repeat last year\'s.'
  const y = when(s.yearStyle, SAMPLE_DAY)
  const first = formatNumber(s, y, 1), widest = formatNumber(s, y, 10 ** s.digits - 1)
  if (/\/\/|--|\/-|-\//.test(first)) return `Numbers would look like ${first}, with two separators together — leave the separator out of the prefix.`
  if (widest.length > maxLength(s.type))
    return `Numbers would have up to ${widest.length} characters, like ${widest}${isGst ? ` — GST allows ${MAX_LENGTH}` : ` — a purchase order number can have ${MAX_PO_LENGTH}`}. Shorten the prefix, write the year shorter or use fewer digits.`
  if (isGst && first.startsWith('0')) return `Numbers would look like ${first}, starting with 0, which GST e-invoices don't allow — add a prefix or use 1 digit.`
  const bad = numberProblem(first, s.type)
  return bad ? `Numbers would look like ${first}: ${bad.charAt(0).toLowerCase()}${bad.slice(1)}` : null
}

/** The day sample numbers are written for (financial year 2026-27, calendar year 2026), as on the server. */
const SAMPLE_DAY = '2026-04-01'

/** Whether a typed number names another financial year than the document's (likely a slip: INV/25-26/… on a 26-27 invoice). */
export function otherYearIn(number: string, fy: string): string | null {
  const n = (number ?? '').trim()
  if (!n || !/^\d{4}-\d{2}$/.test(fy)) return null
  const m = n.match(/(?:^|[^0-9])(\d{2})-(\d{2})(?:[^0-9]|$)/)
  if (!m) return null
  const short = `${m[1]}-${m[2]}`
  const consecutive = (Number(m[1]) + 1) % 100 === Number(m[2])
  return consecutive && short !== year('SHORT', fy) ? short : null
}
