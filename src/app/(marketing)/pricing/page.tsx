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

import Link from 'next/link'
import { CheckCircle, X, ArrowRight, Clock } from 'lucide-react'
import { SoonBadge } from '@/components/marketing/SoonBadge'
import { LiveLimit, LivePer, LivePrice, LiveShown, LiveUsers, MorePlans } from '@/components/marketing/LivePlans'
import { PlanActions } from '@/components/marketing/PlanActions'

/** A plan feature that is still being built starts with this marker: shown with "Coming soon", never as included. */
const SOON = 'SOON:'

const PLANS = [
  {
    code: 'ESSENTIALS', name: 'Essentials', monthly: '299', annual: '249',
    users: 'Up to 3 users', branches: '1 branch', featured: false,
    blurb: 'For one person or a small team: billing, GST, stock and accounts.',
    cta: 'Start Free Trial', ctaHref: '/register?plan=essentials',
    feats: [
      'Core ERP modules (Dashboard, Finance, Invoicing)',
      'India GST auto-calculation on all invoices',
      'GST returns — GSTR-1 and GSTR-3B files from your books',
      'CRM — leads on a drag-and-drop pipeline with your own stages, and customers',
      'Lead capture — website form & QR, IndiaMART, JustDial, Google & Facebook/Instagram lead ads, WhatsApp, email and Excel',
      'Team tasks — a board of to do, doing and done, with morning reminders',
      'Procurement — purchase orders, suppliers, supplier bills',
      'Purchase store — gate entry, goods receipts (GRN) with inspection, returns, bills matched and held when they don’t, supplier rating',
      'Fixed assets — the register, depreciation and sales posted to your books',
      'Inventory — stock that moves with invoices and bills, low-stock reorders',
      'Godowns — stock by location, transfers, material issue and stock counts',
      'Counter billing (POS) — barcode scanning, cash, UPI and card, shift close',
      'Supplier invoices read into bills — PDF, e-invoice QR code or photo',
      '13-week cash-flow forecast from your books',
      'Ask Finvosmart — the AI assistant, answering from your own figures once you allow it',
      'Email & WhatsApp support, in English or Hindi',
      'One place of business (1 branch)',
    ],
  },
  {
    code: 'STARTER', name: 'Starter', monthly: '899', annual: '749',
    users: 'Up to 10 users', branches: '1 branch', featured: false,
    blurb: 'For a shop, a trader or a small office with staff to pay.',
    cta: 'Start Free Trial', ctaHref: '/register?plan=starter',
    feats: [
      'Everything in Essentials, for up to 10 users',
      'HRMS — Employees, Attendance, Leave, Payroll',
      'Payroll — PF, ESI, professional tax and TDS on salary, payslips, bank and ECR files',
      'Hiring, reviews and My Portal for every employee',
      'Expense claims — staff spends with receipts, approved and reimbursed, posted to your books',
      'Projects, timesheets, contracts and tenders',
      'Online store — your own store link, pickup and delivery orders',
      'Warranty claims — from customers, passed on to the supplier, with challans and credit notes',
      'One place of business (1 branch)',
    ],
  },
  {
    code: 'GROWTH', name: 'Growth', monthly: '2,399', annual: '1,999',
    users: 'Up to 50 users', branches: 'Multi-branch', featured: true,
    blurb: 'For a growing business with several branches.',
    cta: 'Start Free Trial', ctaHref: '/register?plan=growth',
    feats: [
      'Everything in Starter, for up to 50 users',
      'WhatsApp — invoices and payment reminders with a pay link',
      'GST credit check — upload GSTR-2B, match it with your bills',
      'Bank payment matching — any bank’s statement',
      'TDS register — the TDS on supplier bills, by section',
      'Recurring invoices — raised, issued or emailed on a schedule',
      'Branches, as many as you have — each shop or office with its people, its invoices and its sales',
      'Priority support (4hr response)',
      SOON + 'A separate GST registration for each branch in another state',
      SOON + 'Employee wellness insights',
      SOON + 'Client self-service portal',
      SOON + 'Demand forecasting',
    ],
  },
  {
    code: 'ENTERPRISE', name: 'Enterprise', monthly: '5,999', annual: '4,999',
    users: 'Unlimited users', branches: 'Unlimited branches', featured: false,
    blurb: 'For larger teams, own branding or your own servers.',
    cta: 'Contact Sales', ctaHref: '/contact',
    feats: [
      'Everything in Growth',
      'All modules (full suite)',
      'White-labelling & custom domain',
      'Dedicated Account Manager',
      'SLA guarantee (99.9% uptime)',
      'Source code delivery option',
      'On-premise / self-hosted deployment',
      'Custom integration support',
      SOON + 'BharatVoice — commands in Indian languages',
      SOON + 'Aadhaar eSign',
      SOON + 'Event-triggered automation rules',
      SOON + 'Custom approval workflows',
    ],
  },
]

