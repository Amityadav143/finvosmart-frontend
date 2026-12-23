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
 * Settings → Editing issued documents (22 December 2026): who may change invoices, quotations, proformas, credit and
 * debit notes, delivery challans and purchase orders after they're issued — nobody (corrected with credit or debit
 * notes), the company's admins and the people they choose here, or everyone who may edit documents. Only those who
 * manage the company's settings change it; the change is recorded in the audit trail.
 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PencilLine, Save, ShieldCheck } from 'lucide-react'
import { docEditingApi, type EditWho } from '@/lib/api/docEditing'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { LoadError } from '@/components/ui/LoadError'
import { apiError, formatDate } from '@/lib/utils'

const ORDER: EditWho[] = ['CHOSEN', 'EVERYONE', 'NOBODY']
const MORE: Record<EditWho, string> = {
  CHOSEN: 'Your company admins can change issued documents; tick the other people who may.',
  EVERYONE: 'Anyone whose role lets them edit invoices or purchase orders can change them after they’re issued too.',
  NOBODY: 'No one changes a document once it’s issued — a mistake is corrected with a credit note or debit note, or by cancelling it and issuing a new one.',
}

export default function DocumentEditingPage() {
  const { can } = usePermissions()
  const canEdit = can('SETTINGS_COMPANY')
  const qc = useQueryClient()
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['document-editing'], queryFn: docEditingApi.get })
  const [who, setWho] = useState<EditWho>('CHOSEN')
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [q, setQ] = useState('')
  useEffect(() => {
    if (!data) return
    setWho(data.who)
    setChosen(new Set(data.people.filter(p => p.chosen).map(p => p.id)))
  }, [data])
  const dirty = !!data && (who !== data.who || data.people.some(p => p.chosen !== chosen.has(p.id)))
  const save = useMutation({
    mutationFn: () => docEditingApi.save(who, Array.from(chosen)),
    onSuccess: v => { qc.setQueryData(['document-editing'], v); toast.success('Saved — it applies from now on') },
    onError: (e: unknown) => toast.error(apiError(e, 'It could not be saved')),
  })
  const people = useMemo(() => {
    const all = data?.people ?? []
    const t = q.trim().toLowerCase()
    return t ? all.filter(p => `${p.name} ${p.email} ${p.roles ?? ''}`.toLowerCase().includes(t)) : all
  }, [data, q])

  return (
    <div className="space-y-5 max-w-3xl" data-testid="docedit-page">
      <div>
        <h1 className="page-title flex items-center gap-2"><PencilLine size={22} style={{ color: 'var(--gold)' }} /> Editing issued documents</h1>
        <p className="page-subtitle">
          Who may change invoices, quotations, proformas, credit and debit notes, delivery challans and purchase orders after they’re
          issued. Drafts are edited as before by anyone who may edit them.
        </p>
      </div>

      {isLoading && <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>}
      {isError && <LoadError error={error} what="This setting" onRetry={() => refetch()} />}

      {data && (
        <>
          <section className="card space-y-3" data-testid="docedit-who">
            <h2 className="text-sm font-semibold">Who may change issued documents</h2>
            <div className="space-y-2" role="radiogroup" aria-label="Who may change issued documents">
              {ORDER.map(w => (
                <label key={w} className="flex items-start gap-3 rounded-lg p-3 cursor-pointer"
                  style={{ border: `1px solid ${who === w ? 'var(--gold)' : 'var(--border)'}`, opacity: canEdit ? 1 : 0.85 }}>
                  <input type="radio" name="who" value={w} checked={who === w} disabled={!canEdit} onChange={() => setWho(w)}
                    className="mt-1" data-testid={`docedit-who-${w}`} />
                  <span>
                    <span className="text-sm font-medium block">{data.choices[w]}</span>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{MORE[w]}</span>
                  </span>
                </label>
              ))}
            </div>
            {data.changedAt && (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }} data-testid="docedit-changed">
                Last changed{data.changedBy ? ` by ${data.changedBy}` : ''} on {formatDate(data.changedAt.slice(0, 10), 'd MMM yyyy')}.
              </p>
            )}
            {!canEdit && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Only someone who manages the company’s settings can change this.</p>}
          </section>

          {who === 'CHOSEN' && (
            <section className="card space-y-3" data-testid="docedit-people">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="text-sm font-semibold">People who may change issued documents</h2>
                <input className="input text-sm" style={{ maxWidth: 240 }} placeholder="Find a person…" value={q} onChange={e => setQ(e.target.value)}
                  aria-label="Find a person" />
              </div>
              <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {people.map(p => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5" data-testid="docedit-person" data-id={p.id}>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {p.email}{p.roles ? ` · ${p.roles}` : ''}
                        {!p.admin && !p.editsDocuments && ' · their role doesn’t edit invoices or purchase orders'}
                      </p>
                    </div>
                    {p.admin ? (
                      <span className="badge text-xs flex items-center gap-1" data-testid="docedit-admin"><ShieldCheck size={12} /> Admin — always</span>
                    ) : (
                      <label className="flex items-center gap-2 text-sm shrink-0">
                        <input type="checkbox" checked={chosen.has(p.id)} disabled={!canEdit} data-testid="docedit-allow"
                          onChange={e => setChosen(prev => {
                            const n = new Set(prev)
                            if (e.target.checked) n.add(p.id); else n.delete(p.id)
                            return n
                          })} />
                        Allowed
                      </label>
                    )}
                  </li>
                ))}
                {!people.length && <li className="py-3 text-sm" style={{ color: 'var(--text-muted)' }}>No one matches.</li>}
              </ul>
            </section>
          )}

          {canEdit && (
            <div className="flex justify-end">
              <button className="btn-primary flex items-center gap-2" disabled={!dirty || save.isPending} onClick={() => save.mutate()}
                data-testid="docedit-save">
                <Save size={15} /> {save.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}

          <div className="card text-xs space-y-1.5" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
            <p>When an issued document is changed, everything that follows from it is brought in line: what was received on it and its
              status, the customer’s balance, the books (its entry is reversed on its own date and posted again) and stock (by the
              difference). Each change is kept on the document — who, when, why and what changed — and in
              the <Link href="/settings/audit-log" className="underline">audit log</Link>.</p>
            <p>Some changes stay out of reach whatever is chosen here, because GST rules or the books need them to: a cancelled document,
              an invoice with a GST e-invoice (IRN), another financial year or number (use <strong>Change number</strong>), a total below what
              has been received, another customer once money is recorded, a date in a locked period, and — on purchase orders — lines with
              goods already received.</p>
          </div>
        </>
      )}
    </div>
  )
}
