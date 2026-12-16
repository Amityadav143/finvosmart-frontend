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
import type { InvoiceType } from '@/types'

/**
 * The lists of sales documents: each kind of document in a list of its own — invoices (and those carried over from
 * before), quotations, proforma invoices, delivery challans, credit and debit notes — each with its own "New" button.
 * A document's page goes back to its list.
 */
export type SalesListKey = 'invoices' | 'quotations' | 'proforma' | 'challans' | 'notes'

export interface SalesList {
  key: SalesListKey
  href: string
  title: string
  /** the kinds of document it lists */
  types: InvoiceType[]
  /** the kinds a new one can be, the main one first */
  makes: { type: InvoiceType; label: string }[]
  blurb: string
  search: string
  empty: { title: string; description: string; action: string }
  /** the statuses it can be filtered by */
  statuses: string[]
}

export const SALES_LISTS: Record<SalesListKey, SalesList> = {
  invoices: {
    key: 'invoices', href: '/invoicing', title: 'Invoices', types: ['TAX_INVOICE', 'OPENING_BALANCE'],
    makes: [{ type: 'TAX_INVOICE', label: 'New invoice' }],
    blurb: 'Your GST tax invoices — send them, track who has paid, and remind who hasn\'t',
    search: 'Customer or invoice number…',
    empty: {
      title: 'No invoices yet',
      description: 'A GST invoice takes a minute: the tax splits itself into CGST and SGST or IGST, and your customer gets a pay-online link and a UPI QR code.',
      action: 'Create your first invoice',
    },
    statuses: ['DRAFT', 'SENT', 'VIEWED', 'PARTIAL', 'PAID', 'OVERDUE', 'CANCELLED'],
  },
  quotations: {
    key: 'quotations', href: '/quotations', title: 'Quotations', types: ['QUOTATION'],
    makes: [{ type: 'QUOTATION', label: 'New quotation' }],
    blurb: 'Quotations with the same GST maths as your invoices — the customer can accept one from its link, and it becomes an invoice in a click',
    search: 'Customer or quotation number…',
    empty: {
      title: 'No quotations yet',
      description: 'Send a quotation with the same GST maths as your invoices. Your customer can accept it from its link; then open it and choose Convert to invoice.',
      action: 'Create a quotation',
    },
    statuses: ['DRAFT', 'SENT', 'VIEWED', 'CANCELLED'],
  },
  proforma: {
    key: 'proforma', href: '/proforma-invoices', title: 'Proforma invoices', types: ['PROFORMA'],
    makes: [{ type: 'PROFORMA', label: 'New proforma invoice' }],
    blurb: 'Proforma invoices to ask for an advance or confirm an order before the tax invoice — not counted in GST returns',
    search: 'Customer or proforma number…',
    empty: {
      title: 'No proforma invoices yet',
      description: 'A proforma invoice shows the customer what the tax invoice will say — to ask for an advance or get an order confirmed. Turn it into the tax invoice when the goods go.',
      action: 'Create a proforma invoice',
    },
    statuses: ['DRAFT', 'SENT', 'VIEWED', 'CANCELLED'],
  },
  challans: {
    key: 'challans', href: '/delivery-challans', title: 'Delivery challans', types: ['DELIVERY_CHALLAN'],
    makes: [{ type: 'DELIVERY_CHALLAN', label: 'New delivery challan' }],
    blurb: 'Goods sent without a tax invoice — on approval, for job work, or ahead of the invoice — and which of them are still to be invoiced',
    search: 'Customer or challan number…',
    empty: {
      title: 'No delivery challans yet',
      description: 'A delivery challan goes with goods that leave without a tax invoice (Rule 55). Make the invoice from it later: the stock goes out when that invoice is issued.',
      action: 'Create a delivery challan',
    },
    statuses: ['DRAFT', 'SENT', 'CANCELLED'],
  },
  notes: {
    key: 'notes', href: '/credit-notes', title: 'Credit & debit notes', types: ['CREDIT_NOTE', 'DEBIT_NOTE'],
    makes: [{ type: 'CREDIT_NOTE', label: 'New credit note' }, { type: 'DEBIT_NOTE', label: 'New debit note' }],
    blurb: 'Credit notes for returns, discounts and corrections, and debit notes for amounts charged short — a credit note then settles an invoice or is refunded',
    search: 'Customer or note number…',
    empty: {
      title: 'No credit or debit notes yet',
      description: 'Choose New credit note (or New debit note), the customer and the lines to correct — the GST is reversed or added as the law asks, and the customer\'s balance follows. A credit note then settles one of their invoices (Use on an invoice), or is refunded.',
      action: 'Create a credit note',
    },
    statuses: ['DRAFT', 'SENT', 'PARTIAL', 'PAID', 'OVERDUE', 'CANCELLED'],
  },
}

/** The list a kind of document is kept in (an invoice's page goes back to it). */
export function listOf(type?: string | null): SalesList {
  return Object.values(SALES_LISTS).find(l => (l.types as string[]).includes(type ?? '')) ?? SALES_LISTS.invoices
}
