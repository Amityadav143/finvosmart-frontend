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
import { AlertTriangle, ArrowLeft, Ban, Check, IndianRupee, Pencil, Send, Trash2, Undo2, X } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { Modal } from '@/components/ui/Modal'
import { ClaimChip, ClaimReceipts } from '@/components/expenses/ClaimParts'
import { expensesApi } from '@/lib/api/expenses'
import { inr, todayIST } from '@/lib/money'
import { apiError, formatDate } from '@/lib/utils'
import type { ExpenseClaimAction, ExpenseClaimDetail } from '@/types/expenses'
import { ChangeNumberButton } from '@/components/numbering/ChangeNumber'

type Ask = 'approve' | 'sendBack' | 'reject' | 'pay' | 'cancel' | 'delete' | null

const EVENT_WORD: Record<string, string> = {
  CREATED: 'Made', CHANGED: 'Changed', SUBMITTED: 'Submitted for approval', WITHDRAWN: 'Withdrawn', APPROVED: 'Approved', SENT_BACK: 'Sent back',
  REJECTED: 'Rejected', PAID: 'Reimbursed', CANCELLED: 'Cancelled', RECEIPT_ADDED: 'Receipt added', RECEIPT_REMOVED: 'Receipt removed',
}

export default function ClaimPage() {
  return (
    <PermissionGate anyOf={['EXPENSE_VIEW', 'EXPENSE_SUBMIT', 'EXPENSE_APPROVE', 'EXPENSE_ADMIN', 'FINANCE_CREATE']} showDenied><Claim /></PermissionGate>
  )
}

