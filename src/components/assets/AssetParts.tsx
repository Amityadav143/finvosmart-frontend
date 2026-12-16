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

import { Fragment, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CalendarClock, ChevronDown, ChevronRight, Undo2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { assetsApi } from '@/lib/api/assets'
import { useDebounce } from '@/lib/hooks'
import { inr, todayIST } from '@/lib/money'
import { apiError, formatDate } from '@/lib/utils'
import type { AssetRun, AssetRunLine, AssetStatus } from '@/types/assets'
import { DocumentNumberField, choiceProblem, emptyChoice, numberBody, type NumberChoice } from '@/components/numbering/DocumentNumberField'
import { ChangeNumberButton } from '@/components/numbering/ChangeNumber'

export function AssetChip({ status, label }: { status: AssetStatus; label: string }) {
  const tone = status === 'ACTIVE' ? { bg: 'rgba(21,128,61,0.10)', fg: '#15803d' } : { bg: 'var(--bg-surface)', fg: 'var(--text-muted)' }
  return <span className="text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: tone.bg, color: tone.fg }} data-testid="asset-chip">{label}</span>
}

const refresh = (qc: ReturnType<typeof useQueryClient>) => {
  for (const k of ['assets', 'asset-summary', 'asset-runs', 'asset', 'asset-run']) qc.invalidateQueries({ queryKey: [k] })
}

/** The lines of a run or its preview: each asset, its days, its value then, the depreciation, its value after. */
function RunLines({ lines }: { lines: AssetRunLine[] }) {
  return (
    <div className="table-wrap" style={{ border: 0 }}>
      <table className="w-full text-sm">
        <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
          {['Asset', 'Days', 'Value then', 'Depreciation', 'Value after'].map(h =>
            <th key={h} className={`table-header ${h === 'Asset' || h === 'Days' ? '' : 'text-right'}`}>{h}</th>)}
        </tr></thead>
        <tbody>
          {lines.map(l => (
            <tr key={l.assetId} className="table-row" data-testid="run-line">
              <td className="table-cell"><Link href={`/assets/${l.assetId}`} className="font-medium hover:underline">{l.name}</Link>
                {l.code && <span className="block text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{l.code}</span>}</td>
              <td className="table-cell text-xs whitespace-nowrap">{formatDate(l.from)} – {formatDate(l.to)}</td>
              <td className="table-cell text-right font-mono whitespace-nowrap">{inr(l.opening)}</td>
              <td className="table-cell text-right font-mono whitespace-nowrap">{inr(l.amount)}</td>
              <td className="table-cell text-right font-mono whitespace-nowrap">{inr(l.closing)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Posting depreciation: the day to post it to (the end of last month suggested), what that posts on each asset in use,
 * then one entry in the books — Depreciation against Accumulated Depreciation.
 */
export function RunModal({ suggested, lastUpTo, onClose }: { suggested?: string | null; lastUpTo?: string | null; onClose: () => void }) {
  const qc = useQueryClient()
  const [upTo, setUpTo] = useState(suggested ?? todayIST())
  const day = useDebounce(upTo, 300)
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(day)
  const preview = useQuery({ queryKey: ['asset-run-preview', day], queryFn: () => assetsApi.preview(day), enabled: valid })
  const p = preview.data
  const [num, setNum] = useState<NumberChoice>(emptyChoice())
  const numBad = choiceProblem(num, 'DEPRECIATION_RUN')
  const post = useMutation({
    mutationFn: () => assetsApi.post(upTo, numberBody(num)),
    onSuccess: r => { refresh(qc); toast.success(`${r.number} posted — ${inr(r.total)} of depreciation on ${r.assets} ${r.assets === 1 ? 'asset' : 'assets'}`); onClose() },
    onError: e => toast.error(apiError(e, 'Depreciation could not be posted')),
  })
  const ready = valid && upTo === day && p && !p.problem && Number(p.total) > 0 && !numBad
  return (
    <Modal open onClose={onClose} title="Post depreciation" size="lg" footer={
      <><button className="btn-secondary h-9" onClick={onClose}>Cancel</button>
        <button className="btn-primary h-9" disabled={!ready || post.isPending} onClick={() => post.mutate()} data-testid="run-post">
          {post.isPending ? 'Posting…' : ready ? `Post ${inr(p!.total)}` : 'Post'}</button></>}>
      <div className="space-y-3" data-testid="run-modal">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="run-up-to">Up to</label>
            <input id="run-up-to" className="input h-10" type="date" max={todayIST()} value={upTo} onChange={e => setUpTo(e.target.value)} data-testid="run-up-to" />
          </div>
          <DocumentNumberField id="run-number" label="Run number" type="DEPRECIATION_RUN" date={upTo} value={num} onChange={setNum} className="w-56" />
          <p className="text-xs pb-2" style={{ color: 'var(--text-muted)' }}>
            {lastUpTo ? `Posted up to ${formatDate(lastUpTo)} so far.` : 'Nothing posted yet.'} Each asset in use is depreciated from where it stands to this day, a financial year at a time.</p>
        </div>
        {preview.isError ? <LoadError error={preview.error} what="what this would post" onRetry={() => preview.refetch()} />
          : !p || (preview.isFetching && p.upTo !== day) ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Working it out…</p>
          : p.problem ? <p className="text-sm rounded-xl px-3 py-2" role="status" style={{ background: 'rgba(180,83,9,0.07)', border: '1px solid rgba(180,83,9,0.25)' }}
              data-testid="run-problem">{p.problem}</p>
          : (
            <>
              <div className="card" style={{ padding: 0 }}><RunLines lines={p.lines} /></div>
              <p className="text-sm" data-testid="run-total">{p.lines.length} {p.lines.length === 1 ? 'asset' : 'assets'} · <b>{inr(p.total)}</b> — posted as one entry dated {formatDate(p.upTo ?? upTo)}:
                Depreciation against Accumulated Depreciation.</p>
            </>
          )}
      </div>
    </Modal>
  )
}

/** The depreciation runs, the latest first: each opens to what it posted; the latest can be undone. */
export function RunsTable() {
  const qc = useQueryClient()
  const runs = useQuery({ queryKey: ['asset-runs'], queryFn: assetsApi.runs })
  const [open, setOpen] = useState<string | null>(null)
  const [undoing, setUndoing] = useState<AssetRun | null>(null)
  const detail = useQuery({ queryKey: ['asset-run', open], queryFn: () => assetsApi.run(open!), enabled: !!open })
  const undo = useMutation({
    mutationFn: (id: string) => assetsApi.undo(id),
    onSuccess: r => { refresh(qc); toast.success(`${r.number} undone — its entry reversed`); setUndoing(null) },
    onError: e => toast.error(apiError(e, 'The run could not be undone')),
  })
  if (runs.isError) return <LoadError error={runs.error} what="the depreciation runs" onRetry={() => runs.refetch()} />
  if (!runs.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading runs…</div>
  if (runs.data.length === 0) return (
    <div className="card" style={{ padding: 0 }}>
      <EmptyState icon={CalendarClock} compact title="No depreciation posted yet" description="Post depreciation up to the end of a month or the year: each asset in use is depreciated to that day, and the total goes to your books as one entry." />
    </div>
  )
  return (
    <>
      <div className="table-wrap" data-testid="run-table">
        <table className="w-full text-sm">
          <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
            {['Run', 'Up to', 'Assets', 'Depreciation', 'Posted', ''].map((h, i) =>
              <th key={i} className={`table-header ${h === 'Assets' || h === 'Depreciation' ? 'text-right' : ''}`}>{h}</th>)}
          </tr></thead>
          <tbody>
            {runs.data.map(r => (
              <Fragment key={r.id}>
                <tr className="table-row cursor-pointer" onClick={() => setOpen(o => (o === r.id ? null : r.id))} data-testid="run-row" aria-expanded={open === r.id}>
                  <td className="table-cell whitespace-nowrap"><span className="inline-flex items-center gap-1 font-mono">
                    {open === r.id ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}{r.number}</span>
                    {r.status === 'UNDONE' && <span className="ml-2 text-xs px-2 py-0.5 rounded-full" style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}>Undone</span>}</td>
                  <td className="table-cell whitespace-nowrap">{formatDate(r.upTo)}</td>
                  <td className="table-cell text-right">{r.assets}</td>
                  <td className="table-cell text-right font-mono whitespace-nowrap" style={{ textDecoration: r.status === 'UNDONE' ? 'line-through' : undefined }}>{inr(r.total)}</td>
                  <td className="table-cell text-xs whitespace-nowrap">{r.at ? formatDate(r.at) : ''}{r.byName ? ` · ${r.byName}` : ''}</td>
                  <td className="table-cell text-right whitespace-nowrap">
                    <span onClick={e => e.stopPropagation()}><ChangeNumberButton type="DEPRECIATION_RUN" id={r.id} number={r.number} status={r.status} className="btn-ghost h-8 text-sm" /></span>
                    {r.canUndo && (
                    <button type="button" className="btn-ghost h-8 text-sm" onClick={e => { e.stopPropagation(); setUndoing(r) }} data-testid="run-undo">
                      <Undo2 size={14} aria-hidden />Undo</button>)}</td>
                </tr>
                {open === r.id && (
                  <tr><td colSpan={6} className="p-0" style={{ background: 'var(--bg-surface)' }}>
                    {detail.isError ? <div className="p-3"><LoadError error={detail.error} what="this run" onRetry={() => detail.refetch()} /></div>
                      : !detail.data ? <p className="p-3 text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</p>
                      : detail.data.lines.length === 0 ? <p className="p-3 text-sm" style={{ color: 'var(--text-muted)' }}>Undone — nothing of it stands.</p>
                      : <RunLines lines={detail.data.lines} />}
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {undoing && (
        <Modal open onClose={() => setUndoing(null)} title={`Undo ${undoing.number}?`} footer={
          <><button className="btn-secondary h-9" onClick={() => setUndoing(null)}>Keep it</button>
            <button className="btn-primary h-9" disabled={undo.isPending} onClick={() => undo.mutate(undoing.id)} data-testid="confirm-run-undo">Undo the run</button></>}>
          <p className="text-sm">Its {inr(undoing.total)} of depreciation comes off its {undoing.assets} {undoing.assets === 1 ? 'asset' : 'assets'}, and its entry in the books is reversed.
            Post again once you have put things right.</p>
        </Modal>
      )}
    </>
  )
}
