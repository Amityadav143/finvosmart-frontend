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
import { AlertTriangle, ArrowLeft, BellRing, CheckCircle2, FileText, History, Pencil, Receipt, RefreshCw, Send, Trash2, Undo2, XCircle } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { ContractForm } from '@/components/contracts/ContractForm'
import { ContractFiles } from '@/components/contracts/ContractFiles'
import { ContractChip, PARTY_WORD, daysLeftText, money, sameTermEnd } from '@/components/contracts/ContractParts'
import { ProjectChip } from '@/components/projects/ProjectParts'
import { contractsApi } from '@/lib/api/contracts'
import { apiError } from '@/lib/apiError'
import { todayIST } from '@/lib/money'
import { formatDate } from '@/lib/utils'
import type { ContractDetail } from '@/types/contracts'
import { ChangeNumberButton } from '@/components/numbering/ChangeNumber'
import type { ProjectDoc, ProjectStatus } from '@/types/projects'

type Step = 'activate' | 'renew' | 'terminate' | 'delete' | null

export default function ContractPage() {
  return (
    <PermissionGate anyOf={['CONTRACT_VIEW', 'CONTRACT_MANAGE', 'SETTINGS_COMPANY', 'FINANCE_VIEW', 'PROCUREMENT_VIEW']} showDenied>
      <Contract />
    </PermissionGate>
  )
}

