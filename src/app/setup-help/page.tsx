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

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CalendarClock, CheckCircle2, Clock, FileUp, Languages, LifeBuoy, Mail, MessageCircle, Phone } from 'lucide-react'
import { supportApi, type MyServiceRequest, type ServiceOptions, type ServiceRequestInput } from '@/lib/api/support'
import { apiError } from '@/lib/apiError'
import { LoadError } from '@/components/ui/LoadError'
import { phoneLink, usePlatformInfo, whatsappLink } from '@/lib/platformInfo'

/**
 * The service every plan includes, the free trial too (leads.calc.ServiceRequestRules): a setup call with the team on
 * the day and at the time that suit, in English or Hindi; the team importing the company's data; and how to reach
 * the team now. Both requests reach the support inbox and the platform console, which follows them up.
 */
export default function SetupHelpPage() {
  return <Suspense fallback={null}><SetupHelp /></Suspense>
}

const day = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
/** Today in India (YYYY-MM-DD), the server's day for calls. */
const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

function SetupHelp() {
  const params = useSearchParams()
  const focus = params.get('import') === '1' ? 'import' : params.get('call') === '1' ? 'call' : null
  const options = useQuery({ queryKey: ['support-options'], queryFn: supportApi.options, staleTime: 10 * 60_000 })
  const mine = useQuery({ queryKey: ['support-requests'], queryFn: supportApi.mine, staleTime: 30_000 })
  const info = usePlatformInfo()
  const wa = whatsappLink(info.whatsapp), tel = phoneLink(info.phone)
  // the call booked and still to come: booked again it is the same call, changed it is moved (ServiceRequestRules.repeat)
  const upcoming = mine.data?.find(r => r.kind === 'CALL' && !r.followedUp && !!r.day && r.day >= todayIST()) ?? null

  return (
    <div className="space-y-5 max-w-5xl" data-testid="setup-help">
      <div>
        <h1 className="page-title flex items-center gap-2"><LifeBuoy size={22} style={{ color: 'var(--gold)' }} aria-hidden />Free setup help</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Included with every plan, the free trial too: a setup call with our team, and we import your data for you. In English or Hindi.
        </p>
      </div>

      {options.isError && <LoadError error={options.error} what="The setup help options" onRetry={() => options.refetch()} />}
      {options.isLoading && <div className="card h-40 animate-pulse" aria-busy="true" />}
      {options.data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <CallForm o={options.data} focus={focus === 'call'} upcoming={upcoming} />
          <ImportForm o={options.data} focus={focus === 'import'} />
        </div>
      )}

      <section className="card" aria-labelledby="talk-now" data-testid="setup-help-contact">
        <h2 id="talk-now" className="section-title">Talk to us now</h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          {info.hours ? <>Our team answers {info.hours}, </> : <>Our team answers in working hours, </>}in English or Hindi.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-primary h-10" data-testid="setup-help-whatsapp"><MessageCircle size={16} aria-hidden />WhatsApp us</a>}
          {tel && <a href={tel} className="btn-secondary h-10"><Phone size={16} aria-hidden />{info.phone}</a>}
          <a href={`mailto:${info.supportEmail}`} className="btn-secondary h-10"><Mail size={16} aria-hidden />{info.supportEmail}</a>
        </div>
        <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
          Rather do it yourself? <Link href="/import" className="underline">Import from Excel</Link> takes customers, suppliers, items,
          employees, opening balances and unpaid invoices and bills — every file is checked and shown to you before anything is saved.
        </p>
      </section>

      <section className="card" aria-labelledby="my-requests" data-testid="setup-help-mine">
        <h2 id="my-requests" className="section-title">Your requests</h2>
        {mine.isError ? <LoadError error={mine.error} what="Your requests" onRetry={() => mine.refetch()} />
          : !mine.data ? <div className="h-12 animate-pulse" aria-busy="true" />
          : mine.data.length === 0 ? <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>None yet — book a call or ask us to import your data above.</p>
          : (
            <ul className="mt-2">
              {mine.data.map((r, i) => (
                <li key={r.id} className="py-2.5 flex items-start gap-3 text-sm" data-testid="setup-help-request" data-kind={r.kind}
                  style={i > 0 ? { borderTop: '1px solid var(--border)' } : undefined}>
                  {r.kind === 'CALL' ? <CalendarClock size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />
                    : <FileUp size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />}
                  <div className="flex-1 min-w-0">
                    <p style={{ color: 'var(--text-primary)', whiteSpace: 'pre-line' }}>{r.summary}</p>
                    {r.askedAt && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Asked {new Date(r.askedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>}
                  </div>
                  <span className="text-xs whitespace-nowrap flex items-center gap-1" style={{ color: r.followedUp ? '#16a34a' : 'var(--text-muted)' }}>
                    {r.followedUp ? <><CheckCircle2 size={13} aria-hidden />Done</> : <><Clock size={13} aria-hidden />With our team</>}
                  </span>
                </li>
              ))}
            </ul>
          )}
      </section>
    </div>
  )
}

/** Sends a request; on success the person reads the team's promise, and the list below shows it (then `done`). */
function useSend(done?: () => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (r: ServiceRequestInput) => supportApi.request(r),
    onSuccess: s => { toast.success(s.message, { duration: 8000 }); qc.invalidateQueries({ queryKey: ['support-requests'] }); done?.() },
    onError: e => toast.error(apiError(e, 'That could not be sent. Please try again, or WhatsApp us.')),
  })
}

