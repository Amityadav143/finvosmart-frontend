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
 * Document numbering and every form that makes a numbered document can show a number as it will be before anything is
 * saved. Every kind of document can have several series (one the default) and a number typed for it.
 *
 * GST documents (Rule 46 and the e-invoice schema): 16 characters at most; letters, digits, "/" and "-"; a letter or a
 * digit from 1 to 9 first; the financial year. The business's own documents (purchase orders, supplier bills, goods
 * receipts, claims, contracts…) aren't GST documents: up to their column's length (30 or 20 characters), starting with a
 * letter or a digit, and the calendar year if wanted.
 */

export type DocSeriesType = string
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

/** One of the business's own kinds of document: its name, the word for one, its standard series, its longest number. */
export interface OwnKind { label: string; noun: string; standard: Series; maxLength: number }

export const PURCHASE_ORDER = 'PURCHASE_ORDER'
/** The GST documents: the sales documents, numbered as Rule 46 asks. */
export const GST_TYPES = ['TAX_INVOICE', 'PROFORMA', 'QUOTATION', 'CREDIT_NOTE', 'DEBIT_NOTE', 'DELIVERY_CHALLAN']

const own = (type: string, label: string, noun: string, prefix: string, yearStyle: YearStyle, separator: Series['separator'], digits: number,
             restartYearly: boolean, maxLength: number): [string, OwnKind] =>
  [type, { label, noun, maxLength, standard: { type, prefix, yearStyle, yearPosition: 'BEFORE', separator, digits, restartYearly } }]

/** The business's own kinds of document, each with the numbering it has always had (NumberingRules.OWN). */
export const OWN: Record<string, OwnKind> = Object.fromEntries([
  own(PURCHASE_ORDER, 'Purchase orders', 'purchase order', 'PO', 'CALENDAR', '-', 5, false, 30),
  own('SUPPLIER_BILL', 'Supplier bills', 'supplier bill', 'PB', 'SHORT', '/', 6, true, 30),
  own('EXPENSE', 'Expenses', 'expense', 'EXP', 'SHORT', '/', 6, true, 30),
  own('SUPPLIER_CREDIT_NOTE', 'Supplier credit notes', 'supplier credit note', 'PCN', 'SHORT', '/', 6, true, 30),
  own('GATE_ENTRY', 'Gate entries', 'gate entry', 'GE', 'SHORT', '/', 5, true, 30),
  own('GOODS_RECEIPT', 'Goods receipts', 'goods receipt', 'GRN', 'SHORT', '/', 5, true, 30),
  own('PURCHASE_RETURN', 'Returns to suppliers', 'supplier return', 'PRN', 'SHORT', '/', 5, true, 30),
  own('STOCK_TRANSFER', 'Stock transfers', 'stock transfer', 'TRF', 'SHORT', '/', 5, true, 30),
  own('MATERIAL_REQUEST', 'Material requests', 'material request', 'MRQ', 'SHORT', '/', 5, true, 30),
  own('MATERIAL_ISSUE', 'Material issues', 'material issue', 'MIS', 'SHORT', '/', 5, true, 30),
  own('MATERIAL_RETURN', 'Material returns', 'material return', 'MRN', 'SHORT', '/', 5, true, 30),
  own('STOCK_COUNT', 'Stock counts', 'stock count', 'CNT', 'SHORT', '/', 5, true, 30),
  own('WARRANTY_CLAIM', 'Warranty claims', 'warranty claim', 'WC', 'SHORT', '/', 5, true, 30),
  own('SUPPLIER_WARRANTY_CLAIM', 'Supplier warranty claims', 'supplier warranty claim', 'SWC', 'SHORT', '/', 5, true, 30),
  own('CONTRACT', 'Contracts', 'contract', 'CTR', 'CALENDAR', '/', 5, true, 30),
  own('EXPENSE_CLAIM', 'Expense claims', 'expense claim', 'EC', 'NONE', '-', 4, false, 20),
  own('SHOP_ORDER', 'Online store orders', 'online order', 'ORD', 'NONE', '-', 5, false, 20),
  own('RECURRING_INVOICE', 'Recurring invoice schedules', 'recurring invoice schedule', 'RI', 'NONE', '-', 4, false, 20),
  own('DEPRECIATION_RUN', 'Depreciation runs', 'depreciation run', 'DEP', 'NONE', '-', 4, false, 20),
])

