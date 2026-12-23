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

/**
 * Automations (22 December 2026): payment reminders and alerts that run on their own, on a schedule, India time — each
 * as the person who set it up, with their role checked at every run. Set up here or by asking the AI Copilot in plain
 * words (it prepares one for the person to confirm). Each run is logged: what it did, or why it didn't.
 */
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Bot, ChevronDown, ChevronUp, History, Pause, Pencil, Play, Plus, Sparkles, Trash2, Workflow } from 'lucide-react'
import { automationsApi, type Automation, type AutomationAction, type AutomationBody, type AutomationFrequency, type AutomationOutcome }
  from '@/lib/api/automations'
import { useUrlParams } from '@/lib/hooks/useUrlParams'
import { Modal } from '@/components/ui/Modal'
import { LoadError } from '@/components/ui/LoadError'
import { apiError } from '@/lib/utils'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const OUTCOME: Record<AutomationOutcome, { label: string; color: string; bg: string }> = {
  DONE: { label: 'Done', color: '#047857', bg: 'rgba(5,150,105,0.12)' },
  NOTHING: { label: 'Nothing to do', color: '#475569', bg: 'rgba(100,116,139,0.12)' },
  SKIPPED: { label: 'Not run', color: '#B45309', bg: 'rgba(217,119,6,0.12)' },
  FAILED: { label: 'Failed', color: '#B91C1C', bg: 'rgba(220,38,38,0.12)' },
  RUNNING: { label: 'Running', color: '#1D4ED8', bg: 'rgba(37,99,235,0.12)' },
}

/** Ready-made automations: one click fills the form. */
const TEMPLATES: { title: string; body: AutomationBody }[] = [
  { title: 'Remind customers every Monday at 10:00 about invoices overdue a week or more',
    body: { action: 'PAYMENT_REMINDERS', frequency: 'WEEKLY', dayOfWeek: 1, at: '10:00', params: { overdue_days: 7, not_reminded_days: 3, max: 20, email: false } } },
  { title: 'Send me the briefing every morning at 9:00',
    body: { action: 'DAILY_BRIEFING', frequency: 'DAILY', at: '09:00', params: { email: true } } },
  { title: 'Tell me every morning which items to reorder',
    body: { action: 'LOW_STOCK_ALERT', frequency: 'DAILY', at: '09:30', params: { email: false } } },
  { title: 'Every Monday, tell me if anything looks unusual',
    body: { action: 'INSIGHTS_ALERT', frequency: 'WEEKLY', dayOfWeek: 1, at: '09:00', params: { focus: 'all', email: true } } },
  { title: 'Every Friday, list what customers owe that is overdue',
    body: { action: 'OVERDUE_ALERT', frequency: 'WEEKLY', dayOfWeek: 5, at: '16:00', params: { email: false } } },
  { title: 'Every morning, the leads due a follow-up',
    body: { action: 'LEAD_FOLLOWUP_ALERT', frequency: 'DAILY', at: '09:15', params: { email: false } } },
]

/** What the AI Copilot understands, said as people say it. */
const ASK = [
  'Every Monday at 10 remind customers whose invoices are overdue more than 7 days',
  'Alert me every morning about low stock',
  'Send me the briefing daily at 9 by email',
]

const when = (iso: string | null) => iso ? new Date(iso + (iso.endsWith('Z') ? '' : '+05:30')).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'

const empty = (): AutomationBody => ({ action: 'OVERDUE_ALERT', frequency: 'DAILY', at: '09:00', params: { email: false } })

