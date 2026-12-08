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

import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import Link from 'next/link'
import { daysFrom, isDay, msmeCoveredSupplier, msmeLateInterest, msmePayByDay } from '@/lib/msme'

/*
 * The MSME payment calculator (the website's free tool): the last day to pay a micro or small supplier under the
 * MSMED Act, and the interest for paying late — worked out in the browser (lib/msme.ts), nothing sent anywhere.
 */

const card: CSSProperties = { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '24px' }
const label: CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', margin: '18px 0 8px' }
const field: CSSProperties = {
  width: '100%', height: '46px', padding: '0 14px', fontSize: '16px', fontWeight: 600, borderRadius: '10px',
  border: '1px solid var(--border-strong)', background: 'var(--bg-surface)', color: 'var(--text-primary)', fontFamily: 'inherit',
}
const chip = (on: boolean): CSSProperties => ({
  height: '38px', padding: '0 12px', borderRadius: '9px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', flex: '1 1 110px',
  fontFamily: 'inherit', border: `1px solid ${on ? 'var(--gold)' : 'var(--border)'}`,
  background: on ? 'var(--gold-muted)' : 'var(--bg-surface)', color: on ? 'var(--gold)' : 'var(--text-secondary)',
})

/** Today in India, YYYY-MM-DD. */
const todayIndia = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)
/** "Mon 16 Feb 2026" for a YYYY-MM-DD day. */
const longDay = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = (s: string) => { const n = Number(s.replace(/,/g, '')); return s.trim() !== '' && Number.isFinite(n) ? n : NaN }

function Choice<T extends string>({ value, onChange, options, name }: { value: T; onChange: (v: T) => void; options: [T, string][]; name: string }) {
  return (
    <div role="group" aria-label={name} style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} style={chip(value === v)} data-choice={v}>{text}</button>
      ))}
    </div>
  )
}