/** Every kind of document numbered in a series: the GST documents, then the business's own (NumberingRules.TYPES). */
export const SERIES_TYPES: DocSeriesType[] = [...GST_TYPES, ...Object.keys(OWN)]
export const MAX_LENGTH = 16
/** A purchase order's longest number (its column), as before. */
export const MAX_PO_LENGTH = 30
export const MAX_PREFIX = 10
export const MAX_DIGITS = 8
export const MAX_NAME = 40
export const MAX_REASON = 300
export const MAX_SEQUENCE = 99_999_999

const GST_LABEL: Record<string, [string, string]> = {
  TAX_INVOICE: ['Tax invoices', 'tax invoice'], PROFORMA: ['Proforma invoices', 'proforma invoice'], QUOTATION: ['Quotations', 'quotation'],
  CREDIT_NOTE: ['Credit notes', 'credit note'], DEBIT_NOTE: ['Debit notes', 'debit note'], DELIVERY_CHALLAN: ['Delivery challans', 'delivery challan'],
}

/** "Tax invoices", "Goods receipts"… — a kind's name. */
export const SERIES_LABEL: Record<string, string> = Object.fromEntries(SERIES_TYPES.map(t => [t, label(t)]))

export function label(type: string): string {
  return OWN[type]?.label ?? GST_LABEL[type]?.[0] ?? 'Tax invoices'
}

/** "tax invoice", "goods receipt"… — the word for one document of the kind. */
export function noun(type: string): string {
  return OWN[type]?.noun ?? GST_LABEL[type]?.[1] ?? 'tax invoice'
}

/** "a goods receipt", "an expense claim". */
export function one(type: string): string {
  const n = noun(type)
  return ('aeiou'.includes(n.charAt(0)) ? 'an ' : 'a ') + n
}

const STANDARD_PREFIX: Record<string, string> = { PROFORMA: 'PRO', QUOTATION: 'QUO', CREDIT_NOTE: 'CN', DEBIT_NOTE: 'DN', DELIVERY_CHALLAN: 'DC' }

/** As Finvosmart has always numbered a kind: INV/26-27/000001 (PRO, QUO, CN, DN, DC), PO-2026-00001, GRN/26-27/00001… */
export function standard(type: string): Series {
  return OWN[type]?.standard ?? { type, prefix: STANDARD_PREFIX[type] ?? 'INV', yearStyle: 'SHORT', yearPosition: 'BEFORE', separator: '/', digits: 6, restartYearly: true }
}

/** Whether GST's numbering rules apply to a kind of document: to all but the business's own documents. */
export const gst = (type?: string) => !type || !OWN[type]

/** The longest number a kind of document can have: 16 characters under GST; the business's own, as their column allows. */
export const maxLength = (type?: string) => (type && OWN[type] ? OWN[type].maxLength : MAX_LENGTH)

/**
 * Who makes documents of a kind — and so sees its series and may type a number for a new one: any of these permissions
 * (an administrator always). As NumberingRules.makers.
 */
export function makers(type: string): string[] {
  switch (type) {
    case PURCHASE_ORDER: return ['PROCUREMENT_CREATE', 'PROCUREMENT_EDIT', 'PROCUREMENT_VIEW']
    case 'SUPPLIER_BILL': case 'EXPENSE': case 'SUPPLIER_CREDIT_NOTE': return ['PROCUREMENT_CREATE', 'FINANCE_CREATE']
    case 'GATE_ENTRY': return ['GATE_ENTRY', 'PROCUREMENT_RECEIVE']
    case 'GOODS_RECEIPT': case 'PURCHASE_RETURN': return ['PROCUREMENT_RECEIVE']
    case 'STOCK_TRANSFER': case 'MATERIAL_ISSUE': case 'MATERIAL_RETURN': case 'STOCK_COUNT': return ['INVENTORY_ADJUST', 'INVENTORY_ADMIN']
    case 'MATERIAL_REQUEST': return ['MATERIAL_REQUEST', 'MATERIAL_APPROVE', 'INVENTORY_ADJUST', 'INVENTORY_ADMIN']
    case 'WARRANTY_CLAIM': case 'SUPPLIER_WARRANTY_CLAIM': return ['WARRANTY_CLAIMS']
    case 'CONTRACT': return ['CONTRACT_MANAGE', 'SETTINGS_COMPANY']
    case 'EXPENSE_CLAIM': return ['EXPENSE_SUBMIT', 'EXPENSE_ADMIN']
    case 'SHOP_ORDER': return ['SHOP_MANAGE']
    case 'RECURRING_INVOICE': return ['SUBSCRIPTIONS_ADMIN']
    case 'DEPRECIATION_RUN': return ['FINANCE_APPROVE', 'FINANCE_ADMIN']
    default: return ['INVOICE_CREATE', 'INVOICE_EDIT', 'INVOICE_VIEW']
  }
}

