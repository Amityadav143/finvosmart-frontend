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
import { ArrowLeft, HandCoins, Pencil, Trash2, Undo2 } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { Modal } from '@/components/ui/Modal'
import { AssetChip } from '@/components/assets/AssetParts'
import { PAID_BY, assetsApi } from '@/lib/api/assets'
import { inr, todayIST } from '@/lib/money'
import { apiError, formatDate } from '@/lib/utils'
import type { AssetAction, AssetDetail } from '@/types/assets'

type Ask = 'dispose' | 'undoDisposal' | 'delete' | null

export default function AssetPage() {
  return (
    <PermissionGate anyOf={['FINANCE_VIEW', 'FINANCE_REPORTS', 'FINANCE_CREATE', 'FINANCE_EDIT', 'FINANCE_APPROVE', 'FINANCE_ADMIN']} showDenied><Asset /></PermissionGate>
  )
}

const money = (s: string) => /^\d+(\.\d{1,2})?$/.test(s.trim())

/** What became of it, in words: "Sold on 31 May 2027 for ₹45,000.00 into the bank — a loss of ₹5,390.14". */
function goneWords(a: AssetDetail): string {
  const gl = Number(a.gainLoss ?? 0)
  const result = gl > 0 ? ` — a gain of ${inr(gl)}` : gl < 0 ? ` — a loss of ${inr(-gl)}` : ' — no gain or loss'
  if (a.disposalKind === 'SOLD') return `Sold on ${formatDate(a.disposedOn)} for ${inr(a.proceeds)} into ${a.proceedsTo === 'CASH' ? 'cash' : 'the bank'}${result}`
  const fetched = Number(a.proceeds ?? 0) > 0 ? ` (its scrap fetched ${inr(a.proceeds)} into ${a.proceedsTo === 'CASH' ? 'cash' : 'the bank'})` : ''
  return `Scrapped on ${formatDate(a.disposedOn)}${fetched}${result}`
}

