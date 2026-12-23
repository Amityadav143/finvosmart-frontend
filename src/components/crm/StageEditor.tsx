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

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { apiError } from '@/lib/apiError'
import { pipelineApi, STAGE_COLORS, STAGE_KINDS, type Column, type StageKind } from '@/lib/api/pipeline'

type Row = { id: string | null; name: string; kind: StageKind; color: string; count: number }

/**
 * Leads → Edit stages: a company's own pipeline, left to right. Each stage keeps one of the seven standard meanings
 * (new, contacted, qualified, proposal, negotiation, won, lost), so reports and the AI Copilot read it the same; a
 * removed stage's leads go to a stage chosen for them. The server checks it all again (StageRules).
 */
export function StageEditor({ columns, onClose, onSaved }: { columns: Column[]; onClose: () => void; onSaved: () => void }) {
  const [rows, setRows] = useState<Row[]>(columns.map(c => ({ id: c.stage.id, name: c.stage.name, kind: c.stage.kind, color: c.stage.color, count: c.count })))
  const [moves, setMoves] = useState<Record<string, string>>({})
  const removed = columns.filter(c => !rows.some(r => r.id === c.stage.id))
  const full = rows.length >= 15
  const kept = rows.filter(r => r.id)

  const set = (i: number, part: Partial<Row>) => setRows(rs => rs.map((r, j) => j === i ? { ...r, ...part } : r))
  const swap = (i: number, j: number) => setRows(rs => { const n = [...rs]; [n[i], n[j]] = [n[j], n[i]]; return n })

  const problem = (() => {
    if (rows.length < 3) return 'Keep at least 3 stages: somewhere to start, to win and to lose.'
    if (rows.length > 15) return 'A pipeline can have at most 15 stages.'
    const names = new Set<string>()
    let closedSeen = false
    for (const r of rows) {
      const n = r.name.trim()
      if (!n) return 'Give every stage a name.'
      if (n.length > 40) return `"${n.slice(0, 20)}…" is too long (at most 40 characters).`
      if (names.has(n.toLowerCase())) return `Two stages are called "${n}".`
      names.add(n.toLowerCase())
      const closed = r.kind === 'WON' || r.kind === 'LOST'
      if (closed) closedSeen = true
      else if (closedSeen) return `"${n}" is still open, so put it before the won and lost stages.`
    }
    if (rows[0].kind === 'WON' || rows[0].kind === 'LOST') return "New leads land in the first stage, so it can't be a won or lost one."
    if (!rows.some(r => r.kind === 'WON')) return 'Keep a stage for leads you win.'
    if (!rows.some(r => r.kind === 'LOST')) return 'Keep a stage for leads you lose.'
    for (const c of removed) if (c.count > 0 && !moves[c.stage.id]) return `Say where the ${c.count} lead${c.count === 1 ? '' : 's'} in "${c.stage.name}" go.`
    return null
  })()

  const save = useMutation({
    mutationFn: () => pipelineApi.saveStages(rows.map(r => ({ id: r.id, name: r.name.trim(), kind: r.kind, color: r.color })),
      Object.fromEntries(Object.entries(moves).filter(([k]) => removed.some(c => c.stage.id === k)))),
    onSuccess: () => { toast.success('Stages saved'); onSaved() },
    onError: (e: any) => toast.error(apiError(e, "Couldn't save the stages")),
  })

  return (
    <Modal open onClose={onClose} title="Your pipeline's stages" size="lg"
      subtitle="Name them your way. What each one means (new, won, lost…) keeps reports and the AI Copilot right.">
      <div className="space-y-2" data-testid="stage-editor">
        {rows.map((r, i) => (
          <div key={r.id ?? `new-${i}`} className="flex flex-wrap items-center gap-2 rounded-xl p-2" style={{ border: '1px solid var(--border)' }} data-testid="stage-row">
            <div className="flex flex-col">
              <button type="button" aria-label={`Move ${r.name || 'stage'} left`} disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowUp className="w-3.5 h-3.5" /></button>
              <button type="button" aria-label={`Move ${r.name || 'stage'} right`} disabled={i === rows.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown className="w-3.5 h-3.5" /></button>
            </div>
            <input className="input h-9 flex-1 min-w-[140px]" value={r.name} maxLength={40} aria-label={`Stage ${i + 1} name`}
              onChange={e => set(i, { name: e.target.value })} />
            <select className="input h-9 w-36" value={r.kind} aria-label={`What "${r.name}" means`} onChange={e => set(i, { kind: e.target.value as StageKind })}>
              {STAGE_KINDS.map(k => <option key={k.kind} value={k.kind}>{k.label}</option>)}
            </select>
            <div className="flex gap-1" role="radiogroup" aria-label={`Colour of ${r.name}`}>
              {STAGE_COLORS.map(c => <button key={c} type="button" role="radio" aria-checked={r.color === c} aria-label={c}
                onClick={() => set(i, { color: c })} className="w-5 h-5 rounded-full"
                style={{ background: c, outline: r.color === c ? `2px solid ${c}` : 'none', outlineOffset: 2 }} />)}
            </div>
            <span className="text-xs w-16 text-right" style={{ color: 'var(--text-muted)' }}>{r.id ? `${r.count} lead${r.count === 1 ? '' : 's'}` : 'new'}</span>
            <button type="button" aria-label={`Remove ${r.name || 'stage'}`} data-testid="stage-remove" onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}>
              <Trash2 className="w-4 h-4" style={{ color: '#dc2626' }} /></button>
          </div>
        ))}
        <button type="button" className="btn-secondary h-9 text-sm" data-testid="stage-add" disabled={full}
          onClick={() => setRows(rs => { const firstClosed = rs.findIndex(x => x.kind === 'WON' || x.kind === 'LOST'); const n = [...rs]
            n.splice(firstClosed < 0 ? n.length : firstClosed, 0, { id: null, name: '', kind: 'QUALIFIED', color: STAGE_COLORS[(rs.length) % STAGE_COLORS.length], count: 0 }); return n })}>
          <Plus className="w-4 h-4" aria-hidden />Add a stage</button>

        {removed.filter(c => c.count > 0).map(c => (
          <div key={c.stage.id} className="rounded-xl p-3 text-sm flex flex-wrap items-center gap-2" style={{ background: 'var(--bg-surface)' }} data-testid="stage-moves">
            <span>The {c.count} lead{c.count === 1 ? '' : 's'} in <strong>{c.stage.name}</strong> go to</span>
            <select className="input h-9 w-48" aria-label={`Where the leads in ${c.stage.name} go`} value={moves[c.stage.id] ?? ''}
              onChange={e => setMoves(m => ({ ...m, [c.stage.id]: e.target.value }))}>
              <option value="">Choose a stage…</option>
              {kept.map(k => <option key={k.id!} value={k.id!}>{k.name || 'unnamed'}</option>)}
            </select>
          </div>
        ))}

        <div className="flex items-center justify-between gap-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
          <p className="text-xs" style={{ color: problem ? '#dc2626' : 'var(--text-muted)' }} data-testid="stage-problem">{problem ?? 'New leads land in the first stage.'}</p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary h-9" onClick={onClose}>Cancel</button>
            <button type="button" className="btn-primary h-9" data-testid="stage-save" disabled={!!problem || save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? 'Saving…' : 'Save stages'}</button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