export default function AutomationsPage() {
  const qc = useQueryClient()
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['automations'], queryFn: automationsApi.page })
  const [form, setForm] = useState<{ id: string | null; body: AutomationBody; name: string } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)

  useUrlParams(p => {
    const id = p.get('open')
    if (id) { setOpen(id); setHighlight(id); setTimeout(() => document.getElementById(`auto-${id}`)?.scrollIntoView({ block: 'center' }), 400) }
    if (p.get('new') === '1') setForm({ id: null, body: empty(), name: '' })
  })

  const refresh = () => qc.invalidateQueries({ queryKey: ['automations'] })
  const save = useMutation({
    mutationFn: (f: { id: string | null; body: AutomationBody }) => f.id ? automationsApi.update(f.id, f.body) : automationsApi.create(f.body),
    onSuccess: r => { toast.success(`Saved — next run ${r.nextRun ?? 'when switched on'}`); setForm(null); refresh() },
    onError: (e: unknown) => toast.error(apiError(e, 'The automation could not be saved')),
  })
  const toggle = useMutation({
    mutationFn: (a: Automation) => automationsApi.setActive(a.id, !a.active),
    onSuccess: r => { toast.success(r.active ? `Switched on — next run ${r.nextRun}` : 'Paused'); refresh() },
    onError: (e: unknown) => toast.error(apiError(e, 'It could not be changed')),
  })
  const run = useMutation({
    mutationFn: (a: Automation) => automationsApi.runNow(a.id),
    onSuccess: (r, a) => {
      const o = OUTCOME[r.outcome] ?? OUTCOME.DONE
      ;(r.outcome === 'FAILED' ? toast.error : toast.success)(`${o.label}: ${r.summary}`)
      setOpen(a.id); refresh(); qc.invalidateQueries({ queryKey: ['automation-runs', a.id] })
    },
    onError: (e: unknown) => toast.error(apiError(e, 'It could not be run')),
  })
  const remove = useMutation({
    mutationFn: (a: Automation) => automationsApi.remove(a.id),
    onSuccess: () => { toast.success('Deleted'); refresh() },
    onError: (e: unknown) => toast.error(apiError(e, 'It could not be deleted')),
  })

  const manage = !!data?.canManage
  const edit = (a: Automation) => setForm({ id: a.id, name: a.name, body: {
    action: a.action, frequency: a.frequency, dayOfWeek: a.dayOfWeek, dayOfMonth: a.dayOfMonth, at: a.at, params: { ...a.params } } })

  return (
    <div className="space-y-5 max-w-4xl" data-testid="auto-page">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="page-title flex items-center gap-2"><Workflow size={22} style={{ color: 'var(--gold)' }} /> Automations</h1>
          <p className="page-subtitle">
            Payment reminders and alerts that run on their own, on a schedule (India time). Each runs as the person who set it up,
            with their role checked at every run, and every run is logged.
          </p>
        </div>
        {manage && (
          <button className="btn-primary h-9" data-testid="auto-new" onClick={() => setForm({ id: null, body: empty(), name: '' })}>
            <Plus className="w-4 h-4" /> New automation
          </button>
        )}
      </div>

      <section className="card space-y-2" data-testid="auto-copilot">
        <h2 className="text-sm font-semibold flex items-center gap-2"><Sparkles size={15} style={{ color: 'var(--gold)' }} /> Or ask the AI Copilot in plain words</h2>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>It prepares the automation for you to check; nothing is saved until you press Confirm.</p>
        <div className="flex flex-wrap gap-2">
          {ASK.map(q => (
            <Link key={q} href={`/assistant?ask=${encodeURIComponent(q)}`} className="btn-secondary h-8 text-xs" data-testid="auto-ask">“{q}”</Link>
          ))}
        </div>
      </section>

      {isLoading && <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>}
      {isError && <LoadError error={error} what="Automations" onRetry={() => refetch()} />}

      {data && (
        <>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }} data-testid="auto-count">
            {data.active} of {data.maxActive} switched on{manage ? '' : ' · your role can see automations but not set them up (AUTOMATIONS_MANAGE)'}
          </p>

          {data.rules.length === 0 && (
            <section className="card space-y-3" data-testid="auto-empty">
              <h2 className="text-sm font-semibold">No automations yet{manage ? ' — start from one of these' : ''}</h2>
              {manage && (
                <div className="grid sm:grid-cols-2 gap-2">
                  {TEMPLATES.map(t => {
                    const denied = data.actions.find(o => o.action === t.body.action)?.denied
                    return (
                      <button key={t.title} className="text-left rounded-lg p-3 text-sm" data-testid="auto-template" disabled={!!denied} title={denied ?? undefined}
                        style={{ border: '1px solid var(--border)', opacity: denied ? 0.5 : 1 }}
                        onClick={() => setForm({ id: null, name: '', body: JSON.parse(JSON.stringify(t.body)) })}>
                        {t.title}
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          <div className="space-y-3">
            {data.rules.map(a => (
              <AutomationCard key={a.id} a={a} manage={manage} expanded={open === a.id} highlighted={highlight === a.id}
                onExpand={() => setOpen(open === a.id ? null : a.id)} onEdit={() => edit(a)} onToggle={() => toggle.mutate(a)}
                onRun={() => run.mutate(a)} running={run.isPending && run.variables?.id === a.id}
                onDelete={() => { if (window.confirm(`Delete “${a.name}”? Its runs go with it.`)) remove.mutate(a) }} />
            ))}
          </div>
        </>
      )}

      {form && data && (
        <AutomationForm initial={form} options={data.actions} saving={save.isPending} onClose={() => setForm(null)}
          onSave={(body) => save.mutate({ id: form.id, body })} />
      )}
    </div>
  )
}

function AutomationCard({ a, manage, expanded, highlighted, onExpand, onEdit, onToggle, onRun, running, onDelete }: {
  a: Automation; manage: boolean; expanded: boolean; highlighted: boolean; running: boolean
  onExpand: () => void; onEdit: () => void; onToggle: () => void; onRun: () => void; onDelete: () => void
}) {
  const runs = useQuery({ queryKey: ['automation-runs', a.id], queryFn: () => automationsApi.runs(a.id), enabled: expanded })
  const last = a.lastOutcome ? OUTCOME[a.lastOutcome] : null
  return (
    <section id={`auto-${a.id}`} className="card space-y-2" data-testid="auto-item" data-id={a.id} data-active={a.active ? 'yes' : 'no'}
      style={highlighted ? { boxShadow: '0 0 0 2px var(--gold)' } : undefined}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="font-semibold flex items-center gap-2 flex-wrap">
            {a.name}
            <span className="text-[11px] px-2 py-0.5 rounded-full" data-testid="auto-status"
              style={a.active ? { color: '#047857', background: 'rgba(5,150,105,0.12)' } : { color: '#475569', background: 'rgba(100,116,139,0.14)' }}>
              {a.active ? 'On' : 'Paused'}
            </span>
            {a.createdVia === 'COPILOT' && (
              <span className="text-[11px] px-2 py-0.5 rounded-full flex items-center gap-1" style={{ color: '#6D28D9', background: 'rgba(124,58,237,0.12)' }}>
                <Bot size={11} /> AI Copilot
              </span>
            )}
          </h3>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{a.actionLabel} — {a.does}</p>
        </div>
        {manage && (
          <div className="flex gap-1.5 flex-wrap">
            <button className="btn-secondary h-8 text-xs" data-testid="auto-run" onClick={onRun} disabled={running}
              title={a.mine ? 'Run it now, as you' : `Run it now, as ${a.owner}`}><Play size={13} /> {running ? 'Running…' : 'Run now'}</button>
            <button className="btn-secondary h-8 text-xs" data-testid="auto-toggle" onClick={onToggle}>
              {a.active ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Switch on</>}
            </button>
            {a.mine && <button className="btn-secondary h-8 text-xs" data-testid="auto-edit" onClick={onEdit}><Pencil size={13} /> Change</button>}
            <button className="btn-secondary h-8 text-xs" data-testid="auto-delete" onClick={onDelete} aria-label="Delete"><Trash2 size={13} /></button>
          </div>
        )}
      </div>
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
        <div><dt className="inline" style={{ color: 'var(--text-muted)' }}>When: </dt><dd className="inline" data-testid="auto-schedule">{a.schedule}</dd></div>
        <div><dt className="inline" style={{ color: 'var(--text-muted)' }}>Next run: </dt><dd className="inline" data-testid="auto-next">{a.active ? a.nextRun ?? '—' : 'paused'}</dd></div>
        {a.settings && <div className="sm:col-span-2"><dt className="inline" style={{ color: 'var(--text-muted)' }}>Settings: </dt><dd className="inline">{a.settings}</dd></div>}
        <div><dt className="inline" style={{ color: 'var(--text-muted)' }}>Runs as: </dt><dd className="inline">{a.mine ? 'you' : a.owner ?? 'someone who has left'}</dd></div>
        <div>
          <dt className="inline" style={{ color: 'var(--text-muted)' }}>Last run: </dt>
          <dd className="inline" data-testid="auto-last">
            {last ? <><span className="text-[11px] px-1.5 py-0.5 rounded" style={{ color: last.color, background: last.bg }}>{last.label}</span> {when(a.lastRunAt)}</> : 'not yet'}
          </dd>
        </div>
        {a.lastSummary && <p className="sm:col-span-2 text-xs" style={{ color: 'var(--text-muted)' }} data-testid="auto-summary">{a.lastSummary}</p>}
      </dl>
      <button className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }} onClick={onExpand} data-testid="auto-runs-toggle">
        <History size={13} /> Runs {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>
      {expanded && (
        <div data-testid="auto-runs" className="space-y-1">
          {runs.isLoading && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Loading…</p>}
          {runs.isError && <p className="text-xs" style={{ color: '#B91C1C' }}>{apiError(runs.error, 'The runs could not be loaded')}</p>}
          {runs.data && runs.data.length === 0 && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>It hasn’t run yet.</p>}
          {runs.data?.map(r => {
            const o = OUTCOME[r.outcome] ?? OUTCOME.DONE
            return (
              <div key={r.id} className="text-xs flex items-start gap-2" data-testid="auto-run-row">
                <span className="px-1.5 py-0.5 rounded shrink-0" style={{ color: o.color, background: o.bg }}>{o.label}</span>
                <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>{when(r.startedAt)}{r.byHand ? ' · by hand' : ''}</span>
                <span>{r.summary}</span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function AutomationForm({ initial, options, saving, onClose, onSave }: {
  initial: { id: string | null; body: AutomationBody; name: string }
  options: { action: AutomationAction; label: string; does: string; denied: string | null }[]
  saving: boolean; onClose: () => void; onSave: (b: AutomationBody) => void
}) {
  const [b, setB] = useState<AutomationBody>(initial.body)
  const [name, setName] = useState(initial.name)
  const p = b.params
  const set = (k: string, v: unknown) => setB(x => ({ ...x, params: { ...x.params, [k]: v } }))
  const option = options.find(o => o.action === b.action)
  const num = (k: string, fallback: number) => (p[k] === undefined || p[k] === null || p[k] === '' ? String(fallback) : String(p[k]))
  const ready = useMemo(() => !option?.denied && !!b.at && (b.frequency !== 'WEEKLY' || !!b.dayOfWeek) && (b.frequency !== 'MONTHLY' || !!b.dayOfMonth),
    [option, b])
  const submit = () => onSave({ ...b, name: name.trim() || undefined,
    dayOfWeek: b.frequency === 'WEEKLY' ? b.dayOfWeek : null, dayOfMonth: b.frequency === 'MONTHLY' ? b.dayOfMonth : null })

  return (
    <Modal open onClose={onClose} title={initial.id ? 'Change the automation' : 'New automation'}
      subtitle="It runs as you, with your role, at the time you choose (India time)."
      footer={<div className="flex justify-end gap-2">
        <button className="btn-secondary h-9" onClick={onClose}>Cancel</button>
        <button className="btn-primary h-9" data-testid="auto-save" disabled={!ready || saving} onClick={submit}>{saving ? 'Saving…' : 'Save'}</button>
      </div>}>
      <div className="space-y-4" data-testid="auto-form">
        <label className="block text-sm">
          <span className="font-medium">What it does</span>
          <select className="input mt-1 w-full" data-testid="auto-action" value={b.action}
            onChange={e => setB(x => ({ ...x, action: e.target.value as AutomationAction, params: { email: x.params.email ?? false } }))}>
            {options.map(o => <option key={o.action} value={o.action} disabled={!!o.denied}>{o.label}{o.denied ? ' (not in your role)' : ''}</option>)}
          </select>
          {option && <span className="block text-xs mt-1" style={{ color: option.denied ? '#B91C1C' : 'var(--text-muted)' }}>{option.denied ?? option.does}</span>}
        </label>

        <div className="grid sm:grid-cols-3 gap-3">
          <label className="block text-sm">
            <span className="font-medium">How often</span>
            <select className="input mt-1 w-full" data-testid="auto-frequency" value={b.frequency}
              onChange={e => { const f = e.target.value as AutomationFrequency; setB(x => ({ ...x, frequency: f, dayOfWeek: f === 'WEEKLY' ? x.dayOfWeek ?? 1 : null, dayOfMonth: f === 'MONTHLY' ? x.dayOfMonth ?? 1 : null })) }}>
              <option value="DAILY">Every day</option>
              <option value="WEEKLY">Every week</option>
              <option value="MONTHLY">Every month</option>
            </select>
          </label>
          {b.frequency === 'WEEKLY' && (
            <label className="block text-sm">
              <span className="font-medium">On</span>
              <select className="input mt-1 w-full" data-testid="auto-day" value={b.dayOfWeek ?? 1} onChange={e => setB(x => ({ ...x, dayOfWeek: Number(e.target.value) }))}>
                {DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
              </select>
            </label>
          )}
          {b.frequency === 'MONTHLY' && (
            <label className="block text-sm">
              <span className="font-medium">On the</span>
              <select className="input mt-1 w-full" data-testid="auto-day" value={b.dayOfMonth ?? 1} onChange={e => setB(x => ({ ...x, dayOfMonth: Number(e.target.value) }))}>
                {Array.from({ length: 28 }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <span className="block text-xs mt-1" style={{ color: 'var(--text-muted)' }}>1 to 28, so every month has it.</span>
            </label>
          )}
          <label className="block text-sm">
            <span className="font-medium">At (India time)</span>
            <input type="time" className="input mt-1 w-full" data-testid="auto-time" value={b.at} onChange={e => setB(x => ({ ...x, at: e.target.value }))} />
          </label>
        </div>

        {b.action === 'PAYMENT_REMINDERS' && (
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block text-sm"><span className="font-medium">Overdue at least (days)</span>
              <input type="number" min={1} max={365} className="input mt-1 w-full" data-testid="auto-overdue-days" value={num('overdue_days', 1)}
                onChange={e => set('overdue_days', e.target.value)} /></label>
            <label className="block text-sm"><span className="font-medium">Skip if reminded in the last (days)</span>
              <input type="number" min={1} max={30} className="input mt-1 w-full" value={num('not_reminded_days', 3)} onChange={e => set('not_reminded_days', e.target.value)} /></label>
            <label className="block text-sm"><span className="font-medium">At most a run</span>
              <input type="number" min={1} max={50} className="input mt-1 w-full" value={num('max', 20)} onChange={e => set('max', e.target.value)} /></label>
            <label className="block text-sm sm:col-span-3"><span className="font-medium">Only this customer (optional)</span>
              <input className="input mt-1 w-full" value={String(p.customer ?? '')} placeholder="All customers" onChange={e => set('customer', e.target.value || undefined)} /></label>
            <p className="sm:col-span-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              Each customer gets the email the invoice’s Send reminder button sends, with the invoice and its pay link. Customers without an
              email address are left out and listed for you.
            </p>
          </div>
        )}
        {b.action === 'OVERDUE_ALERT' && (
          <label className="block text-sm"><span className="font-medium">Only customers owing at least (₹, optional)</span>
            <input type="number" min={0} className="input mt-1 w-full" value={String(p.min_amount ?? '')} onChange={e => set('min_amount', e.target.value || undefined)} /></label>
        )}
        {b.action === 'INSIGHTS_ALERT' && (
          <label className="block text-sm"><span className="font-medium">Look at</span>
            <select className="input mt-1 w-full" value={String(p.focus ?? 'all')} onChange={e => set('focus', e.target.value)}>
              <option value="all">Spending, customers’ paying and cash</option>
              <option value="spending">Spending only</option>
              <option value="payers">Customers’ paying only</option>
              <option value="cash">Cash only</option>
            </select>
            <span className="block text-xs mt-1" style={{ color: 'var(--text-muted)' }}>When nothing looks unusual, it says nothing.</span>
          </label>
        )}

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" data-testid="auto-email" checked={p.email === true} onChange={e => set('email', e.target.checked)} />
          {b.action === 'PAYMENT_REMINDERS' ? 'Email me what was sent' : 'Also email it to me at once'}
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>(it is always on your Notifications page)</span>
        </label>

        <label className="block text-sm">
          <span className="font-medium">Name (optional)</span>
          <input className="input mt-1 w-full" data-testid="auto-name" maxLength={120} value={name} placeholder="Named for what it does and when"
            onChange={e => setName(e.target.value)} />
        </label>
      </div>
    </Modal>
  )
}
