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

import type { BillingFrequency, ContractStatus, ContractType, DocumentLabel, PartyType } from '@/types/contracts'

export const CONTRACT_TONE: Record<ContractStatus, [string, string]> = {
  DRAFT: ['#475569', 'rgba(100,116,139,0.13)'],
  UNDER_REVIEW: ['#1d4ed8', 'rgba(37,99,235,0.11)'],
  ACTIVE: ['#15803d', 'rgba(5,150,105,0.12)'],
  EXPIRED: ['#b91c1c', 'rgba(220,38,38,0.10)'],
  TERMINATED: ['#9f1239', 'rgba(225,29,72,0.09)'],
  RENEWED: ['#6d28d9', 'rgba(124,58,237,0.11)'],
}

export function ContractChip({ status, label }: { status: ContractStatus; label: string }) {
  const [c, bg] = CONTRACT_TONE[status] ?? CONTRACT_TONE.DRAFT
  return <span className="badge" style={{ color: c, background: bg }} data-testid="contract-status">{label}</span>
}

export const TYPES: { value: ContractType; label: string }[] = [
  { value: 'SERVICE_AGREEMENT', label: 'Service agreement' }, { value: 'MAINTENANCE_AMC', label: 'Maintenance (AMC)' },
  { value: 'PURCHASE_AGREEMENT', label: 'Purchase agreement' }, { value: 'LEASE', label: 'Lease / rent' }, { value: 'EMPLOYMENT', label: 'Employment' },
  { value: 'NDA', label: 'Non-disclosure (NDA)' }, { value: 'FRANCHISE', label: 'Franchise' }, { value: 'PARTNERSHIP', label: 'Partnership' },
  { value: 'LOAN', label: 'Loan' }, { value: 'OTHER', label: 'Other' },
]

export const PARTIES: { value: PartyType; label: string }[] = [
  { value: 'CUSTOMER', label: 'A customer' }, { value: 'VENDOR', label: 'A supplier' }, { value: 'EMPLOYEE', label: 'A member of staff' }, { value: 'OTHER', label: 'Someone else' },
]

export const PARTY_WORD: Record<PartyType, string> = { CUSTOMER: 'Customer', VENDOR: 'Supplier', EMPLOYEE: 'Staff', OTHER: 'Other party' }

export const FREQUENCIES: { value: BillingFrequency | ''; label: string }[] = [
  { value: '', label: 'Not billed on a plan' }, { value: 'ONE_TIME', label: 'Once, at the start' }, { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' }, { value: 'HALF_YEARLY', label: 'Half-yearly' }, { value: 'YEARLY', label: 'Yearly' },
]

export const LABELS: { value: DocumentLabel; label: string }[] = [
  { value: 'SIGNED', label: 'Signed copy' }, { value: 'DRAFT', label: 'Draft' }, { value: 'AMENDMENT', label: 'Amendment' }, { value: 'OTHER', label: 'Other paper' },
]

/** How long until the end, in words, with its colour. */
export function daysLeftText(days?: number | null, status?: ContractStatus): { text: string; color: string } | null {
  if (days == null || (status !== 'ACTIVE' && status !== 'UNDER_REVIEW' && status !== 'DRAFT')) return null
  if (days < 0) return { text: `ended ${-days} ${days === -1 ? 'day' : 'days'} ago`, color: '#b91c1c' }
  if (days === 0) return { text: 'ends today', color: '#b91c1c' }
  if (days <= 30) return { text: `${days} ${days === 1 ? 'day' : 'days'} left`, color: '#b91c1c' }
  if (days <= 90) return { text: `${days} days left`, color: '#b45309' }
  return { text: `${days} days left`, color: 'var(--text-muted)' }
}

/** A money value in the contract's currency (rupees in the Indian way). */
export function money(v?: number | null, currency = 'INR') {
  if (v == null) return '—'
  const n = Number(v)
  if (currency === 'INR') return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })
  return `${currency} ${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

/** The end of a term as long again from a new start (months when the term is whole months, else days) — as the server renews. */
export function sameTermEnd(start: string, end: string, newStart: string): string {
  const s = new Date(start + 'T00:00:00'), e = new Date(end + 'T00:00:00'), ns = new Date(newStart + 'T00:00:00')
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const plusMonths = (d: Date, m: number) => {
    const t = new Date(d.getFullYear(), d.getMonth() + m, 1)
    const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
    return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), last))
  }
  const after = new Date(e); after.setDate(after.getDate() + 1)
  let months = (after.getFullYear() - s.getFullYear()) * 12 + (after.getMonth() - s.getMonth())
  if (after.getDate() < s.getDate()) months -= 1
  if (months >= 1) {
    const back = plusMonths(s, months); back.setDate(back.getDate() - 1)
    if (iso(back) === end) { const r = plusMonths(ns, months); r.setDate(r.getDate() - 1); return iso(r) }
  }
  const days = Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1
  const r = new Date(ns); r.setDate(r.getDate() + Math.max(1, days) - 1)
  return iso(r)
}
