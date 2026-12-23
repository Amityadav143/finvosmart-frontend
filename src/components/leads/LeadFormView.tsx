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

import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1'

interface PublicForm {
  token: string; company: string; title: string; intro?: string | null; button: string; consent?: string | null; accent: string; thanks: string
  stamp: string; fields: { key: string; label: string; required: boolean; choices: string[] }[]
}

/**
 * A company's enquiry form, as its visitors see it: on its own page (a link or QR code) or framed in the company's
 * website. What the visitor sends becomes a lead in the company's pipeline; where they came from (the campaign in the
 * page's address, or the page) goes with it. A hidden field and the time taken keep automated form-fillers out.
 */
export function LeadFormView({ token, embedded = false }: { token: string; embedded?: boolean }) {
  const [form, setForm] = useState<PublicForm | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [v, setV] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [thanks, setThanks] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    fetch(`${API_URL}/public/lead-forms/${encodeURIComponent(token)}`).then(async r => {
      const d = await r.json().catch(() => null)
      if (!live) return
      if (r.ok && d?.data) setForm(d.data)
      else setError(r.status === 404 ? 'This form isn’t available.' : d?.error || 'The form couldn’t be loaded — please try again.')
    }, () => live && setError('The form couldn’t be loaded — please check your connection.'))
    return () => { live = false }
  }, [token])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    setSending(true); setError(null)
    const url = new URL(window.location.href)
    const extra: Record<string, string> = { stamp: form.stamp }
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) { const x = url.searchParams.get(k); if (x) extra[k] = x.slice(0, 120) }
    extra.page = (url.searchParams.get('page') || (embedded ? document.referrer : `${url.origin}${url.pathname}`) || '').slice(0, 300)
    try {
      const r = await fetch(`${API_URL}/public/lead-forms/${encodeURIComponent(token)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v, ...extra }),
      })
      const d = await r.json().catch(() => null)
      if (r.ok && d?.data) setThanks(d.data.thanks)
      else setError(d?.error || 'It couldn’t be sent — please check the form and try again.')
    } catch {
      setError('It couldn’t be sent — please check your connection and try again.')
    } finally { setSending(false) }
  }

  const accent = form?.accent ?? '#c8a24a'
  const box: React.CSSProperties = { maxWidth: 560, margin: '0 auto', padding: embedded ? '8px 4px' : '28px 24px', borderRadius: 16,
    background: embedded ? 'transparent' : 'var(--bg-card)', border: embedded ? 'none' : '1px solid var(--border)' }
  const inp: React.CSSProperties = { width: '100%', padding: '11px 13px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--bg-input)',
    color: 'var(--text-primary)', fontSize: 15, fontFamily: 'inherit' }

  if (!form && !error) return <div style={box} aria-busy="true"><div className="skeleton" style={{ height: 280, borderRadius: 12 }} /></div>
  if (!form) return <div style={box} role="alert" data-testid="lead-form-error"><p style={{ fontSize: 15 }}>{error}</p></div>
  if (thanks) return (
    <div style={{ ...box, textAlign: 'center' }} role="status" data-testid="lead-form-thanks">
      <CheckCircle2 size={44} style={{ color: accent, margin: '8px auto 12px' }} aria-hidden />
      <p style={{ fontSize: 17, lineHeight: 1.6 }}>{thanks}</p>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>{form.company}</p>
    </div>
  )
  return (
    <form style={box} onSubmit={send} data-testid="lead-form">
      <p style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: accent, fontWeight: 700, marginBottom: 6 }}>{form.company}</p>
      <h1 style={{ fontSize: embedded ? 22 : 26, fontWeight: 600, marginBottom: 6, color: 'var(--text-primary)' }}>{form.title}</h1>
      {form.intro && <p style={{ fontSize: 14.5, color: 'var(--text-secondary)', marginBottom: 18, lineHeight: 1.6 }}>{form.intro}</p>}
      <div aria-hidden="true" style={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="lf-website">Website</label>
        <input id="lf-website" tabIndex={-1} autoComplete="off" value={v.website ?? ''} onChange={e => setV(x => ({ ...x, website: e.target.value }))} />
      </div>
      <div style={{ display: 'grid', gap: 12 }}>
        {form.fields.map(f => (
          <div key={f.key}>
            <label htmlFor={`lf-${f.key}`} style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6, color: 'var(--text-secondary)' }}>
              {f.label}{f.required && <span aria-hidden="true" style={{ color: accent }}> *</span>}</label>
            {f.key === 'message' ? (
              <textarea id={`lf-${f.key}`} style={{ ...inp, resize: 'vertical' }} rows={3} maxLength={2000} required={f.required} value={v[f.key] ?? ''}
                onChange={e => setV(x => ({ ...x, [f.key]: e.target.value }))} />
            ) : f.key === 'requirement' && f.choices.length > 0 ? (
              <select id={`lf-${f.key}`} style={inp} required={f.required} value={v[f.key] ?? ''} onChange={e => setV(x => ({ ...x, [f.key]: e.target.value }))}>
                <option value="">Choose…</option>
                {f.choices.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            ) : (
              <input id={`lf-${f.key}`} style={inp} required={f.required} value={v[f.key] ?? ''} maxLength={f.key === 'requirement' ? 300 : 200}
                type={f.key === 'email' ? 'email' : f.key === 'phone' ? 'tel' : 'text'}
                autoComplete={f.key === 'name' ? 'name' : f.key === 'email' ? 'email' : f.key === 'phone' ? 'tel' : f.key === 'company' ? 'organization' : f.key === 'city' ? 'address-level2' : 'off'}
                onChange={e => setV(x => ({ ...x, [f.key]: e.target.value }))} />
            )}
          </div>
        ))}
      </div>
      {error && <p role="alert" style={{ marginTop: 14, fontSize: 14, color: '#dc2626' }} data-testid="lead-form-problem">{error}</p>}
      <button type="submit" disabled={sending} data-testid="lead-form-send"
        style={{ marginTop: 18, width: '100%', padding: '12px 16px', borderRadius: 10, border: 'none', background: accent, color: '#111', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
        {sending ? 'Sending…' : form.button}</button>
      {form.consent && <p style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{form.consent}</p>}
    </form>
  )
}