function Contract() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [step, setStep] = useState<Step>(null)
  const q = useQuery({ queryKey: ['contract', id], queryFn: () => contractsApi.get(id) })
  const put = (c: ContractDetail) => {
    qc.setQueryData(['contract', c.id], c)
    qc.invalidateQueries({ queryKey: ['contracts'] }); qc.invalidateQueries({ queryKey: ['contracts-counts'] }); qc.invalidateQueries({ queryKey: ['contracts-expiring'] })
  }
  const simple = useMutation({
    mutationFn: (what: 'review' | 'draft') => (what === 'review' ? contractsApi.review(id) : contractsApi.backToDraft(id)),
    onSuccess: (c, what) => { put(c); toast.success(what === 'review' ? 'Sent for review' : 'Back to draft') },
    onError: e => toast.error(apiError(e, 'The contract could not be moved')),
  })
  if (q.isError) return <LoadError error={q.error} what="this contract" onRetry={() => q.refetch()} />
  if (!q.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  const c = q.data
  const a = (x: string) => c.actions.includes(x as any)
  const left = daysLeftText(c.daysLeft, c.status)
  const facts: [string, React.ReactNode][] = [
    ['With', <>{c.partyName}{c.partyType && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{PARTY_WORD[c.partyType]}{c.partyGstin ? ` · ${c.partyGstin}` : ''}</span>}</>],
    ['Term', <>{formatDate(c.startDate)} → {c.endDate ? formatDate(c.endDate) : 'no end date'}{left && <span className="block text-xs" style={{ color: left.color, fontWeight: 600 }}>{left.text}</span>}</>],
    ['Signed', c.signedDate ? formatDate(c.signedDate) : '—'],
    ['Value (before GST)', money(c.contractValue, c.currency)],
    ['Billed', c.billing.frequencyLabel],
    ['Reminder', `${c.renewalReminderDays} days before the end`],
    ['Notice period', c.noticePeriodDays != null ? `${c.noticePeriodDays} days${c.noticeBy ? ` — by ${formatDate(c.noticeBy)}` : ''}` : '—'],
    ['Renews by itself', c.autoRenew ? 'Yes, for the same term' : 'No'],
    ['Looked after by', c.ownerName ?? '—'],
    ['Payment terms', c.paymentTerms ?? '—'],
  ]

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/contracts" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />Contracts</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="page-title">{c.title}</h1><ContractChip status={c.status} label={c.statusLabel} /></div>
          <p className="page-subtitle"><span className="font-mono">{c.contractNumber ?? '—'}</span> · {c.typeLabel}{c.createdBy ? ` · made by ${c.createdBy}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="contract-actions">
          {c.contractNumber && <ChangeNumberButton type="CONTRACT" id={c.id} number={c.contractNumber} className="btn-ghost h-9" />}
          {a('ACTIVATE') && <button className="btn-primary h-9 text-sm" onClick={() => setStep('activate')} data-testid="contract-activate"><CheckCircle2 size={15} aria-hidden />Signed — make active</button>}
          {a('REVIEW') && <button className="btn-secondary h-9 text-sm" disabled={simple.isPending} onClick={() => simple.mutate('review')} data-testid="contract-review"><Send size={15} aria-hidden />Send for review</button>}
          {a('DRAFT') && <button className="btn-secondary h-9 text-sm" disabled={simple.isPending} onClick={() => simple.mutate('draft')}><Undo2 size={15} aria-hidden />Back to draft</button>}
          {a('RENEW') && <button className={`${c.reminderDue || c.status === 'EXPIRED' ? 'btn-primary' : 'btn-secondary'} h-9 text-sm`} onClick={() => setStep('renew')}
            data-testid="contract-renew"><RefreshCw size={15} aria-hidden />Renew</button>}
          {a('EDIT') && <button className="btn-secondary h-9 text-sm" onClick={() => setEditing(true)} data-testid="contract-edit"><Pencil size={15} aria-hidden />Edit</button>}
          {a('INVOICE') && <Link href={`/invoicing/new?contract=${c.id}`} className="btn-secondary h-9 text-sm" data-testid="contract-invoice"><FileText size={15} aria-hidden />Invoice</Link>}
          {a('BILL') && <Link href={`/purchases/bills/new?contract=${c.id}`} className="btn-secondary h-9 text-sm"><Receipt size={15} aria-hidden />Record their bill</Link>}
          {a('TERMINATE') && <button className="btn-ghost h-9 text-sm" onClick={() => setStep('terminate')} data-testid="contract-terminate"><XCircle size={15} aria-hidden />End early</button>}
          {a('DELETE') && <button className="btn-icon w-9 h-9" aria-label="Delete this contract" onClick={() => setStep('delete')}><Trash2 size={15} /></button>}
        </div>
      </div>

      {c.reminderDue && (
        <div className="rounded-xl px-4 py-3 text-sm flex items-start gap-2" role="status" style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.3)', color: '#92400e' }} data-testid="contract-due">
          <BellRing size={16} className="mt-0.5 flex-shrink-0" aria-hidden />
          <span>Ends on {c.endDate ? formatDate(c.endDate) : ''}{left ? ` (${left.text})` : ''}.
            {c.noticeBy && (c.noticeBy < todayIST() ? ` The notice deadline (${formatDate(c.noticeBy)}) has passed.` : ` Give notice by ${formatDate(c.noticeBy)} if it is to end.`)}
            {c.autoRenew ? ' It renews by itself unless ended.' : ' Renew it if the work goes on.'}</span>
        </div>
      )}
      {c.status === 'EXPIRED' && !c.renewedBy && (
        <div className="rounded-xl px-4 py-3 text-sm flex items-center gap-2" role="status" style={{ background: 'rgba(220,38,38,0.07)', border: '1px solid rgba(220,38,38,0.25)', color: '#991b1b' }}>
          <AlertTriangle size={16} aria-hidden />Expired{c.endDate ? ` on ${formatDate(c.endDate)}` : ''}. Renew it if the work goes on.</div>
      )}
      {(c.renewedFrom || c.renewedBy) && (
        <div className="card text-sm flex flex-wrap gap-x-6 gap-y-1" data-testid="contract-renewals">
          {c.renewedFrom && <span>Renews <Link href={`/contracts/${c.renewedFrom.id}`} className="underline font-mono" style={{ color: 'var(--gold)' }}>{c.renewedFrom.contractNumber}</Link>
            {c.renewedFrom.endDate ? ` (ended ${formatDate(c.renewedFrom.endDate)})` : ''}</span>}
          {c.renewedBy && <span>Renewed as <Link href={`/contracts/${c.renewedBy.id}`} className="underline font-mono" style={{ color: 'var(--gold)' }}>{c.renewedBy.contractNumber}</Link>
            {' '}({c.renewedBy.statusLabel.toLowerCase()}{c.renewedBy.endDate ? `, to ${formatDate(c.renewedBy.endDate)}` : ''})</span>}
        </div>
      )}
      {c.status === 'TERMINATED' && (
        <div className="card text-sm" style={{ color: 'var(--text-secondary)' }}>Ended early{c.terminatedOn ? ` on ${formatDate(c.terminatedOn)}` : ''}{c.terminationReason ? `: ${c.terminationReason}` : ''}</div>
      )}

      <dl className="card grid grid-cols-2 lg:grid-cols-5 gap-3 text-sm" data-testid="contract-facts">
        {facts.map(([k, v]) => <div key={k}><dt className="text-xs" style={{ color: 'var(--text-muted)' }}>{k}</dt><dd className="font-medium">{v}</dd></div>)}
      </dl>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <Billing c={c} />
          <ContractFiles contractId={c.id} files={c.documents} canEdit={a('FILES')} onChanged={() => q.refetch()} />
          {(c.keyTerms || c.description) && (
            <section className="card space-y-2 text-sm" aria-label="Terms">
              {c.keyTerms && <div><h3 className="font-semibold text-sm mb-1">Key terms</h3><p className="whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>{c.keyTerms}</p></div>}
              {c.description && <div><h3 className="font-semibold text-sm mb-1">Notes</h3><p className="whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>{c.description}</p></div>}
            </section>
          )}
          {/* (only for those who may see them: billing.shown — else "none yet" would say what isn't so) */}
          <Docs title="Invoices under it" docs={c.invoices} href={d => `/invoicing/${d.id}`} show={(c.partyType === 'CUSTOMER' && c.billing.shown) || c.invoices.length > 0} />
          <Docs title="Bills under it" docs={c.bills} href={d => `/purchases/bills/${d.id}`} show={(c.partyType === 'VENDOR' && c.billing.shown) || c.bills.length > 0} />
          {c.projects.length > 0 && (
            <section className="card text-sm" aria-label="Projects">
              <h3 className="font-semibold text-sm mb-2">Projects done under it</h3>
              <ul className="space-y-1">{c.projects.map(p => <li key={p.id} className="flex items-center gap-2"><Link href={`/projects/${p.id}`} className="hover:underline">
                <span className="font-mono text-xs">{p.projectCode}</span> {p.name}</Link><ProjectChip status={p.status as ProjectStatus} label={p.status.replace('_', ' ').toLowerCase()} /></li>)}</ul>
            </section>
          )}
        </div>
        <section className="card" aria-label="History" data-testid="contract-history">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5"><History size={14} aria-hidden />History</h3>
          {c.events.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nothing yet.</p> : (
            <ol className="space-y-3">
              {c.events.map((e, i) => (
                <li key={i} className="text-sm pl-3" style={{ borderLeft: '2px solid var(--border)' }}>
                  <p className="font-medium">{e.label}</p>
                  {e.detail && <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{e.detail}</p>}
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatDate(e.at, 'dd MMM yyyy, HH:mm')}{e.by ? ` · ${e.by}` : ''}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {editing && <ContractForm contract={c} onClose={() => setEditing(false)} onSaved={x => { put(x); setEditing(false) }} />}
      {step === 'activate' && <Activate c={c} onClose={() => setStep(null)} onDone={x => { put(x); setStep(null) }} />}
      {step === 'renew' && <Renew c={c} onClose={() => setStep(null)} onDone={x => { put(x); setStep(null); qc.invalidateQueries({ queryKey: ['contract', c.id] }); router.push(`/contracts/${x.id}`) }} />}
      {step === 'terminate' && <Terminate c={c} onClose={() => setStep(null)} onDone={x => { put(x); setStep(null) }} />}
      {step === 'delete' && <Delete c={c} onClose={() => setStep(null)} onDone={() => { qc.invalidateQueries({ queryKey: ['contracts'] }); router.push('/contracts') }} />}
    </div>
  )
}

function Billing({ c }: { c: ContractDetail }) {
  const b = c.billing
  if (!b.plan.length && !(b.shown && b.billed)) return null
  const word = b.side === 'VENDOR' ? 'Billed to you' : 'Invoiced'
  let cum = 0
  return (
    <section className="card space-y-3" aria-label="Billing" data-testid="contract-billing">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-sm">Billing — {b.frequencyLabel.toLowerCase()}</h3>
        {b.shown && b.billed != null && <p className="text-sm">{word} <b>{money(b.billed, c.currency)}</b>{c.contractValue ? ` of ${money(c.contractValue, c.currency)}` : ''}</p>}
      </div>
      {b.shown && b.behind != null && b.behind > 0 && (
        <p className="text-sm rounded-lg px-3 py-2" style={{ background: 'rgba(220,38,38,0.07)', color: '#991b1b' }} data-testid="billing-behind">
          {money(b.behind, c.currency)} was due by today and not yet {b.side === 'VENDOR' ? 'billed by them' : 'invoiced'}.</p>
      )}
      {b.next && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Next: instalment {b.next.no}, {money(b.nextLeft ?? b.next.amount, c.currency)} on {formatDate(b.next.due)}
        {c.actions.includes('INVOICE') && <> — <Link href={`/invoicing/new?contract=${c.id}&instalment=${b.next.no}`} className="underline" style={{ color: 'var(--gold)' }}>invoice it</Link></>}</p>}
      {b.plan.length > 0 && (
        <div className="table-wrap"><table className="w-full text-sm">
          <thead><tr>{['#', 'Due', 'Amount', ''].map(h => <th key={h || 'x'} className={`table-header ${h === 'Amount' ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>{b.plan.map(i => {
            cum += Number(i.amount)
            const covered = b.shown && b.billed != null && Number(b.billed) + 0.005 >= cum
            const due = i.due <= todayIST()
            return (
              <tr key={i.no} className="table-row">
                <td className="table-cell">{i.no}</td><td className="table-cell">{formatDate(i.due)}</td>
                <td className="table-cell text-right">{money(i.amount, c.currency)}</td>
                <td className="table-cell text-xs">{covered ? <span style={{ color: '#15803d' }}>billed</span> : due ? <span style={{ color: b.shown ? '#b91c1c' : 'var(--text-muted)' }}>{b.shown ? 'due' : 'its day has come'}</span> : ''}</td>
              </tr>
            )
          })}</tbody>
        </table></div>
      )}
    </section>
  )
}

