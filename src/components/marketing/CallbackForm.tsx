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
import { CheckCircle2, PhoneCall } from 'lucide-react'
import { attributionForRequest } from '@/lib/attribution'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1'
const TIMES = [
  { key: 'MORNING', label: 'Morning, 10 am – 1 pm' }, { key: 'AFTERNOON', label: 'Afternoon, 1 – 4 pm' }, { key: 'EVENING', label: 'Evening, 4 – 7 pm' },
]

/** Today and the next working days (Sundays left out), in India time, as YYYY-MM-DD with a label. */
export function callDays(now = new Date(), ahead = 10): { value: string; label: string }[] {
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const out: { value: string; label: string }[] = []
  for (let i = 0; out.length < ahead + 1 && i < 30; i++) {
    const d = new Date(ist); d.setDate(ist.getDate() + i)
    if (d.getDay() === 0) continue
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
    out.push({ value, label })
  }
  return out
}

/**
 * "Call me back": a name and a mobile number, as soon as possible or a part of a day, in English or Hindi — sent to
 * POST /public/callback-requests with where the visitor came from, and shown in the console's enquiries. "We'll call"
 * is shown only when the server says it has the request.
 */
export function CallbackForm({ compact = false }: { compact?: boolean }) {
  const days = useMemo(() => callDays(), [])
  const [f, setF] = useState({ name: '', phone: '', time: 'NOW', day: days[0]?.value ?? '', language: 'EN', website: '' })
  const [state, setState] = useState<{ kind: 'idle' | 'sending' | 'sent' } | { kind: 'error'; message: string }>({ kind: 'idle' })
  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    setState({ kind: 'sending' })
    try {
      const res = await fetch(`${API_URL}/public/callback-requests`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, day: f.time === 'NOW' ? null : f.day, page: window.location.pathname, attribution: attributionForRequest() }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.success !== false) { setState({ kind: 'sent' }); return }
      setState({ kind: 'error', message: data?.error || 'It couldn’t be sent — please check the number and try again.' })
    } catch {
      setState({ kind: 'error', message: 'We couldn’t reach our server just now — please try again, or WhatsApp us.' })
    }
  }
  if (state.kind === 'sent') return (
    <div className="cb-done" role="status" data-testid="callback-sent">
      <CheckCircle2 size={30} aria-hidden />
      <p><strong>Thank you, {f.name.split(' ')[0]}.</strong> We&apos;ll call {f.phone} {f.time === 'NOW' ? 'as soon as we can in working hours' : `${days.find(d => d.value === f.day)?.label.toLowerCase() ?? ''}, ${TIMES.find(t => t.key === f.time)?.label.toLowerCase()}`}.</p>
    </div>
  )
  return (
    <form className={compact ? 'cb cb-compact' : 'cb'} onSubmit={send} data-testid="callback-form">
      <p className="cb-title"><PhoneCall size={16} aria-hidden /> Ask for a call back</p>
      <div aria-hidden="true" style={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="cb-website">Website</label>
        <input id="cb-website" tabIndex={-1} autoComplete="off" value={f.website} onChange={e => setF(x => ({ ...x, website: e.target.value }))} />
      </div>
      <div className="cb-grid">
        <div><label htmlFor="cb-name">Your name</label>
          <input id="cb-name" required minLength={2} maxLength={100} autoComplete="name" value={f.name} onChange={e => setF(x => ({ ...x, name: e.target.value }))} /></div>
        <div><label htmlFor="cb-phone">Mobile number</label>
          <input id="cb-phone" type="tel" required maxLength={20} autoComplete="tel" placeholder="98765 43210" value={f.phone} onChange={e => setF(x => ({ ...x, phone: e.target.value }))} /></div>
        <div><label htmlFor="cb-when">When</label>
          <select id="cb-when" value={f.time} onChange={e => setF(x => ({ ...x, time: e.target.value }))}>
            <option value="NOW">As soon as possible</option>
            {TIMES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select></div>
        {f.time !== 'NOW' && <div><label htmlFor="cb-day">Day</label>
          <select id="cb-day" value={f.day} onChange={e => setF(x => ({ ...x, day: e.target.value }))}>
            {days.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select></div>}
        <div><label htmlFor="cb-lang">Language</label>
          <select id="cb-lang" value={f.language} onChange={e => setF(x => ({ ...x, language: e.target.value }))}>
            <option value="EN">English</option><option value="HI">Hindi</option>
          </select></div>
      </div>
      {state.kind === 'error' && <p className="cb-error" role="alert">{state.message}</p>}
      <button type="submit" className="cb-send" disabled={state.kind === 'sending'} data-testid="callback-send">{state.kind === 'sending' ? 'Sending…' : 'Call me back'}</button>
      <p className="cb-note">We call in working hours, Monday to Saturday. Your number is used only to call you about Finvosmart.</p>
    </form>
  )
}
