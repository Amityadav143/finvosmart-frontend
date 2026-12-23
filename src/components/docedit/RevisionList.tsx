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
/**
 * The changes made to a document after it was issued (22 December 2026): each with who made it, when, from the page or
 * the AI Copilot, why, and what changed — fields, lines and totals, before → after.
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { History, Sparkles } from 'lucide-react'
import type { DocumentRevision } from '@/types'
import { formatDate } from '@/lib/utils'

export function RevisionList({ queryKey, load, count }: { queryKey: unknown[]; load: () => Promise<DocumentRevision[]>; count: number }) {
  const [open, setOpen] = useState<string | null>(null)
  const { data, isLoading, isError } = useQuery({ queryKey, queryFn: load, enabled: count > 0 })
  if (count <= 0) return null
  return (
    <div className="card text-sm space-y-2" data-testid="doc-revisions">
      <h3 className="font-semibold text-sm flex items-center gap-1.5"><History size={14} /> Changed after issue ({count})</h3>
      {isLoading && <p style={{ color: 'var(--text-muted)' }}>Loading the changes…</p>}
      {isError && <p style={{ color: '#dc2626' }}>The changes couldn’t be loaded.</p>}
      {(data ?? []).map(r => (
        <div key={r.id} className="rounded-lg p-2.5" style={{ border: '1px solid var(--border)' }} data-testid="doc-revision">
          <button className="w-full text-left" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Change {r.revision} · {r.editedBy ?? 'someone'} · {formatDate(r.editedAt?.slice(0, 10), 'd MMM yyyy')} {r.editedAt?.slice(11, 16)}
              {r.via === 'COPILOT' && <span className="ml-1 inline-flex items-center gap-0.5"><Sparkles size={11} /> AI Copilot</span>}
            </p>
            <p className="mt-0.5">{r.summary}</p>
            {r.reason && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>Why: {r.reason}</p>}
          </button>
          {open === r.id && <RevisionDetail r={r} />}
        </div>
      ))}
    </div>
  )
}

function Row({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <tr>
      <td className="pr-2 align-top" style={{ color: 'var(--text-secondary)' }}>{label}</td>
      <td className="pr-2 align-top line-through" style={{ color: 'var(--text-muted)' }}>{before || '—'}</td>
      <td className="align-top">{after || '—'}</td>
    </tr>
  )
}

function RevisionDetail({ r }: { r: DocumentRevision }) {
  const c = r.changes ?? {}
  return (
    <div className="mt-2 space-y-2 text-xs" data-testid="doc-revision-detail">
      {(c.fields?.length ?? 0) > 0 && (
        <table className="w-full"><tbody>{c.fields!.map(f => <Row key={f.label} {...f} />)}</tbody></table>
      )}
      {(c.lines ?? []).map((l, i) => (
        <div key={i}>
          <p className="font-medium">{l.kind === 'ADDED' ? 'Line added' : l.kind === 'REMOVED' ? 'Line removed' : 'Line changed'}: {l.label}</p>
          {(l.changes?.length ?? 0) > 0 && <table className="w-full"><tbody>{l.changes!.map(f => <Row key={f.label} {...f} />)}</tbody></table>}
        </div>
      ))}
      {(c.totals?.length ?? 0) > 0 && (
        <table className="w-full"><tbody>{c.totals!.map(f => <Row key={f.label} {...f} />)}</tbody></table>
      )}
    </div>
  )
}
