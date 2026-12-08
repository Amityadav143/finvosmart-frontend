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

/**
 * Settings → Branches (admin/service/BranchService, admin/calc/BranchRules): the company's shops, offices and
 * warehouses — the head office first — with the people working at each and its sales this financial year. Add one
 * within the plan's branches, change it, switch it off once nobody works there. People are put at a branch under
 * Settings → Users; what they make is their branch's.
 */
import { useState } from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Edit2, Building2, MapPin, Users, Power } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { branchesApi, type BranchInput, type BranchView } from '@/lib/api/branches'
import { GST_STATES } from '@/lib/gstin'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { formatCurrency, apiError } from '@/lib/utils'

const STATES = Object.values(GST_STATES).filter(s => !/Other Territory|Centre Jurisdiction/.test(s)).sort()
const BLANK: BranchInput = { name: '', code: '', address: '', city: '', state: '' }

export default function BranchesPage() {
  const { can } = usePermissions()
  const manage = can('SETTINGS_COMPANY')
  const qc = useQueryClient()
  const [edit, setEdit] = useState<{ id: string | null; form: BranchInput } | null>(null)
  const { data, isLoading, isError, error } = useQuery({ queryKey: ['branches'], queryFn: branchesApi.overview, enabled: manage })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['branches'] }); qc.invalidateQueries({ queryKey: ['branches-active'] }); qc.invalidateQueries({ queryKey: ['subscription'] }) }

  const save = useMutation({
    mutationFn: () => {
      const f = edit!.form, body = { name: f.name.trim(), code: f.code?.trim(), address: f.address?.trim(), city: f.city?.trim(), state: f.state }
      return edit!.id ? branchesApi.update(edit!.id, body) : branchesApi.create(body)
    },
    onSuccess: (b) => { refresh(); toast.success(edit?.id ? 'Branch saved' : `${b.name} added`); setEdit(null); if (b.note) toast(b.note, { duration: 9000 }) },
    onError: (e: any) => toast.error(apiError(e, 'The branch could not be saved')),
  })
  const power = useMutation({
    mutationFn: (b: BranchView) => branchesApi.setActive(b.id!, !b.active),
    onSuccess: (b) => { refresh(); toast.success(b.active ? `${b.name} switched on` : `${b.name} switched off`) },
    onError: (e: any) => toast.error(apiError(e, 'The branch could not be changed')),
  })

  if (!manage) return (
    <div className="card p-6 text-sm" data-testid="branches-no-access">Branches are set up by someone who manages the company’s settings.</div>
  )
  const branches = data?.branches ?? []
  const on = branches.filter(b => b.active).length
  const full = data?.maxBranches != null && on >= data.maxBranches
  // the company's state as written (a name or its GST code), for the note on a branch in another state
  const stateName = (v?: string | null) => (v ? (GST_STATES[v.trim()] ?? v) : '').trim().toLowerCase()
  const sameState = (st: string) => (data?.state ? stateName(st) === stateName(data.state) : null)
  const openNew = () => setEdit({ id: null, form: { ...BLANK, state: STATES.find(x => x.toLowerCase() === stateName(data?.state)) ?? '' } })

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="page-title">Branches</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }} data-testid="branches-summary">
            Your shops, offices and warehouses. People work at one (Settings → Users), and the invoices they make are its.
            {data?.maxBranches != null ? ` Your ${data.planName ?? ''} plan has ${data.maxBranches} ${data.maxBranches === 1 ? 'branch' : 'branches'}.` : ''}
          </p>
          {full && (
            <p className="text-sm mt-1" data-testid="branches-plan-limit">
              {data!.maxBranches === 1 ? 'Your plan has one place of business' : `Your plan’s ${data!.maxBranches} branches are in use`}:{' '}
              <Link href="/settings/subscription" className="underline">a plan with more branches</Link> adds the next one.
            </p>
          )}
        </div>
        <button onClick={openNew} className="btn-primary h-9 text-sm" disabled={full} data-testid="branch-add"
                title={full ? 'Every branch your plan includes is in use' : undefined}>
          <Plus className="w-4 h-4" />Add a branch
        </button>
      </div>

      {isError && <div className="card p-4 text-sm" role="alert">{apiError(error, 'The branches could not be loaded')}</div>}
      {isLoading ? <div className="card p-6 text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div> : (
        <div className="grid gap-3 md:grid-cols-2" data-testid="branch-list">
          {branches.map(b => (
            <div key={b.id ?? 'head-office'} className="card p-4 space-y-2" data-testid="branch" data-code={b.code} data-active={b.active}
                 style={{ opacity: b.active ? 1 : 0.6 }}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold flex items-center gap-2"><Building2 className="w-4 h-4 shrink-0" aria-hidden />{b.name}
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-secondary)' }}>{b.code}</span>
                    {b.headOffice && <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: '#dbeafe', color: '#1e40af' }}>Head office</span>}
                    {!b.active && <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-secondary)' }}>Switched off</span>}
                  </p>
                  {(b.address || b.city || b.state) && (
                    <p className="text-sm mt-1 flex items-start gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                      <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden />{[b.address, b.city, b.state].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button className="btn-ghost h-8 px-2" aria-label={`Change ${b.name}`} data-testid="branch-edit" disabled={!b.id}
                          title={b.id ? undefined : 'The head office is your company’s address: change it under Settings → Company'}
                          onClick={() => b.id && setEdit({ id: b.id, form: { name: b.name, code: b.code, address: b.address ?? '', city: b.city ?? '', state: b.state ?? '' } })}>
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {b.id && !b.headOffice && (
                    <button className="btn-ghost h-8 px-2" aria-label={b.active ? `Switch ${b.name} off` : `Switch ${b.name} on`} data-testid="branch-power"
                            disabled={power.isPending} onClick={() => power.mutate(b)}>
                      <Power className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex gap-4 text-sm">
                <span className="flex items-center gap-1.5" data-testid="branch-people"><Users className="w-3.5 h-3.5" aria-hidden />{b.people} {b.people === 1 ? 'person' : 'people'}</span>
                <span data-testid="branch-sales">Sales {data?.financialYear}: <span className="font-mono">{formatCurrency(Number(b.salesThisYear ?? 0))}</span></span>
              </div>
              {b.note && <p className="text-xs" style={{ color: '#b45309' }} data-testid="branch-note">{b.note}</p>}
            </div>
          ))}
        </div>
      )}
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        Branches share your GST registration{data?.gstin ? ` (${data.gstin})` : ''}: their invoices carry it, and your returns cover them all.
        Separate registrations for branches in other states are coming. Sales are before GST, invoices less credit notes, issued ones only.
      </p>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Change the branch' : 'Add a branch'}
             subtitle="A shop, office or warehouse of your company"
             footer={<div className="flex justify-end gap-2">
               <button className="btn-secondary h-9 text-sm" onClick={() => setEdit(null)}>Cancel</button>
               <button className="btn-primary h-9 text-sm" disabled={save.isPending || !edit?.form.name.trim()} onClick={() => save.mutate()} data-testid="branch-save">
                 {save.isPending ? 'Saving…' : 'Save'}</button>
             </div>}>
        {edit && (
          <form className="space-y-3" onSubmit={e => { e.preventDefault(); save.mutate() }}>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="sm:col-span-2 text-sm">Name<input className="input h-10 mt-1" data-testid="branch-name" value={edit.form.name} maxLength={200} autoFocus
                placeholder="Pune shop" onChange={e => setEdit({ ...edit, form: { ...edit.form, name: e.target.value } })} /></label>
              <label className="text-sm">Code<input className="input h-10 mt-1 font-mono uppercase" data-testid="branch-code" value={edit.form.code ?? ''} maxLength={20}
                placeholder="From the name" onChange={e => setEdit({ ...edit, form: { ...edit.form, code: e.target.value } })} /></label>
            </div>
            <label className="block text-sm">Address<textarea className="input mt-1" rows={2} data-testid="branch-address" value={edit.form.address ?? ''} maxLength={500}
              onChange={e => setEdit({ ...edit, form: { ...edit.form, address: e.target.value } })} /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">City<input className="input h-10 mt-1" data-testid="branch-city" value={edit.form.city ?? ''} maxLength={100}
                onChange={e => setEdit({ ...edit, form: { ...edit.form, city: e.target.value } })} /></label>
              <label className="text-sm">State<select className="input h-10 mt-1" data-testid="branch-state" value={edit.form.state ?? ''}
                onChange={e => setEdit({ ...edit, form: { ...edit.form, state: e.target.value } })}>
                <option value="">—</option>{STATES.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
            </div>
            {data?.state && edit.form.state && sameState(edit.form.state) === false && (
              <p className="text-xs" style={{ color: '#b45309' }} data-testid="branch-other-state">
                Another state than your GST registration ({data.state}): a place of business there needs a registration of its own.
                Finvosmart keeps one per company for now, so this branch’s invoices carry your company’s GSTIN.
              </p>
            )}
          </form>
        )}
      </Modal>
    </div>
  )
}