/**
 * Who may change the number of a document of the business's own kinds once it is made (NumberingRules.changers):
 * those who manage the kind. Purchase orders and the sales documents have rules of their own.
 */
export function changers(type: string): string[] {
  switch (type) {
    case 'MATERIAL_REQUEST': return ['MATERIAL_APPROVE', 'INVENTORY_ADJUST', 'INVENTORY_ADMIN']
    case 'EXPENSE_CLAIM': return ['EXPENSE_ADMIN']
    default: return gst(type) ? [] : makers(type).filter(p => !p.endsWith('_VIEW'))
  }
}

/** Settings → Document numbering, in groups; each kind with the page it belongs to (shown when the business uses it). */
export const GROUPS: { title: string; kinds: { type: string; route: string }[] }[] = [
  // each on its own list (14 Dec 2026)
  { title: 'Sales documents (GST)', kinds: GST_TYPES.map(type => ({ type, route: ({ QUOTATION: '/quotations', PROFORMA: '/proforma-invoices',
    DELIVERY_CHALLAN: '/delivery-challans', CREDIT_NOTE: '/credit-notes', DEBIT_NOTE: '/credit-notes' } as Record<string, string>)[type] ?? '/invoicing' })) },
  { title: 'Customers', kinds: [
    { type: 'RECURRING_INVOICE', route: '/subscriptions' }, { type: 'SHOP_ORDER', route: '/online-store' },
    { type: 'WARRANTY_CLAIM', route: '/warranty' }, { type: 'CONTRACT', route: '/contracts' }] },
  { title: 'Purchases', kinds: [
    { type: PURCHASE_ORDER, route: '/procurement/orders' }, { type: 'SUPPLIER_BILL', route: '/purchases' }, { type: 'EXPENSE', route: '/purchases' },
    { type: 'SUPPLIER_CREDIT_NOTE', route: '/purchases' }, { type: 'SUPPLIER_WARRANTY_CLAIM', route: '/warranty' }] },
  { title: 'Goods in and stores', kinds: [
    { type: 'GATE_ENTRY', route: '/procurement/gate' }, { type: 'GOODS_RECEIPT', route: '/procurement/grn' },
    { type: 'PURCHASE_RETURN', route: '/procurement/returns' }, { type: 'STOCK_TRANSFER', route: '/inventory/transfers' },
    { type: 'MATERIAL_REQUEST', route: '/inventory/requests' }, { type: 'MATERIAL_ISSUE', route: '/inventory/requests' },
    { type: 'MATERIAL_RETURN', route: '/inventory/requests' }, { type: 'STOCK_COUNT', route: '/inventory/counts' }] },
  { title: 'Staff and accounts', kinds: [{ type: 'EXPENSE_CLAIM', route: '/expense-claims' }, { type: 'DEPRECIATION_RUN', route: '/assets' }] },
]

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

/** What is wrong with a document number someone types, or null — by its kind's rules (GST's when no kind is given). */
export function numberProblem(number: string, type?: string): string | null {
  if (!gst(type)) return ownNumberProblem(number, type!)
  const n = (number ?? '').trim()
  if (!n) return 'Enter the document number.'
  if (n.length > MAX_LENGTH) return `A document number can have ${MAX_LENGTH} characters at most (GST rules); this one has ${n.length}.`
  if (!/^[A-Za-z0-9/-]+$/.test(n)) return 'A document number can have letters, digits, “/” and “-” only.'
  if (!/^[A-Za-z1-9]/.test(n)) return 'A document number starts with a letter or a digit from 1 to 9 (GST e-invoice rules).'
  return null
}

