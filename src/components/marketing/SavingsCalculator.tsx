'use client'
/*
 * FINVOSMART — India's Business Operating System
 *
 * Copyright (c) 2025-2026 Navgrow Engineering Service Pvt. Ltd.
 * CIN: U29302WB2025PTC281015
 *
 * All rights reserved. This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this file,
 * via any medium, is strictly prohibited without prior written permission.
 */

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { PLANS } from '@/lib/seo'
import { usePublicPlans } from '@/components/marketing/LivePlans'

/** The separate tools a business often pays for, each with an example monthly cost the visitor replaces with theirs. */
const TOOLS = [
  { key: 'accounts', label: 'Accounting / billing software', cost: 1500, on: true },
  { key: 'payroll', label: 'Payroll or HR app', cost: 1000, on: true, needs: 'PAYROLL_HR' },
  { key: 'crm', label: 'CRM or leads app', cost: 1200, on: true },
  { key: 'stock', label: 'Inventory or stock tool', cost: 800, on: false },
  { key: 'whatsapp', label: 'WhatsApp billing / reminders tool', cost: 600, on: false, needs: 'WHATSAPP' },
  { key: 'other', label: 'Anything else (reports, store, sheets…)', cost: 0, on: false },
] as const

type Plan = { code: string; name: string; perMonth: number; maxUsers: number | null; features: string[] }
type Tool = { key: string; label: string; cost: number; on: boolean; needs?: string }

/** The standard plans, until the server says otherwise. */
const STANDARD: Plan[] = PLANS.map((p, i) => ({
  code: p.name.toUpperCase(), name: p.name, perMonth: p.annual, maxUsers: [3, 10, 50, null][i] ?? null,
  features: i === 0 ? [] : i === 1 ? ['PAYROLL_HR', 'PROJECTS', 'ONLINE_STORE', 'WARRANTY'] : ['WHATSAPP', 'GSTR2B_CHECK', 'BANK_MATCHING', 'TDS_REGISTER', 'RECURRING_BILLING', 'PAYROLL_HR', 'PROJECTS', 'ONLINE_STORE', 'WARRANTY'],
}))

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

/**
 * What one platform could save — worked out only from the numbers the visitor enters: what they pay for separate tools
 * now, the hours their team spends typing the same thing into more than one of them, and what an hour of that time costs.
 * The plan it compares with is the smallest that fits their team and the tools they ticked, at its price billed yearly.
 * It says plainly that the time saved assumes the re-typing stops.
 */
