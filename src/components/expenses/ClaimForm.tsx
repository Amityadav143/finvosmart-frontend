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
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Trash2 } from 'lucide-react'
import { CATEGORIES, expensesApi } from '@/lib/api/expenses'
import { checkGstin } from '@/lib/gstin'
import { inr, todayIST } from '@/lib/money'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useDebounce } from '@/lib/hooks'
import { apiError } from '@/lib/utils'
import type { ExpenseClaimCategory, ExpenseClaimDetail, ExpenseClaimInput } from '@/types/expenses'
import { DocumentNumberField, choiceProblem, emptyChoice, numberBody, type NumberChoice } from '@/components/numbering/DocumentNumberField'

interface Line { key: string; spentOn: string; category: ExpenseClaimCategory; description: string; amount: string; credit: boolean; gst: string; gstin: string }

let seq = 0
const blank = (): Line => ({ key: `c${++seq}`, spentOn: todayIST(), category: 'TRAVEL', description: '', amount: '', credit: false, gst: '', gstin: '' })
const daysAgo = (iso: string) => Math.round((Date.parse(todayIST() + 'T00:00:00Z') - Date.parse(iso + 'T00:00:00Z')) / 86400000)
const money = (s: string) => /^\d+(\.\d{1,2})?$/.test(s.trim())

/** Why a spend can't be claimed as it is (as the server checks it); null when it can. */
function lineProblem(l: Line, n: number): string | null {
  const at = `Spend ${n}: `
  if (!/^\d{4}-\d{2}-\d{2}$/.test(l.spentOn)) return at + 'enter the day'
  if (l.spentOn > todayIST()) return at + "the day can't be in the future"
  if (daysAgo(l.spentOn) > 365) return at + "spends more than a year old can't be claimed"
  if (!l.description.trim()) return at + 'say what it was'
  if (!money(l.amount) || Number(l.amount) <= 0) return at + 'enter the amount paid'
  if (Number(l.amount) > 1000000) return at + 'a spend above ₹10,00,000 is a purchase — enter it as a supplier bill'
  if (l.credit) {
    if (!money(l.gst) || Number(l.gst) <= 0) return at + 'enter the GST on the bill'
    if (Number(l.gst) >= Number(l.amount)) return at + 'the GST is part of the amount, so it must be less than it'
    if (!checkGstin(l.gstin).valid) return at + "enter the supplier's GSTIN from the bill"
  }
  return null
}

/**
 * An expense claim: what it is for and each spend — its day, what it was, the amount paid (GST in it) and, for a bill in
 * the company's name, its GST and the supplier's GSTIN so the credit is taken. An expense administrator can file one
 * for someone else.
 */
