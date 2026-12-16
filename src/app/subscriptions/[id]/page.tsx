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

import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { AlertTriangle, ArrowLeft, CalendarClock, Copy, FastForward, Pause, Pencil, Play, Send, Square, Trash2 } from 'lucide-react'
import PlanGate from '@/components/ui/PlanGate'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { Modal } from '@/components/ui/Modal'
import { OutcomeChip, RecurringChip } from '@/components/recurring/RecurringParts'
import { recurringApi } from '@/lib/api/recurring'
import { dayLabel, fill, periodEnd } from '@/lib/recurring'
import { STATUS_LABEL, inr, stateName, todayIST } from '@/lib/money'
import { apiError, formatDate } from '@/lib/utils'
import type { RecurringAction, RecurringDetail } from '@/types/recurring'
import { ChangeNumberButton } from '@/components/numbering/ChangeNumber'

type Ask = 'raise' | 'skip' | 'stop' | 'delete' | null

export default function RecurringSchedulePage() {
  return (
    <PermissionGate anyOf={['SUBSCRIPTIONS_VIEW', 'SUBSCRIPTIONS_ADMIN']} showDenied>
      <PlanGate feature="RECURRING_BILLING"><Schedule /></PlanGate>
    </PermissionGate>
  )
}

function Schedule() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const [ask, setAsk] = useState<Ask>(null)
  const [reason, setReason] = useState('')
  const q = useQuery({ queryKey: ['recurring-one', id], queryFn: () => recurringApi.get(id) })
  const put = (d: RecurringDetail) => {
    qc.setQueryData(['recurring-one', id], d)
    qc.invalidateQueries({ queryKey: ['recurring'] }); qc.invalidateQueries({ queryKey: ['recurring-counts'] })
  }
  const close = () => { setAsk(null); setReason('') }
  const act = useMutation({
    mutationFn: async (what: 'pause' | 'resume' | 'skip' | 'stop') =>
      what === 'pause' ? recurringApi.pause(id) : what === 'resume' ? recurringApi.resume(id)
        : what === 'skip' ? recurringApi.skip(id, reason.trim()) : recurringApi.stop(id, reason.trim()),
    onSuccess: (d, what) => {
      put(d); close()
      if (what === 'resume' && d.status === 'ENDED') toast('Its last invoice day passed while it was paused, so it has finished.')
      else toast.success(what === 'pause' ? 'Paused — no invoices until you resume it' : what === 'resume' ? 'Resumed' : what === 'skip' ? 'That invoice day was skipped' : 'Schedule stopped')
      if (d.lastError && what === 'resume') toast.error(`Today's invoice couldn't be made: ${d.lastError}`, { duration: 8000 })
    },
    onError: e => toast.error(apiError(e, 'That could not be done')),
  })
  const raise = useMutation({
    mutationFn: () => recurringApi.raiseNow(id),
    onSuccess: r => {
      put(r.schedule); close()
      toast.success(`Invoice ${r.invoiceNumber} ${r.outcome === 'SENT' ? 'raised and emailed' : r.outcome === 'ISSUED' ? 'raised and issued' : 'raised as a draft'}`)
      if (r.outcome === 'ISSUED' && r.schedule.mode === 'SEND' && r.detail) toast.error(r.detail, { duration: 8000 })
    },
    onError: e => toast.error(apiError(e, 'The invoice could not be raised')),
  })
  const remove = useMutation({
    mutationFn: () => recurringApi.remove(id),
    onSuccess: () => { toast.success('Schedule deleted'); qc.invalidateQueries({ queryKey: ['recurring'] }); qc.invalidateQueries({ queryKey: ['recurring-counts'] }); router.push('/subscriptions') },
    onError: e => toast.error(apiError(e, 'The schedule could not be deleted')),
  })

  if (q.isError) return <LoadError error={q.error} what="this schedule" onRetry={() => q.refetch()} />
  if (!q.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  const s = q.data
  const has = (a: RecurringAction) => s.actions.includes(a)
  const today = todayIST()
  const next = s.nextDate
  const early = !!next && next > today
  const nextEnd = next ? periodEnd(s.startDate, s.frequency, s.every, s.nextIndex) : ''
  const days = (d: string) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000)
  const busy = act.isPending || raise.isPending || remove.isPending
  const open = s.status === 'ACTIVE' || s.status === 'PAUSED'

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/subscriptions" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />Recurring invoices</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="page-title">{s.title}</h1><RecurringChip status={s.status} label={s.statusLabel} /></div>
          <p className="page-subtitle"><span className="font-mono">{s.scheduleNumber}</span> · {s.customerName} · {s.everyLabel} · {s.runsLabel.toLowerCase()}</p>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="recurring-actions">
          <ChangeNumberButton type="RECURRING_INVOICE" id={s.id} number={s.scheduleNumber} className="btn-ghost h-9 text-sm" />
          {has('RAISE') && <button className={`${s.status === 'ACTIVE' && next && days(next) <= 3 ? 'btn-primary' : 'btn-secondary'} h-9 text-sm`} disabled={busy}
            onClick={() => setAsk('raise')} data-testid="act-raise"><Send className="w-4 h-4" aria-hidden />Raise the next invoice now</button>}
          {has('EDIT') && <Link href={`/subscriptions/${s.id}/edit`} className="btn-secondary h-9 text-sm" data-testid="act-edit"><Pencil className="w-4 h-4" aria-hidden />Edit</Link>}
          {has('PAUSE') && <button className="btn-secondary h-9 text-sm" disabled={busy} onClick={() => act.mutate('pause')} data-testid="act-pause"><Pause className="w-4 h-4" aria-hidden />Pause</button>}
          {has('RESUME') && <button className="btn-primary h-9 text-sm" disabled={busy} onClick={() => act.mutate('resume')} data-testid="act-resume"><Play className="w-4 h-4" aria-hidden />Resume</button>}
          {has('SKIP') && <button className="btn-secondary h-9 text-sm" disabled={busy} onClick={() => setAsk('skip')} data-testid="act-skip"><FastForward className="w-4 h-4" aria-hidden />Skip the next one</button>}
          {has('COPY') && <Link href={`/subscriptions/new?copy=${s.id}`} className="btn-secondary h-9 text-sm" data-testid="act-copy"><Copy className="w-4 h-4" aria-hidden />Copy</Link>}
          {has('STOP') && <button className="btn-ghost h-9 text-sm" disabled={busy} onClick={() => setAsk('stop')} data-testid="act-stop"><Square className="w-4 h-4" aria-hidden />Stop</button>}
          {has('DELETE') && <button className="btn-icon w-9 h-9" aria-label="Delete this schedule" disabled={busy} onClick={() => setAsk('delete')} data-testid="act-delete"><Trash2 size={15} /></button>}
        </div>
      </div>

      {s.lastError && open && (
        <div className="rounded-xl px-4 py-3 flex items-start gap-2 text-sm" style={{ background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.25)' }} role="alert" data-testid="recurring-error">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" style={{ color: '#b91c1c' }} aria-hidden />
          <div>
            <p className="font-semibold">Its last invoice needs attention{s.lastErrorAt ? ` (${formatDate(s.lastErrorAt)})` : ''}</p>
            <p>{s.lastError}</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>An invoice that couldn’t be made is tried again each morning until it is. Put it right — or skip that day.</p>
          </div>
        </div>
      )}
      {s.status === 'PAUSED' && (
        <div className="rounded-xl px-4 py-3 text-sm" style={{ background: 'rgba(180,83,9,0.07)', border: '1px solid rgba(180,83,9,0.25)' }} role="status" data-testid="recurring-paused">
          Paused{s.pausedOn ? ` since ${formatDate(s.pausedOn)}` : ''}: no invoices are made. Resumed, it carries on from its first invoice day from then — the days in between aren’t made up (raise one by hand if it’s owed).
        </div>
      )}
      {s.status === 'STOPPED' && (
        <div className="rounded-xl px-4 py-3 text-sm" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }} role="status">
          Stopped{s.stoppedOn ? ` on ${formatDate(s.stoppedOn)}` : ''}{s.stopReason ? ` — ${s.stopReason}` : ''}. The invoices it made stay as they are.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="recurring-kpis">
        <div className="card">
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Each invoice</p>
          <p className="text-lg font-bold" data-testid="kpi-total">{inr(s.invoiceTotal)}</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{inr(s.taxable)} + GST {inr(s.tax)}</p>
        </div>
        <div className="card">
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Next invoice</p>
          <p className="text-lg font-bold" data-testid="kpi-next">{next && open ? dayLabel(next) : '—'}</p>
          <p className="text-xs" style={{ color: next && open && days(next) < 0 ? '#b91c1c' : 'var(--text-muted)' }}>
            {!open ? s.statusLabel : !next ? 'No more invoice days' : s.status === 'PAUSED' ? 'Waiting while paused' : days(next) === 0 ? 'Today' : days(next) < 0 ? `Due since ${dayLabel(next)}` : `In ${days(next)} day${days(next) === 1 ? '' : 's'}`}</p>
        </div>
        <div className="card">
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Invoices made</p>
          <p className="text-lg font-bold" data-testid="kpi-made">{s.invoicesMade}</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{s.maxInvoices ? `of ${s.maxInvoices}` : `since ${dayLabel(s.startDate)}`}</p>
        </div>
        <div className="card">
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Each invoice is</p>
          <p className="text-sm font-bold" data-testid="kpi-mode">{s.modeLabel}</p>
          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{s.mode === 'SEND' ? `to ${s.emailTo || s.customerEmail || 'the customer'}` : `about ${inr(s.perMonth)} a month`}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card lg:col-span-2" data-testid="recurring-invoice">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h2 className="font-semibold">The invoice</h2>
            {next && open && <span className="text-xs" style={{ color: 'var(--text-muted)' }}>as the one of {dayLabel(next)} will read</span>}
          </div>
          <div className="table-wrap">
            <table className="w-full text-sm">
              <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Item', 'Qty', 'Rate', 'GST'].map(h => <th key={h} className={`table-header ${h === 'Item' ? '' : 'text-right'}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {s.invoice.lineItems.map((l, i) => (
                  <tr key={i} className="table-row" data-testid="recurring-line">
                    <td className="table-cell">{next && open ? fill(l.description, next, nextEnd) : l.description}
                      {l.hsnSacCode ? <span className="text-xs font-mono ml-1.5" style={{ color: 'var(--text-muted)' }}>{l.hsnSacCode}</span> : null}
                      {l.description.includes('{') && next && open && <p className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>{l.description}</p>}
                      {l.longDescription && <p className="text-xs italic whitespace-pre-line mt-0.5" data-testid="recurring-line-about">
                        {next && open ? fill(l.longDescription, next, nextEnd) : l.longDescription}</p>}</td>
                    <td className="table-cell text-right whitespace-nowrap">{Number(l.quantity)}{l.unit ? ` ${l.unit}` : ''}</td>
                    <td className="table-cell text-right whitespace-nowrap font-mono">{inr(l.unitPrice)}{Number(l.discountPct) > 0 ? <span className="text-xs"> −{Number(l.discountPct)}%</span> : null}</td>
                    <td className="table-cell text-right">{Number(l.gstRate)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 text-sm mt-3">
            <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Payment terms</dt><dd>{s.invoice.paymentTerms || "The customer's usual"}</dd></div>
            <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Place of supply</dt><dd>{s.invoice.placeOfSupply ? stateName(s.invoice.placeOfSupply) || s.invoice.placeOfSupply : 'From the customer'}</dd></div>
            {Number(s.invoice.discountAmount) > 0 && <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Discount</dt><dd>{inr(s.invoice.discountAmount!)}</dd></div>}
            {s.invoice.reverseCharge && <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Reverse charge</dt><dd>Yes</dd></div>}
            {s.invoice.customerPoNumber && <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Customer PO</dt><dd>{s.invoice.customerPoNumber}</dd></div>}
            {s.invoice.contractNumber && <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Contract no.</dt><dd>{s.invoice.contractNumber}</dd></div>}
          </dl>
          {s.invoice.notes && <p className="text-sm mt-3" style={{ color: 'var(--text-secondary)' }}><span style={{ color: 'var(--text-muted)' }}>Notes: </span>{next && open ? fill(s.invoice.notes, next, nextEnd) : s.invoice.notes}</p>}
          {(s.invoice.projectId || s.invoice.contractId) && (
            <p className="text-sm mt-2">For {s.invoice.projectId && <Link href={`/projects/${s.invoice.projectId}`} className="underline">its project</Link>}
              {s.invoice.projectId && s.invoice.contractId ? ' and ' : ''}{s.invoice.contractId && <Link href={`/contracts/${s.invoice.contractId}`} className="underline">its contract</Link>}</p>
          )}
        </div>

        <div className="card" data-testid="recurring-upcoming">
          <h2 className="font-semibold mb-2 flex items-center gap-1.5"><CalendarClock size={15} aria-hidden />Coming invoice days</h2>
          {s.upcoming.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{open ? 'No more invoice days — this schedule is at its end.' : `None — the schedule is ${s.statusLabel.toLowerCase()}.`}</p> : (
            <ol className="space-y-1.5 text-sm">
              {s.upcoming.map((d, i) => (
                <li key={d} className="flex items-center justify-between gap-2">
                  <span>{dayLabel(d)}</span>
                  <span className="text-xs" style={{ color: i === 0 && days(d) <= 0 ? '#b91c1c' : 'var(--text-muted)' }}>{i === 0 && s.status === 'PAUSED' ? 'paused' : days(d) === 0 ? 'today' : days(d) < 0 ? 'missed — tried each morning' : `in ${days(d)} days`}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>Made early in the morning of each day (India time). Set up {s.createdAt ? formatDate(s.createdAt) : ''}{s.createdBy ? ` by ${s.createdBy}` : ''}.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }} data-testid="recurring-history">
        <h2 className="font-semibold px-5 pt-4 pb-2">Invoice days done</h2>
        {s.runs.length === 0 ? <p className="text-sm px-5 pb-4" style={{ color: 'var(--text-muted)' }}>None yet{next && open ? ` — the first is on ${dayLabel(next)}` : ''}.</p> : (
          <div className="table-wrap" style={{ border: 0 }}>
            <table className="w-full text-sm">
              <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Day', 'What happened', 'Invoice', 'Total', 'Note'].map(h => <th key={h} className={`table-header ${h === 'Total' ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {s.runs.map(r => (
                  <tr key={r.id} className="table-row" data-testid="recurring-run">
                    <td className="table-cell whitespace-nowrap">{dayLabel(r.date)}</td>
                    <td className="table-cell"><OutcomeChip outcome={r.outcome} label={r.outcomeLabel} /></td>
                    <td className="table-cell whitespace-nowrap">{r.invoiceId && r.invoiceNumber ? <><Link href={`/invoicing/${r.invoiceId}`} className="font-mono underline">{r.invoiceNumber}</Link>
                      {r.invoiceStatus && <span className="text-xs ml-1.5" style={{ color: 'var(--text-muted)' }}>{STATUS_LABEL[r.invoiceStatus] ?? r.invoiceStatus}</span>}</> : '—'}</td>
                    <td className="table-cell text-right font-mono whitespace-nowrap">{r.invoiceTotal != null ? inr(r.invoiceTotal) : '—'}</td>
                    <td className="table-cell text-xs" style={{ color: r.outcome === 'FAILED' ? '#b91c1c' : 'var(--text-muted)' }}>{[r.detail, r.byName ? `by ${r.byName}` : null].filter(Boolean).join(' · ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {ask === 'raise' && next && (
        <Modal open onClose={close} title="Raise the next invoice now?" footer={
          <><button className="btn-secondary h-9" onClick={close}>Cancel</button>
            <button className="btn-primary h-9" disabled={raise.isPending} onClick={() => raise.mutate()} data-testid="confirm-raise">{raise.isPending ? 'Raising…' : 'Raise it'}</button></>}>
          <p className="text-sm">The invoice for {dayLabel(next)} is made now{early ? `, dated today (${dayLabel(today)})` : ''} — {s.mode === 'DRAFT' ? 'as a draft to check' : s.mode === 'ISSUE' ? 'issued'
            : `issued and emailed to ${s.emailTo || s.customerEmail || 'the customer'}`}. {early ? 'That day then counts as done; the schedule goes on from the one after.' : ''}</p>
        </Modal>
      )}
      {ask === 'skip' && next && (
        <Modal open onClose={close} title={`Skip the invoice of ${dayLabel(next)}?`} footer={
          <><button className="btn-secondary h-9" onClick={close}>Cancel</button>
            <button className="btn-primary h-9" disabled={act.isPending} onClick={() => act.mutate('skip')} data-testid="confirm-skip">Skip it</button></>}>
          <p className="text-sm mb-3">No invoice is made for that day; the schedule goes on from the one after{s.maxInvoices ? ' (it still counts toward the number of invoices)' : ''}.</p>
          <label className="label" htmlFor="skip-why">Why (optional)</label>
          <input id="skip-why" className="input h-10" value={reason} maxLength={500} placeholder="A month given free" onChange={e => setReason(e.target.value)} />
        </Modal>
      )}
      {ask === 'stop' && (
        <Modal open onClose={close} title="Stop this schedule for good?" footer={
          <><button className="btn-secondary h-9" onClick={close}>Cancel</button>
            <button className="btn-primary h-9" disabled={act.isPending} onClick={() => act.mutate('stop')} data-testid="confirm-stop">Stop it</button></>}>
          <p className="text-sm mb-3">No more invoices are made. The invoices it made stay as they are. To bill this customer this way again later, copy it to a new schedule.{s.status === 'ACTIVE' ? ' To stop for a while, pause it instead.' : ''}</p>
          <label className="label" htmlFor="stop-why">Why (optional)</label>
          <input id="stop-why" className="input h-10" value={reason} maxLength={500} placeholder="Contract ended" onChange={e => setReason(e.target.value)} />
        </Modal>
      )}
      {ask === 'delete' && (
        <Modal open onClose={close} title="Delete this schedule?" footer={
          <><button className="btn-secondary h-9" onClick={close}>Cancel</button>
            <button className="btn-primary h-9" disabled={remove.isPending} onClick={() => remove.mutate()} data-testid="confirm-delete">Delete</button></>}>
          <p className="text-sm">It has raised no invoices, so nothing else changes.</p>
        </Modal>
      )}
    </div>
  )
}
