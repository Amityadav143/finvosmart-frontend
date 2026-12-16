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

/**
 * The plans bought online as the server starts with them (PlanRules.PLANS), for the sign-up page's "Subscribe now" when
 * the server's own list — the plans kept in the console, GET /public/plans — can't be had. Rupees a month, before GST:
 * billed monthly, and a month when billed yearly. A test keeps these the server's built-in plans (T507).
 */
export const SELF_SERVE_PLANS = [
  { code: 'ESSENTIALS', name: 'Essentials', monthly: 299, annualPerMonth: 249, users: 'Up to 3 users, one branch', maxUsers: 3 },
  { code: 'STARTER', name: 'Starter', monthly: 899, annualPerMonth: 749, users: 'Up to 10 users, one branch', maxUsers: 10 },
  { code: 'GROWTH', name: 'Growth', monthly: 2399, annualPerMonth: 1999, users: 'Up to 50 users, any branches', maxUsers: 50 },
] as const

/** A plan bought online, as the sign-up shows it: paise a month before GST — for the company, or for each user on a per-user plan. */
export interface WebPlan { code: string; name: string; monthlyPaise: number; annualPerMonthPaise: number; users: string; perUser: boolean }

/** A plan's code (the console may add plans, so any code the server offers). */
export type SelfServePlan = string
export type BillingCycle = 'MONTHLY' | 'ANNUAL'
export const GST_PERCENT = 18
/** The free trial's days (PlanRules.TRIAL_DAYS; GET /public/plans says it too). 7 until December 2026. */
export const TRIAL_DAYS = 14

/** The built-in plans, as WebPlans. */
export const FALLBACK_PLANS: WebPlan[] = SELF_SERVE_PLANS.map(p => ({
  code: p.code, name: p.name, monthlyPaise: p.monthly * 100, annualPerMonthPaise: p.annualPerMonth * 100, users: p.users, perUser: false,
}))

/** Who a plan is for: "Up to 10 users, one branch", "Priced for each user (up to 200), any branches". */
export function usersLine(o: { pricing?: string | null; maxUsers?: number | null; maxBranches?: number | null }): string {
  const users = o.pricing === 'USER' ? `Priced for each user${o.maxUsers != null ? ` (up to ${o.maxUsers})` : ''}`
    : o.maxUsers == null ? 'Any number of users' : `Up to ${o.maxUsers} users`
  if (o.maxBranches === undefined) return users
  return `${users}, ${o.maxBranches == null ? 'any branches' : o.maxBranches === 1 ? 'one branch' : `up to ${o.maxBranches} branches`}`
}

/** The server's plans (GET /public/plans) as the sign-up shows them: those bought online, in the server's order. */
export function webPlans(offers: ReadonlyArray<{ code: string; name: string; selfServe: boolean; monthlyPaise: number; annualPerMonthPaise: number;
                                                 pricing?: string | null; maxUsers?: number | null; maxBranches?: number | null }>): WebPlan[] {
  return offers.filter(o => o.selfServe).map(o => ({
    code: o.code, name: o.name, monthlyPaise: o.monthlyPaise, annualPerMonthPaise: o.annualPerMonthPaise, users: usersLine(o), perUser: o.pricing === 'USER',
  }))
}

/** A plan code from a link (?plan=growth) that is one of the plans, or null. */
export function planFrom(s: string | null | undefined, plans: ReadonlyArray<{ code: string }> = FALLBACK_PLANS): SelfServePlan | null {
  const c = (s ?? '').trim().toUpperCase()
  return plans.find(p => p.code === c)?.code ?? null
}

/** A billing cycle from a link (?cycle=monthly), yearly unless it says monthly. */
export function cycleFrom(s: string | null | undefined): BillingCycle {
  return (s ?? '').trim().toUpperCase() === 'MONTHLY' ? 'MONTHLY' : 'ANNUAL'
}

/** "₹1,999", "₹499.50" — whole rupees without paise. */
export function inr(paise: number): string {
  const r = paise / 100
  return '₹' + (paise % 100 === 0 ? r.toLocaleString('en-IN') : r.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
}

/**
 * "₹1,999 a month, billed yearly (₹23,988 a year) + 18% GST"; on a per-user plan "₹399 a user a month, billed yearly
 * (₹4,788 a user a year — ₹23,940 for 5 users) + 18% GST".
 */
export function priceLine(p: WebPlan, cycle: BillingCycle, users = 1): string {
  const each = p.perUser ? ' a user' : ''
  const year = p.annualPerMonthPaise * 12
  const many = p.perUser && users > 1 ? ` — ${inr((cycle === 'ANNUAL' ? year : p.monthlyPaise) * users)} for ${users} users` : ''
  return cycle === 'ANNUAL'
    ? `${inr(p.annualPerMonthPaise)}${each} a month, billed yearly (${inr(year)}${each} a year${many}) + ${GST_PERCENT}% GST`
    : `${inr(p.monthlyPaise)}${each} a month, billed monthly${many} + ${GST_PERCENT}% GST`
}

/**
 * What billing yearly saves on a plan, in whole per cent rounded down — 16 for ₹249 a month billed yearly against ₹299
 * billed monthly; 0 when it saves nothing. The console sets each plan's two prices, so the saving is worked out, never assumed.
 */
export function yearlySaving(p: { monthlyPaise: number; annualPerMonthPaise: number }): number {
  if (!(p.monthlyPaise > 0) || !(p.annualPerMonthPaise >= 0) || p.annualPerMonthPaise >= p.monthlyPaise) return 0
  return Math.floor((1 - p.annualPerMonthPaise / p.monthlyPaise) * 100 + 1e-9)
}

/** For the "Yearly" choice over several plans: "save 16%", "save up to 20%" when the plans save differently, "" when none saves. */
export function yearlySavingLabel(plans: { monthlyPaise: number; annualPerMonthPaise: number }[]): string {
  const s = plans.map(yearlySaving).filter(x => x > 0)
  if (!s.length) return ''
  const lo = Math.min(...s), hi = Math.max(...s)
  return lo === hi ? `save ${hi}%` : `save up to ${hi}%`
}

/**
 * Where a new company pays for the plan it chose at sign-up: Settings → Subscription opens Razorpay for it — with the
 * discount code it was given (checked there by the server) and, on a per-user plan, the users to pay for.
 */
export function checkoutHref(code: SelfServePlan, cycle: BillingCycle, more: { discount?: string | null; users?: number | null } = {}): string {
  const extra = (more.discount ? `&code=${encodeURIComponent(more.discount)}` : '') + (more.users && more.users > 1 ? `&users=${more.users}` : '')
  return `/settings/subscription?plan=${code}&cycle=${cycle}&checkout=1` + extra
}