function Docs({ title, docs, href, show }: { title: string; docs: ProjectDoc[]; href: (d: ProjectDoc) => string; show: boolean }) {
  if (!show) return null
  return (
    <section className="card space-y-2" aria-label={title}>
      <h3 className="font-semibold text-sm">{title} <span style={{ color: 'var(--text-muted)' }}>({docs.length})</span></h3>
      {docs.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>None yet — choose this contract on the invoice or bill.</p> : (
        <div className="table-wrap"><table className="w-full text-sm">
          <thead><tr>{['Number', 'Kind', 'Date', 'Status', 'Before GST', 'Total'].map(h => <th key={h} className={`table-header ${['Before GST', 'Total'].includes(h) ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>{docs.map(d => (
            <tr key={d.id} className="table-row">
              <td className="table-cell font-mono text-xs"><Link href={href(d)} className="hover:underline">{d.number}</Link></td>
              <td className="table-cell">{d.kindLabel}</td><td className="table-cell">{d.date ? formatDate(d.date) : '—'}</td>
              <td className="table-cell text-xs">{d.status.toLowerCase()}</td>
              <td className="table-cell text-right">{money(d.taxable)}</td><td className="table-cell text-right">{money(d.total)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  )
}

function Activate({ c, onClose, onDone }: { c: ContractDetail; onClose: () => void; onDone: (c: ContractDetail) => void }) {
  const [signed, setSigned] = useState(todayIST())
  const go = useMutation({
    mutationFn: () => contractsApi.activate(c.id, { signedDate: signed }),
    onSuccess: x => { toast.success(x.status === 'EXPIRED' ? 'Recorded — it has already ended' : 'Contract active'); onDone(x) },
    onError: e => toast.error(apiError(e, 'The contract could not be made active')),
  })
  return (
    <Modal open onClose={onClose} title="Signed — make it active" size="sm">
      <label className="label label-required" htmlFor="ca-signed">Signed on</label>
      <input id="ca-signed" type="date" className="input h-10" value={signed} max={todayIST()} onChange={e => setSigned(e.target.value)} />
      <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>Reminders start {c.renewalReminderDays} days before it ends. Add the signed copy under Files.</p>
      <div className="flex justify-end gap-2 mt-4">
        <button className="btn-secondary h-9" onClick={onClose}>Cancel</button>
        <button className="btn-primary h-9" disabled={!signed || go.isPending} onClick={() => go.mutate()} data-testid="activate-confirm">Make active</button>
      </div>
    </Modal>
  )
}

function Renew({ c, onClose, onDone }: { c: ContractDetail; onClose: () => void; onDone: (c: ContractDetail) => void }) {
  const next = (d: string) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  const start0 = c.endDate ? next(c.endDate) : todayIST()
  const [start, setStart] = useState(start0)
  const [end, setEnd] = useState(c.endDate ? sameTermEnd(c.startDate, c.endDate, start0) : '')
  const [value, setValue] = useState(c.contractValue != null ? String(c.contractValue) : '')
  const [activate, setActivate] = useState(false)
  const bad = !end ? 'Enter the new end date' : end < start ? 'It can’t end before it starts' : c.endDate && start <= c.endDate ? 'The renewal starts after the current term ends' : null
  const go = useMutation({
    mutationFn: () => contractsApi.renew(c.id, { startDate: start, endDate: end, contractValue: value.trim() === '' ? null : Number(value), activate }),
    onSuccess: x => { toast.success(`Renewed as ${x.contractNumber}`); onDone(x) },
    onError: e => toast.error(apiError(e, 'The contract could not be renewed')),
  })
  return (
    <Modal open onClose={onClose} title={`Renew ${c.contractNumber ?? 'the contract'}`} subtitle="A new contract for the next term, with the same party and terms; this one is marked renewed">
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label label-required" htmlFor="cr-start">New term starts</label>
          <input id="cr-start" type="date" className="input h-10" value={start} onChange={e => setStart(e.target.value)} /></div>
        <div><label className="label label-required" htmlFor="cr-end">Ends</label>
          <input id="cr-end" type="date" className="input h-10" value={end} min={start} onChange={e => setEnd(e.target.value)} data-testid="renew-end" /></div>
        <div className="col-span-2"><label className="label" htmlFor="cr-value">Value (before GST)</label>
          <input id="cr-value" type="number" min="0" step="0.01" className="input h-10" value={value} onChange={e => setValue(e.target.value)} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm mt-3"><input type="checkbox" checked={activate} onChange={e => setActivate(e.target.checked)} />
        Already signed — make the renewal active now (else it is a draft to sign)</label>
      {bad && <p className="text-xs mt-2" style={{ color: '#b91c1c' }}>{bad}</p>}
      <div className="flex justify-end gap-2 mt-4">
        <button className="btn-secondary h-9" onClick={onClose}>Cancel</button>
        <button className="btn-primary h-9" disabled={!!bad || go.isPending} onClick={() => go.mutate()} data-testid="renew-confirm"><RefreshCw size={14} aria-hidden />Renew</button>
      </div>
    </Modal>
  )
}

function Terminate({ c, onClose, onDone }: { c: ContractDetail; onClose: () => void; onDone: (c: ContractDetail) => void }) {
  const [on, setOn] = useState(todayIST())
  const [reason, setReason] = useState('')
  const go = useMutation({
    mutationFn: () => contractsApi.terminate(c.id, { endedOn: on, reason: reason.trim() }),
    onSuccess: x => { toast.success('Contract ended'); onDone(x) },
    onError: e => toast.error(apiError(e, 'The contract could not be ended')),
  })
  return (
    <Modal open onClose={onClose} title="End this contract early?" size="sm">
      <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>It is marked ended and drops out of reminders and automatic renewal. This can’t be undone.
        {c.endDate && ' To end it on a later day, change its end date instead.'}</p>
      <label className="label label-required" htmlFor="ct-on">Ended on</label>
      <input id="ct-on" type="date" className="input h-10 mb-3" value={on} min={c.startDate} max={todayIST()} onChange={e => setOn(e.target.value)} />
      <label className="label label-required" htmlFor="ct-end-reason">Reason</label>
      <textarea id="ct-end-reason" className="input" rows={3} value={reason} maxLength={500} onChange={e => setReason(e.target.value)}
        placeholder="e.g. Services no longer needed; notice given on 1 Oct" />
      <div className="flex justify-end gap-2 mt-4">
        <button className="btn-secondary h-9" onClick={onClose}>Keep it</button>
        <button className="btn-danger h-9" disabled={!reason.trim() || !on || go.isPending} onClick={() => go.mutate()} data-testid="terminate-confirm">End the contract</button>
      </div>
    </Modal>
  )
}

function Delete({ c, onClose, onDone }: { c: ContractDetail; onClose: () => void; onDone: () => void }) {
  const go = useMutation({
    mutationFn: () => contractsApi.remove(c.id),
    onSuccess: () => { toast.success('Contract deleted'); onDone() },
    onError: e => toast.error(apiError(e, 'The contract could not be deleted')),
  })
  return (
    <Modal open onClose={onClose} title={`Delete ${c.contractNumber ?? 'this draft'}?`} size="sm">
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>It was never signed and nothing belongs to it, so it can go — with its files and history.</p>
      <div className="flex justify-end gap-2 mt-4">
        <button className="btn-secondary h-9" onClick={onClose}>Keep it</button>
        <button className="btn-danger h-9" disabled={go.isPending} onClick={() => go.mutate()} data-testid="contract-delete">Delete</button>
      </div>
    </Modal>
  )
}