function Row({ name, value, strong }: { name: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '9px 0', borderBottom: strong ? 'none' : '1px solid var(--border)' }}>
      <span style={{ fontSize: '14px', fontWeight: strong ? 700 : 500, color: strong ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{name}</span>
      <span style={{ fontSize: strong ? '20px' : '15px', fontWeight: 700, color: strong ? 'var(--gold)' : 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{value}</span>
    </div>
  )
}

export function MsmeCalculator() {
  const today = useMemo(todayIndia, [])
  const [category, setCategory] = useState<'MICRO' | 'SMALL' | 'MEDIUM'>('MICRO')
  const [activity, setActivity] = useState<'MANUFACTURING' | 'SERVICES' | 'TRADING'>('MANUFACTURING')
  const [accepted, setAccepted] = useState(today)
  const [agreed, setAgreed] = useState('45')
  const [written, setWritten] = useState(true)
  const [amount, setAmount] = useState('')
  const [paidOn, setPaidOn] = useState(today)
  const [bankRate, setBankRate] = useState('')

  const covered = msmeCoveredSupplier(category, activity)
  const agreedDays = num(agreed)
  const ok = isDay(accepted) && (!written || (Number.isFinite(agreedDays) && agreedDays >= 0))
  const due = ok ? msmePayByDay(accepted, written ? agreedDays : null) : null
  const left = due ? daysFrom(today, due.payBy) : 0
  const amt = num(amount), rate = num(bankRate)
  const late = due && isDay(paidOn) ? msmeLateInterest(Number.isFinite(amt) ? amt : 0, Number.isFinite(rate) ? rate : 0, due.payBy, paidOn) : null

  return (
    <section style={{ padding: '8px 0 48px' }} data-testid="msme-calculator">
      <div style={{ maxWidth: '980px', margin: '0 auto', padding: '0 24px' }}>
        <div className="auto-grid-2" style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: '20px', alignItems: 'start' }}>
          <div style={card}>
            <span style={{ ...label, marginTop: 0 }}>The supplier is</span>
            <Choice name="Size of the supplier" value={category} onChange={setCategory} options={[['MICRO', 'Micro'], ['SMALL', 'Small'], ['MEDIUM', 'Medium']]} />
            <span style={label}>In</span>
            <Choice name="What the supplier does" value={activity} onChange={setActivity} options={[['MANUFACTURING', 'Manufacturing'], ['SERVICES', 'Services'], ['TRADING', 'Trading']]} />
            <label htmlFor="msme-accepted" style={label}>Goods or services accepted on</label>
            <input id="msme-accepted" type="date" style={field} value={accepted} onChange={e => setAccepted(e.target.value)} data-testid="msme-accepted" />
            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '6px 0 0', lineHeight: 1.5 }}>The day of delivery — unless you objected in writing within 15 days; then the day the supplier put it right.</p>
            <label htmlFor="msme-agreed" style={label}>Credit period agreed in writing (days)</label>
            <input id="msme-agreed" inputMode="numeric" style={{ ...field, opacity: written ? 1 : 0.5 }} value={written ? agreed : ''} disabled={!written}
              onChange={e => setAgreed(e.target.value.replace(/[^\d]/g, '').slice(0, 3))} placeholder="e.g. 30" data-testid="msme-agreed" />
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '10px', cursor: 'pointer' }}>
              <input type="checkbox" checked={!written} onChange={e => setWritten(!e.target.checked)} data-testid="msme-no-agreement" /> Nothing was agreed in writing
            </label>
          </div>

          <div style={{ ...card, borderTop: '3px solid var(--gold)' }} aria-live="polite" data-testid="msme-result">
            {!covered ? (
              <>
                <p style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>The 45-day rule doesn’t apply</p>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, marginTop: '8px' }} data-testid="msme-not-covered">
                  {activity === 'TRADING'
                    ? 'Traders register on Udyam for priority-sector lending only: the MSMED Act’s payment rules don’t cover them.'
                    : 'The MSMED Act’s payment rules cover micro and small enterprises, not medium ones.'} Pay as your agreed credit terms say.
                </p>
              </>
            ) : !due ? (
              <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: 0 }}>Enter the day the goods or services were accepted, and the credit period agreed.</p>
            ) : (
              <>
                <p style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', margin: 0 }}>Pay on or before</p>
                <p style={{ fontFamily: "'Instrument Serif', serif", fontSize: '34px', color: 'var(--gold)', margin: '4px 0 6px', lineHeight: 1.1 }} data-testid="msme-pay-by" data-day={due.payBy}>{longDay(due.payBy)}</p>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.5 }}>
                  {due.why} {left > 0 ? `${left} day${left === 1 ? '' : 's'} from today.` : left === 0 ? 'That is today.' : `That was ${-left} day${left === -1 ? '' : 's'} ago.`}
                </p>
                <div style={{ height: '1px', background: 'var(--border)', margin: '4px 0 8px' }} />
                <p style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', margin: '8px 0 0' }}>Paid late? The interest</p>
                <div className="auto-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="msme-amount" style={{ ...label, margin: '10px 0 6px' }}>Amount owed (₹)</label>
                    <input id="msme-amount" inputMode="decimal" style={{ ...field, height: '42px', fontSize: '15px' }} value={amount}
                      onChange={e => setAmount(e.target.value.replace(/[^\d.,]/g, '').slice(0, 16))} placeholder="e.g. 1,00,000" data-testid="msme-amount" />
                  </div>
                  <div>
                    <label htmlFor="msme-paid" style={{ ...label, margin: '10px 0 6px' }}>Paid on</label>
                    <input id="msme-paid" type="date" style={{ ...field, height: '42px', fontSize: '15px' }} value={paidOn} onChange={e => setPaidOn(e.target.value)} data-testid="msme-paid" />
                  </div>
                </div>
                <label htmlFor="msme-bank-rate" style={{ ...label, margin: '10px 0 6px' }}>RBI Bank Rate in force (%)</label>
                <input id="msme-bank-rate" inputMode="decimal" style={{ ...field, height: '42px', fontSize: '15px' }} value={bankRate}
                  onChange={e => setBankRate(e.target.value.replace(/[^\d.]/g, '').slice(0, 5))} placeholder="as published on rbi.org.in" data-testid="msme-bank-rate" />
                {late && late.daysLate === 0
                  ? <p style={{ fontSize: '13.5px', color: 'var(--ok-text)', margin: '12px 0 0' }} data-testid="msme-on-time">Paid on time — no interest.</p>
                  : late && Number.isFinite(amt) && amt > 0 && Number.isFinite(rate) && rate > 0 ? (
                    <div style={{ marginTop: '10px' }} data-testid="msme-interest" data-interest={late.interest}>
                      <Row name="Days late" value={String(late.daysLate)} />
                      <Row name="Interest rate (3 × Bank Rate)" value={`${late.ratePercent}% a year`} />
                      <Row name="Compounded" value={`${late.months} month${late.months === 1 ? '' : 's'} + ${late.days} day${late.days === 1 ? '' : 's'}`} />
                      <Row name="Interest owed" value={rupees(late.interest)} strong />
                    </div>
                  ) : <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '12px 0 0' }}>
                      {late ? `${late.daysLate} day${late.daysLate === 1 ? '' : 's'} late. ` : ''}Enter the amount and the Bank Rate to see the interest.</p>}
              </>
            )}
            <div style={{ height: '1px', background: 'var(--border)', margin: '16px 0 12px' }} />
            <Link href="/purchase-management-software" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--gold)', textDecoration: 'none' }}>
              Finvosmart puts this date on every MSME supplier’s bill →
            </Link>
          </div>
        </div>
        <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '14px', textAlign: 'center' }}>
          A guide, not legal advice. Worked out in your browser — nothing you enter is sent anywhere.
        </p>
      </div>
    </section>
  )
}
