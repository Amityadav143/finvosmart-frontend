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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ArrowDown, ArrowUp, CheckCircle2, Circle, FileText, Link2, Pencil, Plus, Receipt, Trash2, Unlink, XCircle } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { LoadError } from '@/components/ui/LoadError'
import { MilestoneModal } from './MilestoneModal'
import { MilestoneChip, TimeChip, hrs } from './ProjectParts'
import { projectsApi, timesheetApi } from '@/lib/api/projects'
import { apiError } from '@/lib/apiError'
import { inr, todayIST } from '@/lib/money'
import { formatDate } from '@/lib/utils'
import { useDebounce } from '@/lib/hooks'
import type { ProjectDetail, ProjectDoc, ProjectDocs, ProjectMilestone } from '@/types/projects'

// ── milestones ────────────────────────────────────────────────────────────────

export function MilestonesTab({ p, onChanged }: { p: ProjectDetail; onChanged: (p: ProjectDetail) => void }) {
  const canEdit = p.actions.includes('MILESTONES')
  const canInvoice = p.actions.includes('INVOICE')
  const [editing, setEditing] = useState<ProjectMilestone | 'new' | null>(null)
  const [removing, setRemoving] = useState<ProjectMilestone | null>(null)
  const status = useMutation({
    mutationFn: (m: ProjectMilestone) => projectsApi.milestoneStatus(p.id, m.id, m.status === 'DONE' ? 'PENDING' : 'DONE'),
    onSuccess: onChanged,
    onError: e => toast.error(apiError(e, 'The milestone could not be changed')),
  })
  const move = useMutation({
    mutationFn: ({ from, to }: { from: number; to: number }) => {
      const ids = p.milestones.map(m => m.id)
      const [x] = ids.splice(from, 1)
      ids.splice(to, 0, x)
      return projectsApi.reorder(p.id, ids)
    },
    onSuccess: onChanged,
    onError: e => toast.error(apiError(e, 'The order could not be changed')),
  })
  const remove = useMutation({
    mutationFn: (m: ProjectMilestone) => projectsApi.deleteMilestone(p.id, m.id),
    onSuccess: d => { setRemoving(null); toast.success('Milestone deleted'); onChanged(d) },
    onError: e => toast.error(apiError(e, 'The milestone could not be deleted')),
  })
  const planned = p.milestones.reduce((s, m) => s + Number(m.amount ?? 0), 0)

  return (
    <section className="card space-y-3" aria-label="Milestones">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Milestones</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {p.milestones.length ? `${p.milestones.filter(m => m.status === 'DONE').length} of ${p.milestones.length} done` : 'Break the work into stages, with dates and what is billed for each'}
            {p.values && planned > 0 ? ` · billing plan ${inr(planned)}${p.contractValue ? ` of ${inr(p.contractValue)}` : ''}` : ''}</p>
        </div>
        {canEdit && <button className="btn-primary h-9 text-sm" onClick={() => setEditing('new')} data-testid="add-milestone"><Plus className="w-4 h-4" aria-hidden />Add a milestone</button>}
      </div>
      {p.values && planned > 0 && p.contractValue != null && Math.abs(planned - Number(p.contractValue)) >= 1 && (
        <p className="text-xs rounded-lg px-3 py-2" style={{ background: 'rgba(245,158,11,0.12)', color: '#92400e' }} data-testid="plan-differs">
          The milestones add up to {inr(planned)}; the contract value is {inr(p.contractValue)}.</p>
      )}
      {p.milestones.length > 0 && (
        <ul className="divide-y" style={{ borderColor: 'var(--border)' }} data-testid="milestones">
          {p.milestones.map((m, i) => {
            const left = m.amount != null ? Number(m.amount) - Number(m.billed ?? 0) : 0
            return (
              <li key={m.id} className="py-2.5 flex flex-wrap items-start gap-3" data-testid="milestone">
                <button type="button" className="mt-0.5" disabled={!canEdit || status.isPending} onClick={() => status.mutate(m)}
                  aria-label={m.status === 'DONE' ? `Mark ${m.title} not done` : `Mark ${m.title} done`} data-testid="milestone-toggle">
                  {m.status === 'DONE' ? <CheckCircle2 size={18} style={{ color: '#15803d' }} /> : <Circle size={18} style={{ color: 'var(--text-muted)' }} />}
                </button>
                <div className="flex-1 min-w-[12rem]">
                  <p className="font-medium" style={{ textDecoration: m.status === 'DONE' ? 'line-through' : undefined, opacity: m.status === 'DONE' ? 0.75 : 1 }}>{m.title}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {[m.ownerName, m.dueDate && `due ${formatDate(m.dueDate)}`, m.completedOn && `done ${formatDate(m.completedOn)}`, m.hours > 0 && hrs(m.hours)].filter(Boolean).join(' · ') || 'No date or owner'}
                    {m.late && <span style={{ color: '#b91c1c', fontWeight: 600 }}> · late</span>}</p>
                  {m.description && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{m.description}</p>}
                </div>
                <MilestoneChip status={m.status} label={m.statusLabel} />
                {p.values && m.amount != null && (
                  <div className="text-right text-xs min-w-[8rem]">
                    <p className="font-semibold text-sm">{inr(m.amount)}</p>
                    <p style={{ color: Number(m.billed ?? 0) >= Number(m.amount) ? '#15803d' : 'var(--text-muted)' }}>
                      {Number(m.billed ?? 0) > 0 ? `billed ${inr(m.billed)}` : 'not billed yet'}</p>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  {canInvoice && <span className="inline-flex justify-end" style={{ minWidth: '5.5rem' }}>{m.amount != null && left > 0.009 && (
                    <Link href={`/invoicing/new?project=${p.id}&milestone=${m.id}`} className="btn-ghost h-8 text-xs" data-testid="milestone-invoice">
                      <FileText size={13} aria-hidden />Invoice</Link>
                  )}</span>}
                  {canEdit && <>
                    <button className="btn-icon w-8 h-8" aria-label={`Move ${m.title} up`} disabled={i === 0 || move.isPending} onClick={() => move.mutate({ from: i, to: i - 1 })}><ArrowUp size={14} /></button>
                    <button className="btn-icon w-8 h-8" aria-label={`Move ${m.title} down`} disabled={i === p.milestones.length - 1 || move.isPending} onClick={() => move.mutate({ from: i, to: i + 1 })}><ArrowDown size={14} /></button>
                    <button className="btn-icon w-8 h-8" aria-label={`Edit ${m.title}`} onClick={() => setEditing(m)}><Pencil size={14} /></button>
                    <button className="btn-icon w-8 h-8" aria-label={`Delete ${m.title}`} onClick={() => setRemoving(m)}><Trash2 size={14} /></button>
                  </>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {editing && <MilestoneModal projectId={p.id} milestone={editing === 'new' ? null : editing} values={p.values} onClose={() => setEditing(null)}
        onSaved={d => { setEditing(null); onChanged(d) }} />}
      {removing && (
        <Modal open onClose={() => setRemoving(null)} title={`Delete “${removing.title}”?`} size="sm">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>A milestone that was invoiced or has time logged against it is kept — mark it done instead.</p>
          <div className="flex justify-end gap-2 mt-4">
            <button className="btn-secondary h-9" onClick={() => setRemoving(null)}>Keep it</button>
            <button className="btn-danger h-9" disabled={remove.isPending} onClick={() => remove.mutate(removing)} data-testid="milestone-delete">Delete</button>
          </div>
        </Modal>
      )}
    </section>
  )
}

// ── time ──────────────────────────────────────────────────────────────────────

export function TimeTab({ p }: { p: ProjectDetail }) {
  const qc = useQueryClient()
  const canApprove = p.actions.includes('APPROVE_TIME')
  const time = useQuery({ queryKey: ['project-time', p.id], queryFn: () => projectsApi.time(p.id) })
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [sendBack, setSendBack] = useState(false)
  const [note, setNote] = useState('')
  const decide = useMutation({
    mutationFn: (action: 'APPROVE' | 'REJECT') => timesheetApi.decide({ ids: Array.from(chosen), action, note: action === 'REJECT' ? note.trim() : null }),
    onSuccess: d => {
      toast.success(`${d.changed} ${d.changed === 1 ? 'line' : 'lines'} done${d.skipped ? `; ${d.skipped} left as they were` : ''}`)
      setChosen(new Set()); setSendBack(false); setNote('')
      qc.invalidateQueries({ queryKey: ['project-time', p.id] }); qc.invalidateQueries({ queryKey: ['project', p.id] })
    },
    onError: e => toast.error(apiError(e, 'The hours could not be decided')),
  })
  if (time.isError) return <LoadError error={time.error} what="the time on this project" onRetry={() => time.refetch()} />
  if (!time.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  const t = time.data
  const waiting = t.entries.filter(e => e.status === 'SUBMITTED')
  const toggle = (id: string) => setChosen(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[['Logged', hrs(t.totals.logged), p.estimatedHours ? `of ${hrs(p.estimatedHours)} planned` : 'not counting lines sent back'],
          ['Approved', hrs(t.totals.approved), p.values && p.costRate ? `${inr(Number(t.totals.approved) * Number(p.costRate))} at cost` : ''],
          ['Waiting for approval', hrs(t.totals.waiting), ''],
          ['Billable, approved', hrs(t.totals.billableApproved), t.totals.billableValue != null ? `${inr(t.totals.billableValue)} at the billing rate` : '']].map(([k, v, sub]) => (
          <div key={k} className="card"><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{k}</p><p className="text-lg font-bold">{v}</p>
            {sub && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{sub}</p>}</div>
        ))}
      </div>
      {p.actions.includes('INVOICE') && p.billingRate != null && <BillTime p={p} />}
      {t.people.length > 0 && (
        <section className="card" aria-label="By person">
          <h3 className="font-semibold text-sm mb-2">{t.everyone ? 'By person' : 'Your hours'}</h3>
          <table className="w-full text-sm"><tbody>
            {t.people.map(x => (
              <tr key={x.userId} className="table-row"><td className="table-cell">{x.name}</td>
                <td className="table-cell text-right">{hrs(x.hours)}</td>
                <td className="table-cell text-right text-xs" style={{ color: 'var(--text-muted)' }}>{hrs(x.approved)} approved · {hrs(x.waiting)} waiting</td></tr>
            ))}
          </tbody></table>
        </section>
      )}
      <section className="card space-y-2" aria-label="Lines of time">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-sm">{t.everyone ? 'Lines of time' : 'Your lines of time'}</h3>
          <div className="flex gap-2">
            {canApprove && waiting.length > 0 && <button className="btn-ghost h-8 text-xs" onClick={() => setChosen(new Set(waiting.map(w => w.id)))}>Choose all waiting</button>}
            <Link href="/timesheet" className="btn-secondary h-8 text-xs">Open my timesheet</Link>
          </div>
        </div>
        {t.entries.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No hours logged yet. Hours are logged week by week on the timesheet.</p> : (
          <div className="table-wrap"><table className="w-full text-sm" data-testid="project-time-lines">
            <thead><tr>{[canApprove ? '' : null, 'Day', 'Person', 'Milestone', 'Hours', 'Billable', 'Status', 'Note'].filter(h => h !== null).map(h =>
              <th key={h || 'pick'} className={`table-header ${h === 'Hours' ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
            <tbody>{t.entries.map(e => (
              <tr key={e.id} className="table-row">
                {canApprove && <td className="table-cell">{e.status === 'SUBMITTED' &&
                  <input type="checkbox" checked={chosen.has(e.id)} onChange={() => toggle(e.id)} aria-label={`Choose ${e.person}'s ${hrs(e.hours)} on ${formatDate(e.date)}`} />}</td>}
                <td className="table-cell whitespace-nowrap">{formatDate(e.date)}</td>
                <td className="table-cell">{e.person}</td>
                <td className="table-cell">{e.milestoneTitle ?? '—'}</td>
                <td className="table-cell text-right">{hrs(e.hours)}</td>
                <td className="table-cell">{e.billable ? 'Yes' : 'No'}</td>
                <td className="table-cell"><TimeChip status={e.status} label={e.statusLabel} /></td>
                <td className="table-cell text-xs">{e.note ?? ''}{e.decisionNote && <span className="block" style={{ color: '#b91c1c' }}>{e.decisionNote}</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {canApprove && chosen.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1" data-testid="time-decide">
            <span className="text-sm">{chosen.size} chosen</span>
            <button className="btn-primary h-9 text-sm" disabled={decide.isPending} onClick={() => decide.mutate('APPROVE')}><CheckCircle2 size={14} aria-hidden />Approve</button>
            <button className="btn-secondary h-9 text-sm" disabled={decide.isPending} onClick={() => setSendBack(true)}><XCircle size={14} aria-hidden />Send back</button>
          </div>
        )}
      </section>
      {sendBack && (
        <Modal open onClose={() => setSendBack(false)} title="Send the hours back" size="sm">
          <label className="label label-required" htmlFor="tt-note">Why — so they can be put right</label>
          <textarea id="tt-note" className="input" rows={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)} />
          <div className="flex justify-end gap-2 mt-3">
            <button className="btn-secondary h-9" onClick={() => setSendBack(false)}>Cancel</button>
            <button className="btn-primary h-9" disabled={!note.trim() || decide.isPending} onClick={() => decide.mutate('REJECT')}>Send back</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** The first and last day of the month before the one a day is in (yyyy-mm-dd). */
function lastMonth(day: string) {
  const y = Number(day.slice(0, 4)), m = Number(day.slice(5, 7))
  const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1
  const last = new Date(Date.UTC(py, pm, 0)).getUTCDate()
  const mm = String(pm).padStart(2, '0')
  return { from: `${py}-${mm}-01`, to: `${py}-${mm}-${String(last).padStart(2, '0')}` }
}

/** Billable approved hours between two days, at the billing rate — and an invoice for them. */
function BillTime({ p }: { p: ProjectDetail }) {
  const today = todayIST()
  // early in a month (to the 10th) last month's hours are the ones to bill; later, this month's so far
  const [from, setFrom] = useState(() => (Number(today.slice(8, 10)) <= 10 ? lastMonth(today).from : today.slice(0, 8) + '01'))
  const [to, setTo] = useState(() => (Number(today.slice(8, 10)) <= 10 ? lastMonth(today).to : today))
  const ok = !!from && !!to && from <= to
  const q = useQuery({ queryKey: ['billable-time', p.id, from, to], queryFn: () => projectsApi.billableTime(p.id, from, to), enabled: ok })
  return (
    <section className="card flex flex-wrap items-end gap-3" aria-label="Invoice the time" data-testid="bill-time">
      <div><label className="label" htmlFor="bt-from">Bill hours from</label><input id="bt-from" type="date" className="input h-9" value={from} onChange={e => setFrom(e.target.value)} /></div>
      <div><label className="label" htmlFor="bt-to">to</label><input id="bt-to" type="date" className="input h-9" value={to} min={from} onChange={e => setTo(e.target.value)} /></div>
      <p className="text-sm flex-1 min-w-[12rem]">{q.data ? <>{hrs(q.data.hours)} billable, approved{q.data.amount != null ? <> · <b>{inr(q.data.amount)}</b> at {inr(q.data.rate)}/hour</> : ''}</> : ok ? '…' : 'Choose the days'}</p>
      <Link href={`/invoicing/new?project=${p.id}&from=${from}&to=${to}`} className="btn-primary h-9 text-sm"
        aria-disabled={!q.data || Number(q.data.hours) <= 0} onClick={e => { if (!q.data || Number(q.data.hours) <= 0) e.preventDefault() }}
        style={{ opacity: !q.data || Number(q.data.hours) <= 0 ? 0.5 : 1 }} data-testid="bill-time-invoice"><FileText size={14} aria-hidden />Make the invoice</Link>
    </section>
  )
}

// ── billing and costs ─────────────────────────────────────────────────────────

/** Where a document opens: an invoice or note on the sales side, a bill or supplier's note, a purchase order. */
const docHref = (table: 'INVOICE' | 'BILL' | null, d: ProjectDoc) =>
  table === 'INVOICE' ? `/invoicing/${d.id}` : table === 'BILL' ? `/purchases/bills/${d.id}` : `/procurement/orders?open=${d.id}`

export function MoneyTab({ p }: { p: ProjectDetail }) {
  const qc = useQueryClient()
  const docs = useQuery({ queryKey: ['project-docs', p.id], queryFn: () => projectsApi.documents(p.id) })
  const canLink = p.actions.includes('LINK')
  const [linking, setLinking] = useState<'INVOICE' | 'BILL' | null>(null)
  const unlink = useMutation({
    mutationFn: ({ kind, id }: { kind: 'INVOICE' | 'BILL'; id: string }) => projectsApi.unlink(p.id, kind, id),
    onSuccess: d => { qc.setQueryData(['project-docs', p.id], d); qc.invalidateQueries({ queryKey: ['project', p.id] }); toast.success('Taken off the project') },
    onError: e => toast.error(apiError(e, 'It could not be taken off')),
  })
  if (docs.isError) return <LoadError error={docs.error} what="the project's invoices and bills" onRetry={() => docs.refetch()} />
  if (!docs.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  const d = docs.data
  const m = p.money
  return (
    <div className="space-y-4">
      {m && (
        <section className="card grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm" aria-label="Where the money stands" data-testid="project-money">
          {[['Invoiced (with GST)', inr(m.invoiced)], ['Received', inr(m.received)], ['Still due', inr(m.outstanding)],
            ['Bills and expenses', inr(m.billCosts)], ...(m.labourCost != null ? [['Approved time at cost', inr(m.labourCost)]] : []),
            ['Costs', inr(m.costs)], ['Margin (before GST)', `${inr(m.margin)}${m.marginPct != null ? ` · ${m.marginPct}%` : ''}`],
            ...(m.unbilled != null ? [['Left to bill', inr(m.unbilled)]] : [])].map(([k, v]) => (
            <div key={k}><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{k}</p><p className="font-semibold">{v}</p></div>
          ))}
        </section>
      )}
      {d.invoicesShown && <DocTable title="Invoices, quotations and notes" docs={d.invoices} kind="INVOICE" canLink={canLink} onLink={() => setLinking('INVOICE')}
        onUnlink={id => unlink.mutate({ kind: 'INVOICE', id })} make={p.actions.includes('INVOICE') ? `/invoicing/new?project=${p.id}` : null} />}
      {d.billsShown && <DocTable title="Bills and expenses" docs={d.bills} kind="BILL" canLink={canLink} onLink={() => setLinking('BILL')}
        onUnlink={id => unlink.mutate({ kind: 'BILL', id })} make={p.actions.includes('BILL') ? `/purchases/bills/new?project=${p.id}` : null} />}
      {d.billsShown && d.orders.length > 0 && <DocTable title="Purchase orders" docs={d.orders} kind={null} canLink={false} />}
      {linking && <LinkModal p={p} kind={linking} onClose={() => setLinking(null)} onDone={docs2 => {
        qc.setQueryData(['project-docs', p.id], docs2); qc.invalidateQueries({ queryKey: ['project', p.id] }); setLinking(null)
      }} />}
    </div>
  )
}

function DocTable({ title, docs, kind, canLink, onLink, onUnlink, make }: {
  title: string; docs: ProjectDoc[]; kind: 'INVOICE' | 'BILL' | null; canLink: boolean; onLink?: () => void; onUnlink?: (id: string) => void; make?: string | null
}) {
  return (
    <section className="card space-y-2" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-sm">{title} <span style={{ color: 'var(--text-muted)' }}>({docs.length})</span></h3>
        <div className="flex gap-2">
          {canLink && kind && <button className="btn-ghost h-8 text-xs" onClick={onLink} data-testid={`link-${kind.toLowerCase()}`}><Link2 size={13} aria-hidden />Put one made earlier on it</button>}
          {make && <Link href={make} className="btn-secondary h-8 text-xs">{kind === 'BILL' ? <><Receipt size={13} aria-hidden />Record a bill</> : <><Plus size={13} aria-hidden />New invoice</>}</Link>}
        </div>
      </div>
      {docs.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>None yet.</p> : (
        <div className="table-wrap"><table className="w-full text-sm">
          <thead><tr>{['Number', 'Kind', 'Date', 'Party', 'Status', 'Before GST', 'Total', 'Due', ''].map(h =>
            <th key={h || 'x'} className={`table-header ${['Before GST', 'Total', 'Due'].includes(h) ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>{docs.map(x => (
            <tr key={x.id} className="table-row" style={{ opacity: ['DRAFT', 'CANCELLED'].includes(x.status) ? 0.65 : 1 }}>
              <td className="table-cell font-mono text-xs"><Link href={docHref(kind, x)} className="hover:underline">{x.number}</Link></td>
              <td className="table-cell">{x.kindLabel}{x.milestoneTitle ? <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{x.milestoneTitle}</span> : null}</td>
              <td className="table-cell whitespace-nowrap">{x.date ? formatDate(x.date) : '—'}</td>
              <td className="table-cell">{x.party ?? '—'}</td>
              <td className="table-cell text-xs">{x.status.replace(/_/g, ' ').toLowerCase()}</td>
              <td className="table-cell text-right">{x.taxable != null ? inr(x.taxable) : '—'}</td>
              <td className="table-cell text-right">{x.total != null ? inr(x.total) : '—'}</td>
              <td className="table-cell text-right">{x.outstanding != null ? inr(x.outstanding) : '—'}</td>
              <td className="table-cell">{canLink && kind && onUnlink &&
                <button className="btn-icon w-7 h-7" aria-label={`Take ${x.number} off the project`} onClick={() => onUnlink(x.id)}><Unlink size={13} /></button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  )
}

function LinkModal({ p, kind, onClose, onDone }: { p: ProjectDetail; kind: 'INVOICE' | 'BILL'; onClose: () => void; onDone: (d: ProjectDocs) => void }) {
  const [text, setText] = useState('')
  const q = useDebounce(text, 250)
  const found = useQuery({ queryKey: ['linkable', p.id, kind, q], queryFn: () => projectsApi.linkable(p.id, kind, q.trim()) })
  const link = useMutation({
    mutationFn: (id: string) => projectsApi.link(p.id, kind, id),
    onSuccess: d => { toast.success('Put on the project'); onDone(d) },
    onError: e => toast.error(apiError(e, 'It could not be put on the project')),
  })
  return (
    <Modal open onClose={onClose} title={kind === 'BILL' ? 'Put a bill on this project' : 'Put an invoice on this project'}
      subtitle={kind === 'INVOICE' && p.customerName ? `${p.customerName}'s documents on no project` : 'Documents on no project yet'}>
      <input className="input h-10 mb-3" placeholder={kind === 'BILL' ? 'Bill number or supplier' : 'Invoice number or customer'} value={text} autoFocus
        onChange={e => setText(e.target.value)} aria-label="Find the document" />
      {found.isError ? <p className="text-sm" style={{ color: '#b91c1c' }}>{apiError(found.error, 'They could not be found')}</p>
        : !found.data ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Looking…</p>
        : found.data.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nothing found.</p> : (
          <ul className="space-y-1.5 max-h-80 overflow-auto" data-testid="linkable">
            {found.data.map(x => (
              <li key={x.id} className="rounded-xl px-3 py-2 text-sm flex items-center gap-3" style={{ background: 'var(--bg-surface)' }}>
                <div className="flex-1 min-w-0"><p className="font-medium">{x.number} <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{x.kindLabel}</span></p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{[x.party, x.date && formatDate(x.date), x.total != null && inr(x.total)].filter(Boolean).join(' · ')}</p></div>
                <button className="btn-secondary h-8 text-xs" disabled={link.isPending} onClick={() => link.mutate(x.id)}>Put on it</button>
              </li>
            ))}
          </ul>
        )}
    </Modal>
  )
}

