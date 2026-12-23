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

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowRight, Ban, CheckCircle2, Clock, Loader2, ShieldCheck, XCircle } from 'lucide-react'
import { assistantApi, type ActionCard, type FigureCard } from '@/lib/assistant'
import { apiError } from '@/lib/apiError'

/**
 * Figures from the company's records, shown beside an answer exactly as the look-up found them: the key figures, bars
 * (each with its amount in words, so colour is never the only cue), a small table, and the page that has them all.
 */
export function FigureCardView({ card, onLink }: { card: FigureCard; onLink?: () => void }) {
  const max = Math.max(1, ...(card.bars?.items.map(b => b.value) ?? [1]))
  return (
    <section className="cop-card" aria-label={card.title} data-testid="cop-figures" data-key={card.key}>
      <header className="cop-card-head">
        <h3>{card.title}</h3>
        {card.asOf && <span className="cop-asof">as of {asOf(card.asOf)}</span>}
      </header>
      {card.stats.length > 0 && (
        <dl className="cop-stats">
          {card.stats.map((s, i) => (
            <div key={i} className="cop-stat" data-tone={s.tone ?? undefined}>
              <dt>{s.label}</dt><dd>{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {card.bars && card.bars.items.length > 0 && (
        <div className="cop-bars">
          <p className="cop-bars-label">{card.bars.label}</p>
          <ul>
            {card.bars.items.map((b, i) => (
              <li key={i}>
                <span className="cop-bar-name" title={b.label}>{b.label}</span>
                <span className="cop-bar-track" aria-hidden><span className="cop-bar" style={{ width: `${Math.max(2, (b.value / max) * 100)}%` }} /></span>
                <span className="cop-bar-value">{b.display}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {card.table && card.table.rows.length > 0 && (
        <div className="asst-table-wrap" role="region" aria-label={`${card.title}: the rows`} tabIndex={0}>
          <table className="asst-table">
            <thead><tr>{card.table.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {card.table.rows.map((r, i) => (
                <tr key={i}>{r.cells.map((c, j) => (
                  <td key={j}>{j === 0 && safeHref(r.href) ? <Link href={safeHref(r.href)!} className="asst-link" onClick={onLink}>{c}</Link> : c}</td>
                ))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {card.link && safeHref(card.link.href) && (
        <Link href={safeHref(card.link.href)!} className="cop-open" onClick={onLink}>Open {card.link.label}<ArrowRight size={13} aria-hidden /></Link>
      )}
    </section>
  )
}

/** Only a page of this site (never another website, never the API). */
function safeHref(h?: string | null): string | null {
  if (!h || !/^\/(?!\/)[A-Za-z0-9\-._~/?=&%+#]*$/.test(h) || h.startsWith('/api/')) return null
  return h
}

/** "2026-12-17" or "2026-12-17T10:30" as people read it. */
function asOf(s: string): string {
  const d = new Date(s.length <= 10 ? `${s}T00:00:00+05:30` : `${s}+05:30`)
  if (isNaN(d.getTime())) return s
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
}

/** Minutes until a card's time runs out (its time is India time), or null. */
function minutesLeft(expiresAt?: string): number | null {
  if (!expiresAt) return null
  const t = new Date(`${expiresAt}+05:30`).getTime()
  if (isNaN(t)) return null
  return Math.ceil((t - Date.now()) / 60_000)
}

/**
 * A change the assistant prepared: exactly what will be saved, and Confirm / Cancel. Nothing is saved until the person
 * presses Confirm — the server checks their role, the plan and the company again, and makes it once (a second press,
 * another tab or a retry can't make it twice). Voice never presses it: only this button does.
 */
export function ActionCardView({ card, onChange, onLink }: { card: ActionCard; onChange: (c: ActionCard) => void; onLink?: () => void }) {
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null)
  const inFlight = useRef(false)                                   // a second press before the page redraws sends nothing
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [, tick] = useState(0)
  useEffect(() => {                                                // the time left, kept current while the card is open
    if (card.status !== 'PROPOSED') return
    const t = setInterval(() => tick(n => n + 1), 30_000)
    return () => clearInterval(t)
  }, [card.status])
  const left = minutesLeft(card.expiresAt)
  const status = card.status === 'PROPOSED' && left !== null && left <= 0 ? 'EXPIRED' : card.status
  const open = status === 'PROPOSED'

  const refresh = async () => { try { onChange(await assistantApi.action(card.id)) } catch { /* keep what is shown */ } }
  const confirm = async () => {
    if (busy || inFlight.current) return
    inFlight.current = true
    setBusy('confirm'); setError(null); setMessage(null)
    try {
      const r = await assistantApi.confirmAction(card.id)
      onChange(r.card)
      setMessage(r.message)
    } catch (e) {
      setError(apiError(e, 'It couldn’t be confirmed. Please try again.'))
      await refresh()
    } finally { inFlight.current = false; setBusy(null) }
  }
  const cancel = async () => {
    if (busy || inFlight.current) return
    inFlight.current = true
    setBusy('cancel'); setError(null)
    try { onChange(await assistantApi.cancelAction(card.id)) }
    catch (e) { setError(apiError(e, 'It couldn’t be cancelled.')); await refresh() }
    finally { inFlight.current = false; setBusy(null) }
  }

  return (
    <section className="cop-card cop-action" data-status={status} aria-label={`${card.heading}: ${card.title}`} data-testid="cop-action" data-id={card.id}>
      <header className="cop-card-head">
        <h3><span className="cop-kind">{card.heading}</span>{card.title}</h3>
        <span className="cop-state" data-testid="cop-action-status">
          {status === 'DONE' ? <CheckCircle2 size={13} aria-hidden /> : status === 'FAILED' ? <XCircle size={13} aria-hidden />
            : status === 'PROPOSED' ? <Clock size={13} aria-hidden /> : status === 'EXECUTING' ? <Loader2 size={13} className="animate-spin" aria-hidden />
            : <Ban size={13} aria-hidden />}
          {status === 'EXPIRED' ? 'Expired' : card.statusText}
        </span>
      </header>
      {card.fields.length > 0 && (
        <dl className="cop-fields">
          {card.fields.map((f, i) => <div key={i}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
        </dl>
      )}
      {card.rows && card.rows.length > 0 && (
        <div className="asst-table-wrap" role="region" aria-label="What it holds" tabIndex={0}>
          <table className="asst-table">
            <thead><tr>{(card.columns ?? []).map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
            <tbody>{card.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {card.totals && card.totals.length > 0 && (
        <dl className="cop-totals">
          {card.totals.map((t, i) => <div key={i} data-last={i === card.totals!.length - 1 || undefined}><dt>{t.label}</dt><dd>{t.value}</dd></div>)}
        </dl>
      )}
      {card.warnings && card.warnings.length > 0 && (
        <ul className="cop-warnings" aria-label="Check before confirming">
          {card.warnings.map((w, i) => <li key={i}><AlertTriangle size={13} aria-hidden />{w}</li>)}
        </ul>
      )}
      {card.notes && card.notes.length > 0 && open && <p className="cop-note">{card.notes.join(' ')}</p>}
      {status === 'FAILED' && card.error && <p className="asst-error" role="alert">{card.error}</p>}
      {message && status === 'DONE' && <p className="cop-done" role="status">{message}</p>}
      {error && <p className="asst-error" role="alert" data-testid="cop-action-error">{error}</p>}
      {open && (
        <div className="cop-buttons">
          <button type="button" className="btn-primary h-9 px-4" onClick={confirm} disabled={!!busy} data-testid="cop-confirm">
            {busy === 'confirm' ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <ShieldCheck size={14} aria-hidden />}
            {busy === 'confirm' ? 'Saving…' : 'Confirm and save'}
          </button>
          <button type="button" className="btn-secondary h-9 px-3" onClick={cancel} disabled={!!busy} data-testid="cop-cancel">Cancel</button>
          {left !== null && left > 0 && <span className="cop-left">Open for {left} more minute{left === 1 ? '' : 's'}</span>}
        </div>
      )}
      {open && <p className="cop-fine">Nothing is saved until you confirm. Your role and plan are checked again when you do.</p>}
      {status === 'DONE' && card.link && safeHref(card.link) && (
        <Link href={safeHref(card.link)!} className="cop-open" onClick={onLink} data-testid="cop-open-record">Open it<ArrowRight size={13} aria-hidden /></Link>
      )}
      {status === 'EXPIRED' && <p className="cop-note">Cards stay open for 30 minutes. Ask again to prepare it afresh.</p>}
    </section>
  )
}