function Language({ o, value, onChange, name }: { o: ServiceOptions; value: string; onChange: (v: string) => void; name: string }) {
  return (
    <fieldset>
      <legend className="label flex items-center gap-1"><Languages size={13} aria-hidden />Language</legend>
      <div className="flex gap-4 text-sm">
        {Object.entries(o.languages).map(([code, label]) => (
          <label key={code} className="inline-flex items-center gap-1.5">
            <input type="radio" name={name} value={code} checked={value === code} onChange={() => onChange(code)} />{label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function CallForm({ o, focus, upcoming }: { o: ServiceOptions; focus: boolean; upcoming: MyServiceRequest | null }) {
  const blank = () => ({ day: o.days[0] ?? '', time: 'MORNING', language: 'EN', phone: o.phone ?? '', note: '' })
  const [f, setF] = useState(blank)
  // once booked the form keeps the call as booked: sent again it is the same call, changed it moves the call
  const send = useSend()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => { if (focus) ref.current?.scrollIntoView({ block: 'start' }) }, [focus])
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    send.mutate({ kind: 'CALL', day: f.day, time: f.time, language: f.language, phone: f.phone, note: f.note.trim() || null })
  }
  return (
    <section ref={ref} className="card" aria-labelledby="call-title" data-testid="setup-call"
      style={focus ? { borderColor: 'var(--gold)' } : undefined}>
      <h2 id="call-title" className="section-title flex items-center gap-2"><CalendarClock size={17} style={{ color: 'var(--gold)' }} aria-hidden />Book your free setup call</h2>
      <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
        We set Finvosmart up with you: your GSTIN and invoice look, your items and customers, your first invoice. The earliest is the next working day.
      </p>
      <form onSubmit={submit} className="space-y-3 mt-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="label" htmlFor="call-day">Day</label>
            <select id="call-day" className="input h-10" value={f.day} onChange={e => setF({ ...f, day: e.target.value })} data-testid="call-day">
              {o.days.map(d => <option key={d} value={d}>{day(d)}</option>)}
            </select></div>
          <div><label className="label" htmlFor="call-time">Time</label>
            <select id="call-time" className="input h-10" value={f.time} onChange={e => setF({ ...f, time: e.target.value })} data-testid="call-time">
              {Object.entries(o.times).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select></div>
        </div>
        <Language o={o} value={f.language} onChange={v => setF({ ...f, language: v })} name="call-language" />
        <div><label className="label" htmlFor="call-phone">Mobile number we should call</label>
          <input id="call-phone" type="tel" className="input h-10" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })}
            placeholder="98765 43210" autoComplete="tel" maxLength={20} required data-testid="call-phone" /></div>
        <div><label className="label" htmlFor="call-note">Anything we should know <span style={{ color: 'var(--text-muted)' }}>(optional)</span></label>
          <textarea id="call-note" className="input" rows={2} maxLength={1000} value={f.note} onChange={e => setF({ ...f, note: e.target.value })}
            placeholder="What you sell, how many people will use it, what you want to start with…" /></div>
        <button type="submit" className="btn-primary h-10" disabled={send.isPending} data-testid="call-send">
          {send.isPending ? 'Booking…' : upcoming ? 'Change the call' : 'Book the call'}</button>
        {upcoming && (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }} data-testid="call-booked">
            Your call is booked{upcoming.day ? <> for {day(upcoming.day)}</> : null}. To move it, choose another day or time and press
            Change the call — we keep one call, never two.
          </p>
        )}
      </form>
    </section>
  )
}