/** One of the business's own documents' numbers: up to its column's length — letters, digits, "/" and "-" — starting with a letter or a digit. */
function ownNumberProblem(number: string, type: string): string | null {
  const n = (number ?? '').trim()
  const a = one(type), the = a.charAt(0).toUpperCase() + a.slice(1), max = maxLength(type)
  if (!n) return `Enter the ${noun(type)} number.`
  if (n.length > max) return `${the} number can have ${max} characters at most; this one has ${n.length}.`
  if (!/^[A-Za-z0-9/-]+$/.test(n)) return `${the} number can have letters, digits, “/” and “-” only.`
  if (!/^[A-Za-z0-9]/.test(n)) return `${the} number starts with a letter or a digit.`
  return null
}

/** What is wrong with a series' name (how it is picked when making a document), or null; no name is fine. */
export function nameProblem(name: string | null | undefined): string | null {
  const n = (name ?? '').trim()
  if (!n) return null
  if (n.length > MAX_NAME) return `Keep the series' name to ${MAX_NAME} characters.`
  if (/[\u0000-\u001f\u007f-\u009f]/.test(n)) return "A series' name can't have line breaks or tabs."
  return null
}

/** What is wrong with a reason given for changing a number, or null. */
export function reasonProblem(reason: string): string | null {
  const r = (reason ?? '').trim()
  if (r.length < 3) return 'Say why the number is changed — it is kept in the audit log.'
  if (r.length > MAX_REASON) return `Keep the reason to ${MAX_REASON} characters.`
  return null
}

/** What is wrong with a series, or null — tried with the widest running number its digits allow. */
export function seriesProblem(s: Series): string | null {
  if (!s || !SERIES_TYPES.includes(s.type)) return 'Choose a kind of document.'
  const isGst = gst(s.type)
  const p = (s.prefix ?? '').trim()
  if (p.length > MAX_PREFIX) return `The prefix can have ${MAX_PREFIX} characters at most.`
  if (!/^[A-Za-z0-9/-]*$/.test(p)) return 'The prefix can have letters, digits, “/” and “-” only.'
  if (s.yearStyle === 'CALENDAR' && isGst) return 'GST documents are numbered by the financial year — the calendar year is for your other documents.'
  if (!(s.digits >= 1 && s.digits <= MAX_DIGITS)) return `The running number has 1 to ${MAX_DIGITS} digits.`
  if (s.restartYearly && s.yearStyle === 'NONE')
    return isGst ? 'Numbers can start again each financial year only when the year is part of them — otherwise they would repeat last year\'s.'
      : 'Numbers can start again each year only when the year is part of them — otherwise they would repeat last year\'s.'
  const y = when(s.yearStyle, SAMPLE_DAY)
  const first = formatNumber(s, y, 1), widest = formatNumber(s, y, 10 ** s.digits - 1)
  if (/\/\/|--|\/-|-\//.test(first)) return `Numbers would look like ${first}, with two separators together — leave the separator out of the prefix.`
  if (widest.length > maxLength(s.type))
    return `Numbers would have up to ${widest.length} characters, like ${widest}${isGst ? ` — GST allows ${MAX_LENGTH}` : ` — ${one(s.type)} number can have ${maxLength(s.type)}`}. Shorten the prefix, write the year shorter or use fewer digits.`
  const bad = numberProblem(first, s.type)
  if (bad && isGst && first.startsWith('0')) return `Numbers would look like ${first}, starting with 0, which GST e-invoices don't allow — add a prefix or use 1 digit.`
  return bad ? `Numbers would look like ${first}: ${bad.charAt(0).toLowerCase()}${bad.slice(1)}` : null
}

/** Whether two series write numbers the same way (so their numbers would mix): compared on sample numbers, as on the server. */
export function clash(a: Series, b: Series): boolean {
  const ya = when(a.yearStyle, SAMPLE_DAY), yb = when(b.yearStyle, SAMPLE_DAY)
  return [1, 12_345].some(n => formatNumber(a, ya, n).toLowerCase() === formatNumber(b, yb, n).toLowerCase())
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