/** What every plan includes as service, the free trial too (leads.calc.ServiceRequestRules; the app's Free setup help). */
const SERVICE = [
  { title: 'We import your data, free', text: 'Customers, suppliers, items and stock, opening balances, unpaid invoices and bills — from Excel or what your current software exports.' },
  { title: 'A setup call, from the next working day', text: 'Book the day and time that suit you; we set Finvosmart up with you, from your GSTIN to your first invoice.' },
  { title: 'WhatsApp support', text: 'Message our team in working hours — or write to us by email.' },
  { title: 'In English or Hindi', text: 'The setup call, support and the AI assistant, in the language you work in.' },
]

type Col = 'essentials' | 'starter' | 'growth' | 'enterprise'
const COLS: Col[] = ['essentials', 'starter', 'growth', 'enterprise']
const HEADS = ['Essentials', 'Starter', 'Growth', 'Enterprise']
const all = { essentials: true, starter: true, growth: true, enterprise: true }
const fromStarter = { essentials: false, starter: true, growth: true, enterprise: true }
const fromGrowth = { essentials: false, starter: false, growth: true, enterprise: true }
const enterpriseOnly = { essentials: false, starter: false, growth: false, enterprise: true }

const COMPARE_ROWS: ({ feature: string; soon?: boolean } & Record<Col, string | boolean>)[] = [
  { feature: 'Users',             essentials: '3',  starter: '10', growth: '50',        enterprise: 'Unlimited' },
  { feature: 'Branches',          essentials: '1',  starter: '1',  growth: 'Unlimited', enterprise: 'Unlimited' },
  { feature: 'GST invoices, quotations & credit notes', ...all },
  { feature: 'GSTR-1 & GSTR-3B files', ...all },
  { feature: 'Accounts, Trial Balance, P&L & Balance Sheet', ...all },
  { feature: 'Purchases, gate entry & goods receipts', ...all },
  { feature: 'Inventory, godowns & stock counts', ...all },
  { feature: 'Counter billing (POS)', ...all },
  { feature: 'CRM — leads pipeline & customers', ...all },
  { feature: 'Lead capture — website, IndiaMART, JustDial, ads, WhatsApp & email', ...all },
  { feature: 'Team tasks board', ...all },
  { feature: 'Fixed assets & depreciation', ...all },
  { feature: 'Supplier invoices read (PDF, QR, photo)', ...all },
  { feature: '13-week cash-flow forecast', ...all },
  { feature: 'AI assistant (Ask Finvosmart)', ...all },
  { feature: 'Payroll with PF, ESI & payslips', ...fromStarter },
  { feature: 'HR — attendance, leave, hiring & My Portal', ...fromStarter },
  { feature: 'Expense claims', ...fromStarter },
  { feature: 'Projects, timesheets & contracts', ...fromStarter },
  { feature: 'Online store', ...fromStarter },
  { feature: 'Warranty claims', ...fromStarter },
  { feature: 'WhatsApp invoices & reminders', ...fromGrowth },
  { feature: 'GST credit check (GSTR-2B)', ...fromGrowth },
  { feature: 'Bank payment matching', ...fromGrowth },
  { feature: 'TDS register', ...fromGrowth },
  { feature: 'Recurring invoices', ...fromGrowth },
  { feature: 'White-labelling', ...enterpriseOnly },
  { feature: 'Wellness insights', soon: true, ...fromGrowth },
  { feature: 'BharatVoice', soon: true, ...enterpriseOnly },
  { feature: 'Aadhaar eSign', soon: true, ...enterpriseOnly },
  { feature: 'Event-triggered automation rules', soon: true, ...enterpriseOnly },
  { feature: 'Automations — reminders and alerts on a schedule', ...all },
  { feature: 'SLA guarantee', ...enterpriseOnly },
  { feature: 'Free data import by our team', ...all },
  { feature: 'Free setup call', ...all },
  { feature: 'Support in English & Hindi', ...all },
  { feature: 'Support', essentials: 'Email & WhatsApp', starter: 'Email & WhatsApp', growth: 'Priority (4hr)', enterprise: 'Dedicated AM' },
]

function Cell({ val }: { val: string | boolean }) {
  if (val === true)  return <CheckCircle size={16} color="var(--ok-text)" role="img" aria-label="Included" />
  if (val === false) return <X size={15} color="var(--text-muted)" role="img" aria-label="Not included" />
  return <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{val}</span>
}