export function ClaimForm({ claim }: { claim?: ExpenseClaimDetail }) {
  const router = useRouter()
  const qc = useQueryClient()
  const editing = !!claim
  const { canAny } = usePermissions()
  const admin = canAny('EXPENSE_ADMIN')
  const [title, setTitle] = useState(claim?.title ?? '')
  const [num, setNum] = useState<NumberChoice>(emptyChoice())
  const [lines, setLines] = useState<Line[]>(() => claim?.lines.length
    ? claim.lines.map(l => ({ key: `c${++seq}`, spentOn: l.spentOn, category: l.category, description: l.description, amount: String(l.amount),
        credit: l.claimCredit, gst: l.gstAmount != null ? String(l.gstAmount) : '', gstin: l.supplierGstin ?? '' }))
    : [blank()])
  const [forWhom, setForWhom] = useState<{ id: string; name: string } | null>(null)
  const [who, setWho] = useState('')
  const q = useDebounce(who, 250)
  const people = useQuery({ queryKey: ['claim-people', q], queryFn: () => expensesApi.people(q), enabled: admin && !editing && who.trim().length > 0 })
  const counts = useQuery({ queryKey: ['claim-counts'], queryFn: expensesApi.counts, enabled: !editing })
  const setLine = (key: string, patch: Partial<Line>) => setLines(ls => ls.map(l => (l.key === key ? { ...l, ...patch } : l)))
  const total = lines.reduce((t, l) => t + (money(l.amount) ? Number(l.amount) : 0), 0)

  const problems: string[] = []
  if (!title.trim()) problems.push('Say what the claim is for')
  if (!editing && counts.data && !counts.data.employee && !forWhom) problems.push(admin ? 'Choose whose claim it is' : 'Your login isn’t linked to an employee record yet — ask HR to add you')
  if (lines.length === 0) problems.push('Add at least one spend')
  lines.forEach((l, i) => { const p = lineProblem(l, i + 1); if (p) problems.push(p) })
  const numBad = !editing ? choiceProblem(num, 'EXPENSE_CLAIM') : null
  if (numBad) problems.push(numBad)

  const save = useMutation({
    mutationFn: async (then: 'view' | 'submit') => {
      const body: ExpenseClaimInput = {
        title: title.trim(), employeeId: forWhom?.id ?? null,
        lines: lines.map(l => ({ spentOn: l.spentOn, category: l.category, description: l.description.trim(), amount: l.amount.trim(),
          gstAmount: l.credit ? l.gst.trim() : null, supplierGstin: l.credit ? l.gstin.trim().toUpperCase() : null, claimCredit: l.credit })),
        ...(!editing ? numberBody(num) : {}),
      }
      let d = editing ? await expensesApi.update(claim!.id, body) : await expensesApi.create(body)
      if (then === 'submit') d = await expensesApi.submit(d.id)
      return { d, then }
    },
    onSuccess: ({ d, then }) => {
      qc.invalidateQueries({ queryKey: ['claims'] }); qc.invalidateQueries({ queryKey: ['claim-counts'] })
      qc.setQueryData(['claim', d.id], d)
      toast.success(then === 'submit' ? `Claim ${d.claimNumber} submitted for approval` : editing ? 'Claim saved' : `Claim ${d.claimNumber} saved as a draft`)
      router.push(`/expense-claims/${d.id}`)
    },
    onError: e => toast.error(apiError(e, 'The claim could not be saved')),
  })

  return (
    <div className="space-y-5" data-testid="claim-form">
      <div className="card grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="label label-required" htmlFor="claim-title">What it is for</label>
          <input id="claim-title" className="input h-10" value={title} maxLength={200} placeholder="Client visit to Pune, November" onChange={e => setTitle(e.target.value)}
            data-testid="claim-title" />
        </div>
        {admin && !editing && <DocumentNumberField id="claim-number" label="Claim number" type="EXPENSE_CLAIM" value={num} onChange={setNum} />}
        {admin && !editing && (
          <div className="relative">
            <label className="label" htmlFor="claim-for">Whose claim</label>
            {forWhom ? (
              <div className="flex items-center justify-between rounded-xl px-3 h-10" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
                <span className="font-medium text-sm">{forWhom.name}</span>
                <button type="button" className="btn-ghost h-8 text-sm" onClick={() => { setForWhom(null); setWho('') }}>Change</button>
              </div>
            ) : (
              <>
                <input id="claim-for" className="input h-10" value={who} placeholder={counts.data?.employee ? 'Yours — or search for someone' : 'Search for the person'}
                  onChange={e => setWho(e.target.value)} data-testid="claim-for" />
                {who.trim() && (people.data ?? []).length > 0 && (
                  <div className="absolute z-30 mt-1 w-full rounded-xl overflow-hidden" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', boxShadow: 'var(--shadow-modal)' }}>
                    {(people.data ?? []).map(p => (
                      <button type="button" key={p.id} className="w-full text-left px-3 py-2" style={{ borderBottom: '1px solid var(--border)' }}
                        onClick={() => { setForWhom({ id: p.id, name: p.name }); setWho('') }}>
                        <p className="text-sm font-medium">{p.name}</p>{p.sub && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{p.sub}</p>}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Spends</h2>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Amounts as paid, GST included</span>
        </div>
        <div className="space-y-3">
          {lines.map((l, i) => (
            <div key={l.key} className="rounded-xl p-3 space-y-2" style={{ border: '1px solid var(--border)' }} data-testid="claim-line">
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-6 md:col-span-2">
                  <label className="label" htmlFor={`${l.key}-on`}>Day</label>
                  <input id={`${l.key}-on`} className="input h-10" type="date" max={todayIST()} value={l.spentOn} onChange={e => setLine(l.key, { spentOn: e.target.value })} />
                </div>
                <div className="col-span-6 md:col-span-3">
                  <label className="label" htmlFor={`${l.key}-cat`}>What it was</label>
                  <select id={`${l.key}-cat`} className="input h-10" value={l.category} onChange={e => setLine(l.key, { category: e.target.value as ExpenseClaimCategory })} data-testid="claim-category">
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="col-span-12 md:col-span-4">
                  <label className="label" htmlFor={`${l.key}-desc`}>Description</label>
                  <input id={`${l.key}-desc`} className="input h-10" value={l.description} maxLength={300} placeholder="Cab from the airport to the client"
                    onChange={e => setLine(l.key, { description: e.target.value })} data-testid="claim-desc" />
                </div>
                <div className="col-span-9 md:col-span-2">
                  <label className="label" htmlFor={`${l.key}-amt`}>Amount (₹)</label>
                  <input id={`${l.key}-amt`} className="input h-10 text-right" inputMode="decimal" value={l.amount} placeholder="0.00"
                    onChange={e => setLine(l.key, { amount: e.target.value })} data-testid="claim-amount" />
                </div>
                <div className="col-span-3 md:col-span-1 flex justify-end">
                  <button type="button" className="btn-icon w-9 h-10" aria-label={`Remove spend ${i + 1}`} disabled={lines.length === 1}
                    onClick={() => setLines(ls => ls.filter(x => x.key !== l.key))}><Trash2 size={14} /></button>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={l.credit} onChange={e => setLine(l.key, { credit: e.target.checked })} data-testid="claim-credit" />
                A GST bill in the company’s name — take the GST credit
              </label>
              {l.credit && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <div>
                    <label className="label" htmlFor={`${l.key}-gst`}>GST on the bill (₹)</label>
                    <input id={`${l.key}-gst`} className="input h-9 text-right" inputMode="decimal" value={l.gst} onChange={e => setLine(l.key, { gst: e.target.value })} data-testid="claim-gst" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label" htmlFor={`${l.key}-gstin`}>Supplier’s GSTIN</label>
                    <input id={`${l.key}-gstin`} className="input h-9 font-mono uppercase" maxLength={15} value={l.gstin}
                      onChange={e => setLine(l.key, { gstin: e.target.value.toUpperCase().replace(/\s/g, '') })} data-testid="claim-gstin" />
                    {l.gstin && !checkGstin(l.gstin).valid && <p className="text-xs mt-1" style={{ color: '#dc2626' }}>{checkGstin(l.gstin).problems?.[0] ?? 'Not a valid GSTIN'}</p>}
                  </div>
                </div>
              )}
              {/^\d{4}-\d{2}-\d{2}$/.test(l.spentOn) && daysAgo(l.spentOn) > 90 && daysAgo(l.spentOn) <= 365 && (
                <p className="text-xs" style={{ color: '#b45309' }}>Spent more than 90 days ago — your approver will see that.</p>
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
          <button type="button" className="btn-secondary h-9" onClick={() => setLines(ls => [...ls, { ...blank(), spentOn: ls[ls.length - 1]?.spentOn ?? todayIST() }])}
            disabled={lines.length >= 50} data-testid="claim-add-line"><Plus size={14} />Add a spend</button>
          <p className="text-sm">Total <span className="font-serif text-2xl ml-2" data-testid="claim-total">{inr(total)}</span></p>
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>Add the receipts once the claim is saved — a photo or a PDF of each bill.</p>
      </div>

      <div className="sticky bottom-0 z-20 -mx-5 md:-mx-6 -mb-5 md:-mb-6 px-5 md:px-6 py-3 flex items-center justify-between gap-3 flex-wrap"
        style={{ background: 'var(--bg-elevated)', borderTop: '1px solid var(--border)' }}>
        <p className="text-sm" style={{ color: problems.length ? '#d97706' : 'var(--text-muted)' }} data-testid="claim-status-line">
          {problems.length ? problems[0] : `${lines.length} ${lines.length === 1 ? 'spend' : 'spends'}, ${inr(total)}`}</p>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary h-10" onClick={() => router.back()}>Cancel</button>
          <button type="button" className="btn-secondary h-10" disabled={problems.length !== 0 || save.isPending} onClick={() => save.mutate('view')} data-testid="claim-save">
            {save.isPending ? 'Saving…' : editing ? 'Save' : 'Save as draft'}</button>
          <button type="button" className="btn-primary h-10" disabled={problems.length !== 0 || save.isPending} onClick={() => save.mutate('submit')} data-testid="claim-save-submit">
            Save and submit</button>
        </div>
      </div>
    </div>
  )
}