function ImportForm({ o, focus }: { o: ServiceOptions; focus: boolean }) {
  const blank = () => ({ imports: [] as string[], from: '', language: 'EN', note: '' })
  const [f, setF] = useState(blank)
  const send = useSend(() => setF(blank()))
  const ref = useRef<HTMLElement>(null)
  useEffect(() => { if (focus) ref.current?.scrollIntoView({ block: 'start' }) }, [focus])
  const toggle = (code: string) => setF(x => ({ ...x, imports: x.imports.includes(code) ? x.imports.filter(c => c !== code) : [...x.imports, code] }))
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.imports.length) { toast.error('Choose what we should import.'); return }
    send.mutate({ kind: 'IMPORT', imports: f.imports, from: f.from.trim() || null, language: f.language, note: f.note.trim() || null })
  }
  return (
    <section ref={ref} className="card" aria-labelledby="import-title" data-testid="setup-import"
      style={focus ? { borderColor: 'var(--gold)' } : undefined}>
      <h2 id="import-title" className="section-title flex items-center gap-2"><FileUp size={17} style={{ color: 'var(--gold)' }} aria-hidden />We import your data — free</h2>
      <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
        Tell us what to bring in. We write to you by the next working day; you reply with your files or exports, and we import them and check the totals with you.
      </p>
      <form onSubmit={submit} className="space-y-3 mt-3">
        <fieldset>
          <legend className="label">What should we import?</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm">
            {Object.entries(o.imports).map(([code, label]) => (
              <label key={code} className="inline-flex items-center gap-2">
                <input type="checkbox" checked={f.imports.includes(code)} onChange={() => toggle(code)} data-import={code} />{label}
              </label>
            ))}
          </div>
        </fieldset>
        <div><label className="label" htmlFor="import-from">From <span style={{ color: 'var(--text-muted)' }}>(optional)</span></label>
          <input id="import-from" className="input h-10" maxLength={80} value={f.from} onChange={e => setF({ ...f, from: e.target.value })}
            placeholder="The software or sheets you use now" data-testid="import-from" /></div>
        <Language o={o} value={f.language} onChange={v => setF({ ...f, language: v })} name="import-language" />
        <div><label className="label" htmlFor="import-note">Anything we should know <span style={{ color: 'var(--text-muted)' }}>(optional)</span></label>
          <textarea id="import-note" className="input" rows={2} maxLength={1000} value={f.note} onChange={e => setF({ ...f, note: e.target.value })}
            placeholder="The date to start from, how many items or customers, anything unusual…" /></div>
        <button type="submit" className="btn-primary h-10" disabled={send.isPending} data-testid="import-send">
          {send.isPending ? 'Sending…' : 'Ask us to import it'}</button>
      </form>
    </section>
  )
}