function Asset() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const [ask, setAsk] = useState<Ask>(null)
  const [kind, setKind] = useState<'SOLD' | 'SCRAPPED'>('SOLD')
  const [on, setOn] = useState(todayIST())
  const [proceeds, setProceeds] = useState('')
  const [proceedsTo, setProceedsTo] = useState<'BANK' | 'CASH'>('BANK')
  const [note, setNote] = useState('')
  const q = useQuery({ queryKey: ['asset', id], queryFn: () => assetsApi.get(id) })
  const refreshLists = () => { for (const k of ['assets', 'asset-summary', 'asset-runs']) qc.invalidateQueries({ queryKey: [k] }) }
  const close = () => setAsk(null)
  const dispose = useMutation({
    mutationFn: () => assetsApi.dispose(id, { on, kind, proceeds: proceeds.trim() || '0', proceedsTo: Number(proceeds || 0) > 0 ? proceedsTo : null, note: note.trim() || null }),
    onSuccess: d => { qc.setQueryData(['asset', id], d); refreshLists(); close(); toast.success(`${d.code ?? d.name} recorded as ${d.statusLabel.toLowerCase()}`) },
    onError: e => toast.error(apiError(e, 'That could not be recorded')),
  })
  const undoDisposal = useMutation({
    mutationFn: () => assetsApi.undoDisposal(id),
    onSuccess: d => { qc.setQueryData(['asset', id], d); refreshLists(); close(); toast.success(`${d.code ?? d.name} is back in use — its entry reversed`) },
    onError: e => toast.error(apiError(e, 'That could not be undone')),
  })
  const remove = useMutation({
    mutationFn: () => assetsApi.remove(id),
    onSuccess: () => { refreshLists(); toast.success('Asset deleted'); router.push('/assets') },
    onError: e => toast.error(apiError(e, 'The asset could not be deleted')),
  })

  if (q.isError) return <LoadError error={q.error} what="this asset" onRetry={() => q.refetch()} />
  if (!q.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  const a = q.data
  const has = (x: AssetAction) => a.actions.includes(x)
  const busy = dispose.isPending || undoDisposal.isPending || remove.isPending
  const earliest = a.depreciatedTo && a.depreciatedTo > a.purchaseDate ? a.depreciatedTo : a.purchaseDate
  const disposalProblem = !/^\d{4}-\d{2}-\d{2}$/.test(on) ? 'Enter the day it went'
    : on > todayIST() ? "The day it went can't be in the future"
    : on < earliest ? `It can't have gone before ${formatDate(earliest)}`
    : proceeds.trim() && !money(proceeds) ? 'Enter what it fetched in rupees'
    : kind === 'SOLD' && !(Number(proceeds) > 0) ? 'Enter what it was sold for — or record it as scrapped' : null
  const paid = PAID_BY.find(p => p.value === a.paidBy)
  const totalAhead = a.projection.reduce((t, y) => t + Number(y.depreciation), 0)

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/assets" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />Fixed assets</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="page-title">{a.name}</h1><AssetChip status={a.status} label={a.statusLabel} /></div>
          <p className="page-subtitle">{a.code && <span className="font-mono">{a.code} · </span>}{a.categoryLabel ?? '—'} · {a.basis}</p>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="asset-actions">
          {has('DISPOSE') && <button className="btn-secondary h-9 text-sm" disabled={busy} onClick={() => { setKind('SOLD'); setOn(todayIST()); setProceeds(''); setNote(''); setAsk('dispose') }}
            data-testid="act-dispose"><HandCoins className="w-4 h-4" aria-hidden />Sold or scrapped</button>}
          {has('UNDO_DISPOSAL') && <button className="btn-secondary h-9 text-sm" disabled={busy} onClick={() => setAsk('undoDisposal')} data-testid="act-undo-disposal">
            <Undo2 className="w-4 h-4" aria-hidden />Put back in use</button>}
          {has('EDIT') && <Link href={`/assets/${a.id}/edit`} className="btn-secondary h-9 text-sm" data-testid="act-edit"><Pencil className="w-4 h-4" aria-hidden />Edit</Link>}
          {has('DELETE') && <button className="btn-icon w-9 h-9" aria-label="Delete this asset" disabled={busy} onClick={() => setAsk('delete')} data-testid="act-delete"><Trash2 size={15} /></button>}
        </div>
      </div>

      {a.status === 'DISPOSED' && (
        <div className="rounded-xl px-4 py-3 text-sm" role="status" data-testid="asset-gone"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
          <b>{goneWords(a)}.</b>{a.disposalNote && <span style={{ color: 'var(--text-secondary)' }}> {a.disposalNote}</span>}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="asset-kpis">
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Cost</p><p className="text-lg font-bold" data-testid="kpi-cost">{inr(a.cost)}</p>
          {Number(a.salvageValue) > 0 && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>salvage value {inr(a.salvageValue)}</p>}</div>
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Depreciation so far</p><p className="text-lg font-bold" data-testid="kpi-accumulated">{inr(a.accumulated)}</p>
          {Number(a.openingDepreciation) > 0 && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{inr(a.openingDepreciation)} brought in</p>}</div>
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{a.status === 'DISPOSED' ? 'Value when it went' : 'Value in the books'}</p>
          <p className="text-lg font-bold" data-testid="kpi-value">{inr(a.bookValue)}</p></div>
        <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Depreciated to</p>
          <p className="text-lg font-bold" data-testid="kpi-depreciated-to">{a.depreciatedTo ? formatDate(a.depreciatedTo) : 'Not yet'}</p>
          {a.status === 'ACTIVE' && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>from {formatDate(a.inServiceDate)}, the day it was put to use</p>}</div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="card lg:col-span-1" data-testid="asset-details">
          <h2 className="font-semibold text-sm mb-2">Details</h2>
          <dl className="text-sm grid grid-cols-[auto,1fr] gap-x-3 gap-y-1.5">
            <dt style={{ color: 'var(--text-muted)' }}>Bought on</dt><dd>{formatDate(a.purchaseDate)}</dd>
            {a.inServiceDate !== a.purchaseDate && <><dt style={{ color: 'var(--text-muted)' }}>Put to use</dt><dd>{formatDate(a.inServiceDate)}</dd></>}
            <dt style={{ color: 'var(--text-muted)' }}>How</dt><dd>{paid?.label ?? a.paidBy}</dd>
            {a.paidBy === 'OPENING' && <><dt style={{ color: 'var(--text-muted)' }}>Brought in</dt>
              <dd data-testid="asset-opening-line">{inr(a.openingDepreciation)} depreciation counted to {a.openingAsOf ? formatDate(a.openingAsOf) : '—'}</dd></>}
            {a.vendorName && <><dt style={{ color: 'var(--text-muted)' }}>From</dt><dd>{a.vendorName}{a.invoiceNumber ? ` · ${a.invoiceNumber}` : ''}</dd></>}
            {a.location && <><dt style={{ color: 'var(--text-muted)' }}>Where</dt><dd>{a.location}</dd></>}
            {a.custodian && <><dt style={{ color: 'var(--text-muted)' }}>Who has it</dt><dd>{a.custodian}</dd></>}
            {a.serialNumber && <><dt style={{ color: 'var(--text-muted)' }}>Serial no.</dt><dd className="font-mono">{a.serialNumber}</dd></>}
            <dt style={{ color: 'var(--text-muted)' }}>Added</dt><dd>{a.createdAt ? formatDate(a.createdAt) : '—'}{a.createdBy ? ` by ${a.createdBy}` : ''}</dd>
          </dl>
          {a.notes && <p className="text-sm mt-3 whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>{a.notes}</p>}
        </section>

        <section className="card lg:col-span-2" style={{ padding: 0 }} data-testid="asset-history">
          <h2 className="font-semibold text-sm px-4 pt-4 pb-2">Depreciation posted</h2>
          {a.history.length === 0
            ? <p className="px-4 pb-4 text-sm" style={{ color: 'var(--text-muted)' }}>{a.status === 'ACTIVE'
                ? 'None yet — it is depreciated when you post depreciation from Fixed assets.' : 'None was posted on it.'}</p>
            : (
              <div className="table-wrap" style={{ border: 0 }}>
                <table className="w-full text-sm">
                  <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['Days', 'By', 'Value then', 'Depreciation', 'Value after'].map(h =>
                      <th key={h} className={`table-header ${h === 'Days' || h === 'By' ? '' : 'text-right'}`}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {a.history.map((h, i) => (
                      <tr key={i} className="table-row" data-testid="asset-history-row">
                        <td className="table-cell text-xs whitespace-nowrap">{formatDate(h.from)} – {formatDate(h.to)}</td>
                        <td className="table-cell text-xs">{h.kind === 'DISPOSAL' ? (a.disposalKind === 'SCRAPPED' ? 'Scrapping' : 'Sale') : <span className="font-mono">{h.runNumber}</span>}</td>
                        <td className="table-cell text-right font-mono whitespace-nowrap">{inr(h.opening)}</td>
                        <td className="table-cell text-right font-mono whitespace-nowrap">{inr(h.amount)}</td>
                        <td className="table-cell text-right font-mono whitespace-nowrap">{inr(h.closing)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>
      </div>

      {a.status === 'ACTIVE' && (
        <section className="card" style={{ padding: 0 }} data-testid="asset-projection">
          <div className="px-4 pt-4 pb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-sm">What is ahead</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Year by year (April to March) from where its depreciation stands — your runs post it.</p>
          </div>
          {a.projection.length === 0
            ? <p className="px-4 pb-4 text-sm" style={{ color: 'var(--text-muted)' }}>Nothing — it is down to its salvage value.</p>
            : (
              <div className="table-wrap" style={{ border: 0 }}>
                <table className="w-full text-sm">
                  <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['Year', 'Days', 'Value at the start', 'Depreciation', 'Value at the end'].map(h =>
                      <th key={h} className={`table-header ${h === 'Year' || h === 'Days' ? '' : 'text-right'}`}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {a.projection.map(y => (
                      <tr key={y.fy} className="table-row" data-testid="asset-year-row">
                        <td className="table-cell font-medium whitespace-nowrap">{y.fy}</td>
                        <td className="table-cell text-xs whitespace-nowrap">{formatDate(y.from)} – {formatDate(y.to)}</td>
                        <td className="table-cell text-right font-mono whitespace-nowrap">{inr(y.opening)}</td>
                        <td className="table-cell text-right font-mono whitespace-nowrap">{inr(y.depreciation)}</td>
                        <td className="table-cell text-right font-mono whitespace-nowrap">{inr(y.closing)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="px-4 py-2 text-xs" style={{ color: 'var(--text-muted)' }}>{inr(totalAhead)} over {a.projection.length} {a.projection.length === 1 ? 'year' : 'years'}
                  {a.method === 'WDV' && a.projection.length === 10 ? ' shown — written-down value goes on for as long as it is in use' : ''}.</p>
              </div>
            )}
        </section>
      )}

      {ask === 'dispose' && (
        <Modal open onClose={close} title={`Record ${a.name} as sold or scrapped`} footer={
          <><button className="btn-secondary h-9" onClick={close}>Cancel</button>
            <button className="btn-primary h-9" disabled={busy || !!disposalProblem} onClick={() => dispose.mutate()} data-testid="confirm-dispose">Record it</button></>}>
          <div className="space-y-3">
            <div className="flex gap-1 p-1 rounded-xl" role="radiogroup" aria-label="Sold or scrapped" style={{ border: '1px solid var(--border)' }}>
              {(['SOLD', 'SCRAPPED'] as const).map(k => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className="flex-1 px-3 h-8 rounded-lg text-sm"
                  style={{ background: kind === k ? 'var(--gold-muted)' : 'transparent', fontWeight: kind === k ? 600 : 400 }} data-testid={`dispose-${k.toLowerCase()}`}>
                  {k === 'SOLD' ? 'Sold' : 'Scrapped or written off'}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="gone-on">On</label>
                <input id="gone-on" className="input h-10" type="date" min={earliest} max={todayIST()} value={on} onChange={e => setOn(e.target.value)} data-testid="dispose-on" /></div>
              <div><label className={`label ${kind === 'SOLD' ? 'label-required' : ''}`} htmlFor="gone-for">{kind === 'SOLD' ? 'Sold for (₹)' : 'Scrap fetched (₹)'}</label>
                <input id="gone-for" className="input h-10 text-right" inputMode="decimal" value={proceeds} placeholder="0.00" onChange={e => setProceeds(e.target.value)}
                  data-testid="dispose-proceeds" /></div>
              {Number(proceeds || 0) > 0 && (
                <div className="col-span-2"><label className="label" htmlFor="gone-to">The money went to</label>
                  <select id="gone-to" className="input h-10" value={proceedsTo} onChange={e => setProceedsTo(e.target.value as 'BANK' | 'CASH')} data-testid="dispose-to">
                    <option value="BANK">The bank</option><option value="CASH">Cash in hand</option></select></div>
              )}
              <div className="col-span-2"><label className="label" htmlFor="gone-note">Note</label>
                <input id="gone-note" className="input h-10" value={note} maxLength={1000} placeholder="Sold to …, invoice no. …" onChange={e => setNote(e.target.value)}
                  data-testid="dispose-note" /></div>
            </div>
            <p className="text-xs" style={{ color: disposalProblem ? '#d97706' : 'var(--text-muted)' }} data-testid="dispose-line">
              {disposalProblem ?? `Its depreciation up to that day is posted, then the asset comes out of your books — ${inr(a.cost)} at cost with its depreciation — and the difference between what it fetched and its value then is booked as a gain or a loss. Bill the buyer separately if GST is due on the sale.`}</p>
          </div>
        </Modal>
      )}
      {ask === 'undoDisposal' && (
        <Modal open onClose={close} title="Put it back in use?" footer={
          <><button className="btn-secondary h-9" onClick={close}>Keep it as it is</button>
            <button className="btn-primary h-9" disabled={busy} onClick={() => undoDisposal.mutate()} data-testid="confirm-undo-disposal">Put back in use</button></>}>
          <p className="text-sm">The {a.disposalKind === 'SCRAPPED' ? 'scrapping' : 'sale'} is undone: its depreciation to {formatDate(a.disposedOn)} comes off and its entry in the books is reversed.
            The next depreciation run catches it up.</p>
        </Modal>
      )}
      {ask === 'delete' && (
        <Modal open onClose={close} title="Delete this asset?" footer={
          <><button className="btn-secondary h-9" onClick={close}>Keep it</button>
            <button className="btn-primary h-9" disabled={busy} onClick={() => remove.mutate()} data-testid="confirm-delete">Delete</button></>}>
          <p className="text-sm">No depreciation is posted on it, so it simply comes off the register{a.paidBy === 'BANK' || a.paidBy === 'CASH' || a.paidBy === 'OPENING'
            ? ' — and its entry in the books is reversed' : ''}. If it was sold or thrown away, record that instead.</p>
        </Modal>
      )}
    </div>
  )
}
