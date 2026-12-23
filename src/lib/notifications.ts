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
import { AlertTriangle, BadgeCheck, CalendarClock, CalendarDays, ClipboardCheck, FileCheck2, Info, IndianRupee, PackageCheck, PackageMinus, Wallet, ShieldPlus, type LucideIcon, ShieldAlert, Timer, FileSignature, Repeat, Receipt, Workflow, Magnet, ListChecks } from 'lucide-react'

/** How each kind of notification looks — the bell and the notifications page share this. */
export const NOTIFICATION_TYPES: Record<string, { label: string; color: string; bg: string; icon: LucideIcon }> = {
  APPROVAL:  { label: 'Approvals',     color: '#B45309', bg: 'rgba(217,119,6,0.12)',   icon: ClipboardCheck },
  PAYMENT:   { label: 'Payments in',   color: '#047857', bg: 'rgba(5,150,105,0.12)',   icon: IndianRupee },
  OVERDUE:   { label: 'Overdue',       color: '#B91C1C', bg: 'rgba(220,38,38,0.12)',   icon: AlertTriangle },
  DUE_SOON:  { label: 'Bills due',     color: '#C2410C', bg: 'rgba(234,88,12,0.12)',   icon: CalendarClock },
  LOW_STOCK: { label: 'Low stock',     color: '#1D4ED8', bg: 'rgba(37,99,235,0.12)',   icon: PackageMinus },
  RECEIVING: { label: 'Receiving',     color: '#0E7490', bg: 'rgba(8,145,178,0.12)',   icon: PackageCheck },
  WARRANTY:  { label: 'Warranty',      color: '#0369A1', bg: 'rgba(2,132,199,0.12)',   icon: ShieldPlus },
  // contracts near their end or notice deadline, renewed by themselves or expired (ContractService's morning round)
  CONTRACT:  { label: 'Contracts',     color: '#7C2D12', bg: 'rgba(234,88,12,0.12)',   icon: FileSignature },
  // hours to approve, and hours sent back (TimesheetService)
  TIMESHEET: { label: 'Timesheets',    color: '#1E40AF', bg: 'rgba(59,130,246,0.12)',  icon: Timer },
  // expense claims submitted, decided and reimbursed (ExpenseClaimService)
  EXPENSE:   { label: 'Expense claims', color: '#0F766E', bg: 'rgba(13,148,136,0.12)', icon: Receipt },
  // the morning's recurring invoices, and one that couldn't be made or emailed (RecurringInvoiceRunner)
  RECURRING: { label: 'Recurring invoices', color: '#A16207', bg: 'rgba(202,138,4,0.12)', icon: Repeat },
  PAYROLL:   { label: 'Payroll',       color: '#0F766E', bg: 'rgba(13,148,136,0.12)',  icon: Wallet },
  LEAVE:     { label: 'Leave',         color: '#6D28D9', bg: 'rgba(124,58,237,0.12)',  icon: CalendarDays },
  REVIEW:    { label: 'Reviews',       color: '#9D174D', bg: 'rgba(219,39,119,0.12)',  icon: FileCheck2 },
  SALES:     { label: 'Sales',         color: '#15803D', bg: 'rgba(22,163,74,0.12)',   icon: BadgeCheck },
  // bank details changed — how payment fraud starts (ChangeAlerts on the server)
  SECURITY:  { label: 'Security',      color: '#B91C1C', bg: 'rgba(220,38,38,0.12)',   icon: ShieldAlert },
  // what a person's automations tell them, and one paused (AutomationService, 22 December 2026)
  AUTOMATION: { label: 'Automations',  color: '#6D28D9', bg: 'rgba(124,58,237,0.12)', icon: Workflow },
  LEAD:       { label: 'Leads',        color: '#0369A1', bg: 'rgba(14,165,233,0.12)', icon: Magnet },
  TASK:       { label: 'Tasks',        color: '#047857', bg: 'rgba(16,185,129,0.12)', icon: ListChecks },
  SYSTEM:    { label: 'System',        color: '#4B5563', bg: 'rgba(107,114,128,0.12)', icon: Info },
}

export const notificationType = (t: string) => NOTIFICATION_TYPES[t] ?? NOTIFICATION_TYPES.SYSTEM

/**
 * The server sends times as Indian local time without a zone ("2026-10-20T14:30:00"); read them as
 * IST so "5 min ago" is right whatever time zone the browser is in.
 */
export function serverTime(iso: string): number {
  if (!iso) return NaN
  const zoned = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso) || !iso.includes('T')
  return new Date(zoned ? iso : iso + '+05:30').getTime()
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", then the date. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const t = serverTime(iso)
  if (Number.isNaN(t)) return ''
  const s = Math.max(0, (now - t) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  const days = Math.floor(s / 86400)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined })
}

/** Today / Yesterday / Earlier this week / Older — headings for the notifications page. */
export function dayGroup(iso: string, now: Date = new Date()): string {
  const d = new Date(serverTime(iso))
  if (Number.isNaN(d.getTime())) return 'Older'
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(now) - start(d)) / 86400000)
  if (diff <= 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff < 7) return 'Earlier this week'
  return 'Older'
}

/** Only links inside the app are followed (a notice never sends anyone off-site). */
export const safeLink = (link?: string | null) => (link && link.startsWith('/') && !link.startsWith('//') ? link : null)