export function SavingsCalculator() {
  const live = usePublicPlans()
  const plans: Plan[] = useMemo(() => {
    const p = live?.plans?.filter(x => x.selfServe !== false && (x.pricing ?? 'COMPANY') === 'COMPANY')
    if (!p?.length) return STANDARD
    return p.map(x => ({ code: x.code, name: x.name, perMonth: x.annualPerMonthPaise / 100, maxUsers: x.maxUsers ?? null, features: (x.features ?? []) as string[] }))
      .sort((a, b) => a.perMonth - b.perMonth)
  }, [live])
  const [tools, setTools] = useState<Tool[]>(TOOLS.map(t => ({ key: t.key, label: t.label, cost: t.cost, on: t.on, needs: 'needs' in t ? t.needs : undefined })))
  const [hours, setHours] = useState(6)
  const [rate, setRate] = useState(250)
  const [people, setPeople] = useState(8)

  const r = useMemo(() => {
    const toolCost = tools.filter(t => t.on).reduce((s, t) => s + (Number.isFinite(t.cost) ? Math.max(0, t.cost) : 0), 0)
    const monthlyHours = Math.max(0, hours) * 52 / 12
    const timeCost = monthlyHours * Math.max(0, rate)
    const needs = tools.filter(t => t.on && t.needs).map(t => t.needs!)
    const plan = plans.find(p => (p.maxUsers == null || p.maxUsers >= people) && needs.every(n => p.features.includes(n))) ?? plans[plans.length - 1]
    const now = toolCost + timeCost
    const saving = now - plan.perMonth
    return { toolCost, monthlyHours, timeCost, plan, now, saving, needs }
  }, [tools, hours, rate, people, plans])

  const num = (v: string) => { const n = Number(v.replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0 }
  return (
    <div className="calc" data-testid="savings-calculator">
      <div className="calc-inputs">
        <p className="calc-step">1 · What you pay for now, a month</p>
        <ul className="calc-tools">
          {tools.map((t, i) => (
            <li key={t.key}>
              <label className="calc-check"><input type="checkbox" checked={t.on} onChange={e => setTools(ts => ts.map((x, j) => j === i ? { ...x, on: e.target.checked } : x))} />
                <span>{t.label}</span></label>
              <span className="calc-money"><span aria-hidden>₹</span>
                <input inputMode="numeric" aria-label={`${t.label}: a month, in rupees`} value={t.cost ? String(t.cost) : ''} placeholder="0" disabled={!t.on}
                  onChange={e => setTools(ts => ts.map((x, j) => j === i ? { ...x, cost: num(e.target.value) } : x))} /></span>
            </li>
          ))}
        </ul>
        <p className="calc-step">2 · Your team&apos;s time</p>
        <div className="calc-row">
          <label htmlFor="calc-hours">Hours a week spent typing the same data into more than one tool, or matching them up</label>
          <input id="calc-hours" type="range" min={0} max={40} step={1} value={hours} onChange={e => setHours(Number(e.target.value))} />
          <output htmlFor="calc-hours">{hours} h</output>
        </div>
        <div className="calc-row">
          <label htmlFor="calc-rate">What an hour of that time costs you</label>
          <span className="calc-money"><span aria-hidden>₹</span><input id="calc-rate" inputMode="numeric" value={rate ? String(rate) : ''} placeholder="0"
            onChange={e => setRate(num(e.target.value))} /></span>
        </div>
        <div className="calc-row">
          <label htmlFor="calc-people">People who would use it</label>
          <input id="calc-people" type="number" min={1} max={500} value={people} onChange={e => setPeople(Math.max(1, Math.min(500, Math.round(num(e.target.value)) || 1)))} />
        </div>
        <p className="calc-note">The numbers to start with are an example — put in yours.</p>
      </div>

      <div className="calc-result" aria-live="polite" data-testid="savings-result">
        <p className="calc-label">Now, a month</p>
        <p className="calc-big">{inr(r.now)}</p>
        <p className="calc-small">{inr(r.toolCost)} on tools + {inr(r.timeCost)} of time ({Math.round(r.monthlyHours)} hours)</p>
        <p className="calc-label" style={{ marginTop: 18 }}>With Finvosmart {r.plan.name}</p>
        <p className="calc-big">{inr(r.plan.perMonth)}<span className="calc-per"> a month, billed yearly</span></p>
        <p className="calc-small">{r.plan.maxUsers ? `Up to ${r.plan.maxUsers} users` : 'Unlimited users'}{r.needs.includes('PAYROLL_HR') ? ', payroll and HR included' : ''}{r.needs.includes('WHATSAPP') ? ', WhatsApp sending included' : ''}, before GST</p>
        <div className="calc-saving" data-positive={String(r.saving > 0)}>
          {r.saving > 0 ? <>
            <p className="calc-label">You could keep</p>
            <p className="calc-big" data-testid="savings-amount">{inr(r.saving)}<span className="calc-per"> a month</span></p>
            <p className="calc-small">{inr(r.saving * 12)} a year, and {Math.round(r.monthlyHours)} hours a month back — if the re-typing stops.</p>
          </> : <>
            <p className="calc-label">On these numbers</p>
            <p className="calc-small">Finvosmart costs {inr(-r.saving)} a month more than you spend now — what you'd gain is everything in one place, not a lower bill.</p>
          </>}
        </div>
        <Link href="/register" className="calc-cta">Try it free for 14 days <ArrowRight size={15} aria-hidden /></Link>
        <p className="calc-note">Worked out only from what you entered, and the plan&apos;s price on our pricing page. How much time you get back depends on how you work.</p>
      </div>
    </div>
  )
}