function Claim() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const [ask, setAsk] = useState<Ask>(null)
  const [note, setNote] = useState('')
  const [approved, setApproved] = useState<Record<string, string>>({})
  const [paidOn, setPaidOn] = useState(todayIST())
  const [mode, setMode] = useState<'BANK' | 'CASH'>('BANK')
  const [ref, setRef] = useState('')
  const q = useQuery({ queryKey: ['claim', id], queryFn: () => expensesApi.get(id) })
  const put = (d: ExpenseClaimDetail) => {
    qc.setQueryData(['claim', id], d)
    qc.invalidateQueries({ queryKey: ['claims'] }); qc.invalidateQueries({ queryKey: ['claim-counts'] })
  }
  const close = () => { setAsk(null); setNote('') }
  const act = useMutation({
    mutationFn: async (what: Exclude<Ask, null> | 'submit' | 'withdraw') => {
      switch (what) {
        case 'submit': return expensesApi.submit(id)
        case 'withdraw': return expensesApi.withdraw(id)
        case 'approve': {
          const c = q.data!
          const lines = c.lines.filter(l => approved[l.id] !== undefined && approved[l.id].trim() !== '' && Number(approved[l.id]) !== Number(l.amount))
            .map(l => ({ lineId: l.id, amount: approved[l.id].trim() }))
          return expensesApi.approve(id, { note: note.trim() || null, lines })
        }
        case 'sendBack': return expensesApi.sendBack(id, note.trim())
        case 'reject': return expensesApi.reject(id, note.trim())
        case 'pay': return expensesApi.pay(id, { paidOn, mode, reference: ref.trim() || null })
        case 'cancel': return expensesApi.cancel(id, note.trim())
        default: throw new Error('Unknown action')
      }
    },
    onSuccess: (d, what) => {
      put(d); close()
      toast.success(what === 'submit' ? 'Submitted for approval' : what === 'withdraw' ? 'Withdrawn — change it and submit it again'
        : what === 'approve' ? `Approved — ${inr(d.approved ?? d.claimed)} to reimburse` : what === 'sendBack' ? 'Sent back' : what === 'reject' ? 'Rejected'
        : what === 'pay' ? 'Reimbursement recorded' : 'Cancelled')
    },
    onError: e => toast.error(apiError(e, 'That could not be done')),
  })
  const remove = useMutation({
    mutationFn: () => expensesApi.remove(id),
    onSuccess: () => { toast.success('Claim deleted'); qc.invalidateQueries({ queryKey: ['claims'] }); qc.invalidateQueries({ queryKey: ['claim-counts'] }); router.push('/expense-claims') },
    onError: e => toast.error(apiError(e, 'The claim could not be deleted')),
  })

  if (q.isError) return <LoadError error={q.error} what="this claim" onRetry={() => q.refetch()} />
  if (!q.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  const c = q.data
  const has = (a: ExpenseClaimAction) => c.actions.includes(a)
  const busy = act.isPending || remove.isPending
  const approving = ask === 'approve'
  const approvedTotal = c.lines.reduce((t, l) => t + (approving && approved[l.id] !== undefined && approved[l.id].trim() !== '' ? Number(approved[l.id]) || 0 : Number(l.amount)), 0)
  const badApproved = approving && c.lines.some(l => approved[l.id] !== undefined && approved[l.id].trim() !== ''
    && (!/^\d+(\.\d{1,2})?$/.test(approved[l.id].trim()) || Number(approved[l.id]) > Number(l.amount)))
  const decided = c.lines.some(l => l.approvedAmount != null)

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/expense-claims" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />Expense claims</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="page-title">{c.title}</h1><ClaimChip status={c.status} label={c.statusLabel} /></div>
          <p className="page-subtitle"><span className="font-mono">{c.claimNumber}</span> · {c.mine ? 'your claim' : c.person}{c.submittedAt ? ` · submitted ${formatDate(c.submittedAt)}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="claim-actions">
          <ChangeNumberButton type="EXPENSE_CLAIM" id={c.id} number={c.claimNumber} status={c.status} className="btn-ghost h-9" />
          {has('SUBMIT') && <button className="btn-primary h-9 text-sm" disabled={busy} onClick={() => act.mutate('submit')} data-testid="act-submit"><Send className="w-4 h-4" aria-hidden />Submit for approval</button>}
          {has('APPROVE') && <button className="btn-primary h-9 text-sm" disabled={busy} onClick={() => { setApproved({}); setAsk('approve') }} data-testid="act-approve"><Check className="w-4 h-4" aria-hidden />Approve</button>}
          {has('SEND_BACK') && <button className="btn-secondary h-9 text-sm" disabled={busy} onClick={() => setAsk('sendBack')} data-testid="act-send-back"><Undo2 className="w-4 h-4" aria-hidden />Send back</button>}
          {has('REJECT') && <button className="btn-ghost h-9 text-sm" disabled={busy} onClick={() => setAsk('reject')} data-testid="act-reject"><X className="w-4 h-4" aria-hidden />Reject</button>}
          {has('PAY') && <button className="btn-primary h-9 text-sm" disabled={busy} onClick={() => setAsk('pay')} data-testid="act-pay"><IndianRupee className="w-4 h-4" aria-hidden />Record reimbursement</button>}
          {has('EDIT') && <Link href={`/expense-claims/${c.id}/edit`} className="btn-secondary h-9 text-sm" data-testid="act-edit"><Pencil className="w-4 h-4" aria-hidden />Edit</Link>}
          {has('WITHDRAW') && <button className="btn-secondary h-9 text-sm" disabled={busy} onClick={() => act.mutate('withdraw')} data-testid="act-withdraw"><Undo2 className="w-4 h-4" aria-hidden />Withdraw</button>}
          {has('CANCEL') && <button className="btn-ghost h-9 text-sm" disabled={busy} onClick={() => setAsk('cancel')} data-testid="act-cancel"><Ban className="w-4 h-4" aria-hidden />Cancel</button>}
          {has('DELETE') && <button className="btn-icon w-9 h-9" aria-label="Delete this claim" disabled={busy} onClick={() => setAsk('delete')} data-testid="act-delete"><Trash2 size={15} /></button>}
        </div>
      </div>

      {c.decisionNote && (c.status === 'SENT_BACK' || c.status === 'REJECTED' || c.status === 'CANCELLED' || c.status === 'APPROVED' || c.status === 'PAID') && (
        <div className="rounded-xl px-4 py-3 text-sm" role="status" data-testid="claim-note"
          style={{ background: c.status === 'APPROVED' || c.status === 'PAID' ? 'var(--bg-surface)' : 'rgba(180,83,9,0.07)', border: `1px solid ${c.status === 'APPROVED' || c.status === 'PAID' ? 'var(--border)' : 'rgba(180,83,9,0.25)'}` }}>
          <b>{c.status === 'SENT_BACK' ? 'Sent back' : c.status === 'REJECTED' ? 'Rejected' : c.status === 'CANCELLED' ? 'Cancelled' : 'Approver’s note'}{c.decidedBy && c.status !== 'CANCELLED' ? ` by ${c.decidedBy}` : ''}:</b> {c.decisionNote}
          {c.status === 'SENT_BACK' && c.mine && <span style={{ color: 'var(--text-muted)' }}> — put it right and submit it again.</span>}
        </div>
      )}
      {c.paidWords && <div className="rounded-xl px-4 py-3 text-sm" style={{ background: 'rgba(21,128,61,0.07)', border: '1px solid rgba(21,128,61,0.25)' }} data-testid="claim-paid">
        {c.paidWords} — {inr(c.approved ?? c.claimed)}{c.paidBy ? `, recorded by ${c.paidBy}` : ''}.</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="claim-kpis">
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Claimed</p><p className="text-lg font-bold" data-testid="kpi-claimed">{inr(c.claimed)}</p></div>
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Approved</p>
          <p className="text-lg font-bold" data-testid="kpi-approved">{c.approved != null ? inr(c.approved) : '—'}</p>
          {c.approved != null && Number(c.approved) < Number(c.claimed) && <p className="text-xs" style={{ color: '#b45309' }}>{inr(Number(c.claimed) - Number(c.approved))} not approved</p>}</div>
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Spends</p><p className="text-lg font-bold">{c.lines.length}</p>
          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{Object.entries(c.byCategory).map(([k, v]) => `${k} ${inr(v)}`).join(' · ')}</p></div>
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Receipts</p><p className="text-lg font-bold" data-testid="kpi-receipts">{c.receipts.length}</p></div>
      </div>

      <div className="card" style={{ padding: 0 }} data-testid="claim-lines">
        <div className="table-wrap" style={{ border: 0 }}>
          <table className="w-full text-sm">
            <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
              {['Day', 'What it was', 'Amount', 'GST', ...(decided || approving ? ['Approved'] : []), 'Note'].map(h =>
                <th key={h} className={`table-header ${['Amount', 'GST', 'Approved'].includes(h) ? 'text-right' : ''}`}>{h}</th>)}
            </tr></thead>
            <tbody>
              {c.lines.map(l => (
                <tr key={l.id} className="table-row" data-testid="claim-line-row">
                  <td className="table-cell whitespace-nowrap">{formatDate(l.spentOn)}</td>
                  <td className="table-cell"><p className="font-medium">{l.description}</p><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{l.categoryLabel}</p></td>
                  <td className="table-cell text-right font-mono whitespace-nowrap">{inr(l.amount)}</td>
                  <td className="table-cell text-right whitespace-nowrap text-xs">{l.gstAmount != null ? <>{inr(l.gstAmount)}{l.creditTaken
                    ? <span className="block" style={{ color: '#15803d' }}>credit taken</span> : l.claimCredit ? <span className="block" style={{ color: '#b45309' }}>no credit (part approved)</span> : null}</> : '—'}</td>
                  {(decided || approving) && (
                    <td className="table-cell text-right whitespace-nowrap">
                      {approving ? <input className="input h-8 w-28 text-right" inputMode="decimal" aria-label={`Approved for ${l.description}`} placeholder={String(l.amount)}
                        value={approved[l.id] ?? ''} onChange={e => setApproved(a => ({ ...a, [l.id]: e.target.value }))} data-testid="approve-amount" />
                        : <span className="font-mono">{inr(l.approvedAmount ?? l.amount)}</span>}
                    </td>
                  )}
                  <td className="table-cell text-xs">{l.flags.length ? l.flags.map(f => <span key={f} className="flex items-center gap-1" style={{ color: '#b45309' }}><AlertTriangle size={11} aria-hidden />{f}</span>) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ClaimReceipts claimId={c.id} receipts={c.receipts} canAdd={has('RECEIPTS')} canRemove={has('EDIT')} onChanged={() => q.refetch()} />
        <section className="card" data-testid="claim-history">
          <h2 className="font-semibold text-sm mb-2">History</h2>
          <ol className="space-y-1.5 text-sm">
            {c.events.map((e, i) => (
              <li key={i} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{EVENT_WORD[e.action] ?? e.action}</span>
                {e.detail && <span style={{ color: 'var(--text-secondary)' }}>— {e.detail}</span>}
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{e.byName ? `${e.byName} · ` : ''}{e.at ? formatDate(e.at) : ''}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {approving && (
        <div className="sticky bottom-0 z-20 -mx-5 md:-mx-6 -mb-5 md:-mb-6 px-5 md:px-6 py-3 flex items-center justify-between gap-3 flex-wrap"
          style={{ background: 'var(--bg-elevated)', borderTop: '1px solid var(--border)' }} data-testid="approve-bar">
          <div className="flex-1 min-w-[16rem]">
            <input className="input h-10 w-full" value={note} maxLength={1000} placeholder="A note for the person (optional) — e.g. why a spend is approved in part" onChange={e => setNote(e.target.value)}
              aria-label="Approval note" data-testid="approve-note" />
          </div>
          <p className="text-sm" style={{ color: badApproved ? '#d97706' : 'var(--text-secondary)' }}>{badApproved ? 'An amount approved can’t be more than claimed' : `Approving ${inr(approvedTotal)} of ${inr(c.claimed)}`}</p>
          <div className="flex gap-2">
            <button className="btn-secondary h-10" onClick={close}>Cancel</button>
            <button className="btn-primary h-10" disabled={busy || badApproved || approvedTotal <= 0} onClick={() => act.mutate('approve')} data-testid="confirm-approve">Approve {inr(approvedTotal)}</button>
          </div>
        </div>
      )}
      {(ask === 'sendBack' || ask === 'reject' || ask === 'cancel') && (
        <Modal open onClose={close} title={ask === 'sendBack' ? 'Send this claim back?' : ask === 'reject' ? 'Reject this claim?' : 'Cancel this approved claim?'} footer={
          <><button className="btn-secondary h-9" onClick={close}>Keep it</button>
            <button className="btn-primary h-9" disabled={busy || !note.trim()} onClick={() => act.mutate(ask)} data-testid="confirm-note">
              {ask === 'sendBack' ? 'Send back' : ask === 'reject' ? 'Reject' : 'Cancel the claim'}</button></>}>
          <p className="text-sm mb-3">{ask === 'sendBack' ? `${c.person} changes it and submits it again.` : ask === 'reject' ? 'It won’t be reimbursed; the person is told why.'
            : 'It won’t be reimbursed, and its entry in the books is reversed.'}</p>
          <label className="label label-required" htmlFor="claim-why">{ask === 'sendBack' ? 'What to put right' : 'Why'}</label>
          <textarea id="claim-why" className="input" rows={3} value={note} maxLength={1000} onChange={e => setNote(e.target.value)} data-testid="claim-why" />
        </Modal>
      )}
      {ask === 'pay' && (
        <Modal open onClose={close} title={`Reimburse ${inr(c.approved ?? c.claimed)} to ${c.person}`} footer={
          <><button className="btn-secondary h-9" onClick={close}>Cancel</button>
            <button className="btn-primary h-9" onClick={() => act.mutate('pay')} disabled={busy || !paidOn || todayIST() < paidOn} data-testid="confirm-pay">Record it</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="pay-on">Paid on</label>
              <input id="pay-on" className="input h-10" type="date" max={todayIST()} value={paidOn} onChange={e => setPaidOn(e.target.value)} /></div>
            <div><label className="label" htmlFor="pay-mode">How</label>
              <select id="pay-mode" className="input h-10" value={mode} onChange={e => setMode(e.target.value as 'BANK' | 'CASH')} data-testid="pay-mode">
                <option value="BANK">Bank transfer</option><option value="CASH">Cash</option></select></div>
            <div className="col-span-2"><label className="label" htmlFor="pay-ref">Reference (UTR, cheque no.)</label>
              <input id="pay-ref" className="input h-10" value={ref} maxLength={100} onChange={e => setRef(e.target.value)} data-testid="pay-ref" /></div>
          </div>
          <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>Booked as {mode === 'CASH' ? 'cash in hand' : 'bank'} paid out against what was owed to {c.person} (Staff Expense Claims Payable).</p>
        </Modal>
      )}
      {ask === 'delete' && (
        <Modal open onClose={close} title="Delete this draft?" footer={
          <><button className="btn-secondary h-9" onClick={close}>Keep it</button>
            <button className="btn-primary h-9" disabled={remove.isPending} onClick={() => remove.mutate()} data-testid="confirm-delete">Delete</button></>}>
          <p className="text-sm">It was never submitted, so nothing else changes.</p>
        </Modal>
      )}
    </div>
  )
}