// Server component: both prices are in the HTML; two radio buttons and CSS (globals.css,
// .billing-toggle) switch between them, so the switch works without JavaScript. In the browser the prices, users and
// branches become the server's — the plans kept in the console — and plans added there follow the standard ones
// (components/marketing/LivePlans).
export default function PricingPage() {
  return (
    <div style={{ background: 'var(--bg-base)', paddingTop: '88px' }}>
      <input type="radio" name="pricing-billing" id="billing-monthly" className="billing-radio" />
      <input type="radio" name="pricing-billing" id="billing-annual" className="billing-radio" defaultChecked />

      {/* Hero */}
      <section style={{ padding: '72px 0 56px', textAlign: 'center', borderBottom: '1px solid var(--border)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.12em', color: 'var(--gold)', textTransform: 'uppercase', marginBottom: '16px' }}>
            <span style={{ width: '28px', height: '2px', background: 'var(--gold)', display: 'inline-block' }} />
            Transparent Pricing
          </div>
          <h1 style={{ fontFamily: "'Instrument Serif', serif", fontWeight: 400, fontSize: 'clamp(30px, 5vw, 52px)', color: 'var(--text-primary)', marginBottom: '16px', lineHeight: 1.15 }}>
            Finvosmart pricing: simple plans, no surprises
          </h1>
          <p style={{ fontSize: '17px', color: 'var(--text-secondary)', maxWidth: '520px', margin: '0 auto 32px', lineHeight: 1.7 }}>
            All plans include full source of truth, unlimited transaction history, and India compliance built in.
          </p>
          <p data-testid="pricing-trial-terms" style={{ fontSize: '14px', color: 'var(--text-muted)', maxWidth: '560px', margin: '-18px auto 28px', lineHeight: 1.6 }}>
            Every plan starts with a 14-day free trial, no card needed: make and see everything. Downloading, printing and sending documents
            come with a plan — subscribe during the trial and its free days are kept.
          </p>

          {/* Monthly / annual switch (radio buttons above + CSS) */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div className="billing-toggle" role="group" aria-label="Show prices billed">
              <label htmlFor="billing-monthly">Monthly</label>
              <label htmlFor="billing-annual">Annual</label>
            </div>
            <span style={{ padding: '3px 10px', borderRadius: '20px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', fontSize: '12px', color: 'var(--ok-text)', fontWeight: 600 }} data-testid="pricing-saving">Two months free with annual billing</span>
          </div>
        </div>
      </section>

      {/* Cards */}
      <section style={{ padding: '64px 0', background: 'var(--bg-base)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px' }}>
          <div className="auto-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '20px', alignItems: 'start' }}>
            {PLANS.map(p => (
              <LiveShown key={p.code} code={p.code}>
              <div data-plan={p.code} style={{
                background: 'var(--bg-card)', border: p.featured ? '2px solid var(--gold)' : '1px solid var(--border)',
                borderRadius: '20px', padding: '28px 24px', position: 'relative',
                transform: p.featured ? 'scale(1.02)' : 'none',
                boxShadow: p.featured ? 'var(--shadow-gold)' : 'var(--shadow-card)',
              }}>
                {p.featured && (
                  <div style={{ position: 'absolute', top: '-15px', left: '50%', transform: 'translateX(-50%)', padding: '5px 20px', borderRadius: '20px', background: 'var(--btn-primary-bg)', color: 'var(--text-on-gold)', fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap' }}>RECOMMENDED</div>
                )}
                <h2 style={{ fontFamily: "'Instrument Serif', serif", fontWeight: 400, fontSize: '22px', color: p.featured ? 'var(--gold)' : 'var(--text-primary)', marginBottom: '4px' }}>{p.name}</h2>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px' }}><LiveUsers code={p.code} fallback={`${p.users} · ${p.branches}`} /></div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '18px', minHeight: '38px' }}>{p.blurb}</div>
                <div style={{ marginBottom: '4px' }}>
                  <span style={{ fontFamily: "'Instrument Serif', serif", fontSize: '40px', color: p.featured ? 'var(--gold)' : 'var(--text-primary)' }}>
                    <LivePrice code={p.code} annual={p.annual} monthly={p.monthly} />
                  </span>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)', marginLeft: '4px' }}><LivePer code={p.code} text="/month" /></span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '24px' }}>
                  + 18% GST · <span className="price-annual">billed annually</span><span className="price-monthly">billed monthly</span>
                </div>
                <div style={{ height: '1px', background: 'var(--border)', marginBottom: '24px' }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '11px', marginBottom: '28px' }}>
                  {p.feats.map(f => {
                    const soon = f.startsWith(SOON)
                    return (
                      <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '9px', fontSize: '13.5px', color: soon ? 'var(--text-muted)' : 'var(--text-secondary)' }}>
                        {soon ? <Clock size={15} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: '2px' }} aria-hidden />
                              : <CheckCircle size={15} style={{ color: 'var(--ok-text)', flexShrink: 0, marginTop: '2px' }} aria-hidden />}
                        <span>{soon ? f.slice(SOON.length) : f}{soon && <SoonBadge style={{ marginLeft: '6px' }} />}</span>
                      </div>
                    )
                  })}
                </div>
                {p.ctaHref.startsWith('/register?plan=') ? (
                  // the free trial and "subscribe now" — or, for someone already signed in, Razorpay on their Subscription page
                  <PlanActions code={p.code} cta={p.cta} featured={p.featured} />
                ) : (
                  <Link href={p.ctaHref} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    padding: '13px', borderRadius: '10px', textDecoration: 'none',
                    fontWeight: 600, fontSize: '15px', transition: 'opacity 0.2s',
                    background: p.featured ? 'var(--btn-primary-bg)' : 'var(--bg-surface)',
                    color: p.featured ? 'var(--text-on-gold)' : 'var(--text-primary)',
                    border: p.featured ? 'none' : '1px solid var(--border-strong)',
                  }}>{p.cta} <ArrowRight size={15} /></Link>
                )}
              </div>
              </LiveShown>
            ))}
            <MorePlans known={PLANS.map(p => p.code)} />
          </div>

          {/* Service on every plan */}
          <div data-testid="pricing-service" style={{ marginTop: '48px', padding: '28px 32px', background: 'var(--gold-muted)', border: '1px solid var(--gold)', borderRadius: '16px' }}>
            <h2 style={{ fontFamily: "'Instrument Serif', serif", fontWeight: 400, fontSize: '24px', color: 'var(--text-primary)', marginBottom: '6px' }}>Included with every plan — the free trial too</h2>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '20px' }}>You don’t move your business alone.</p>
            <div className="auto-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '18px' }}>
              {SERVICE.map(x => (
                <div key={x.title}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                    <CheckCircle size={16} style={{ color: 'var(--ok-text)', flexShrink: 0, marginTop: '2px' }} aria-hidden />{x.title}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>{x.text}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Add-ons */}
          <div style={{ marginTop: '56px', padding: '28px 32px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px' }}>
            <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '20px' }}>Add-ons — Available on All Plans</div>
            <div className="auto-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '20px' }}>
              {[['Extra Branch','₹499/mo','Additional GST branch registration and data isolation'],['Custom Integration','₹5,000/mo','API integration with third-party tools or legacy systems'],['Team Training','₹15,000 one-time','Video training for up to 20 users, and your workflows set up with you (the data import is free on every plan)']].map(([n,p,d]) => (
                <div key={n} style={{ padding: '16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '12px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>{n}</div>
                  <div style={{ fontFamily: "'Instrument Serif', serif", fontSize: '18px', color: 'var(--gold)', marginBottom: '6px' }}>{p}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{d}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Comparison table */}
      <section style={{ padding: '0 0 80px', background: 'var(--bg-base)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px' }}>
          <h2 style={{ fontFamily: "'Instrument Serif', serif", fontWeight: 400, fontSize: '28px', color: 'var(--text-primary)', textAlign: 'center', marginBottom: '36px' }}>Full feature comparison</h2>
          {/* on a phone it scrolls sideways: reachable with the keyboard, named for screen readers */}
          <div style={{ border: '1px solid var(--border)', borderRadius: '16px', overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Plans compared, feature by feature">
            <table className="keep-table" style={{ width: '100%', minWidth: '700px', borderCollapse: 'collapse' }}>
              <caption className="sr-only">Plans compared, feature by feature</caption>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '14px 20px', textAlign: 'left', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', background: 'var(--bg-card)' }}>Feature</th>
                  {HEADS.map((h,i) => (
                    <th key={h} scope="col" style={{ padding: '14px 16px', textAlign: 'center', fontSize: '13px', fontWeight: 700, color: i===2 ? 'var(--gold)' : 'var(--text-primary)', background: i===2 ? 'var(--gold-muted)' : 'var(--bg-card)', width: '150px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row, i) => (
                  <tr key={row.feature} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'var(--bg-card)' : 'var(--bg-surface)' }}>
                    <th scope="row" style={{ padding: '11px 20px', fontSize: '13.5px', fontWeight: 400, textAlign: 'left', color: 'var(--text-secondary)' }}>{row.feature}{row.soon && <SoonBadge style={{ marginLeft: '8px' }} />}</th>
                    {COLS.map(k => (
                      <td key={k} style={{ padding: '11px 16px', textAlign: 'center', background: k==='growth' ? 'rgba(233,196,106,0.03)' : undefined }}>
                        <div style={{ display: 'flex', justifyContent: 'center' }}>{(row.feature === 'Users' || row.feature === 'Branches') && typeof row[k] === 'string'
                          ? <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}><LiveLimit code={k.toUpperCase()} kind={row.feature === 'Users' ? 'users' : 'branches'} fallback={row[k] as string} /></span>
                          : <Cell val={row[k]} />}</div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}
