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
import { ArrowLeft, FileText, Pencil, Receipt, Timer, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { ExtraFields, useExtraFields } from '@/components/industry/ExtraFields'
import { ProjectForm } from '@/components/projects/ProjectForm'
import { Bar, FlagChips, MOVE_STYLE, ProjectChip, hrs, schedule } from '@/components/projects/ProjectParts'
import { MilestonesTab, MoneyTab, TimeTab } from '@/components/projects/ProjectTabs'
import { projectsApi } from '@/lib/api/projects'
import { apiError } from '@/lib/apiError'
import { useIndustry } from '@/lib/hooks/useIndustry'
import { inr } from '@/lib/money'
import { formatDate } from '@/lib/utils'
import type { ProjectDetail, ProjectMove } from '@/types/projects'

type Tab = 'overview' | 'milestones' | 'time' | 'money'

export default function ProjectPage() {
  return (
    <PermissionGate anyOf={['PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_EDIT', 'PROJECT_MANAGE']} showDenied>
      <Project />
    </PermissionGate>
  )
}

function Project() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const ind = useIndustry()
  const many = ind.name('/projects', 'Projects'), one = ind.one('/projects', 'Project')
  const [tab, setTab] = useState<Tab>('overview')
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirm, setConfirm] = useState<ProjectMove | null>(null)
  const q = useQuery({ queryKey: ['project', id], queryFn: () => projectsApi.get(id) })
  const put = (p: ProjectDetail) => {
    qc.setQueryData(['project', id], p)
    qc.invalidateQueries({ queryKey: ['projects'] }); qc.invalidateQueries({ queryKey: ['projects-summary'] })
  }
  const move = useMutation({
    mutationFn: (m: ProjectMove) => projectsApi.move(id, m.status),
    onSuccess: (p, m) => { put(p); setConfirm(null); toast.success(`${one}: ${m.label.toLowerCase()}`) },
    onError: e => toast.error(apiError(e, `The ${one.toLowerCase()} could not be moved`)),
  })
  const remove = useMutation({
    mutationFn: () => projectsApi.remove(id),
    onSuccess: () => { toast.success(`${one} deleted`); qc.invalidateQueries({ queryKey: ['projects'] }); router.push('/projects') },
    onError: e => toast.error(apiError(e, `The ${one.toLowerCase()} could not be deleted`)),
  })

  if (q.isError) return <LoadError error={q.error} what={`this ${one.toLowerCase()}`} onRetry={() => q.refetch()} />
  if (!q.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  const p = q.data
  const sch = schedule(p.startDate, p.endDate, p.status)
  const m = p.money
  const done = p.milestones.filter(x => x.status === 'DONE').length
  const ask = (mv: ProjectMove) => (mv.status === 'CANCELLED' || mv.status === 'COMPLETED' ? setConfirm(mv) : move.mutate(mv))

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/projects" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />{many}</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="page-title">{p.name}</h1><ProjectChip status={p.status} label={p.statusLabel} /></div>
          <p className="page-subtitle">
            <span className="font-mono">{p.projectCode}</span>{p.customerName ? ` · ${p.customerName}` : ' · Internal'}{p.managerName ? ` · managed by ${p.managerName}` : ''}
            {p.contractId && <> · under <Link href={`/contracts/${p.contractId}`} className="underline" style={{ color: 'var(--gold)' }}>{p.contractNumber ?? p.contractTitle}</Link></>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="project-actions">
          {p.moves.map(mv => (
            <button key={mv.status} className={`${MOVE_STYLE[mv.status] === 'primary' ? 'btn-primary' : MOVE_STYLE[mv.status] === 'danger' ? 'btn-ghost' : 'btn-secondary'} h-9 text-sm`}
              disabled={move.isPending} onClick={() => ask(mv)} data-testid={`move-${mv.status.toLowerCase()}`}>{mv.label}</button>
          ))}
          {p.actions.includes('EDIT') && <button className="btn-secondary h-9 text-sm" onClick={() => setEditing(true)} data-testid="project-edit"><Pencil className="w-4 h-4" aria-hidden />Edit</button>}
          {p.actions.includes('INVOICE') && <Link href={`/invoicing/new?project=${p.id}`} className="btn-secondary h-9 text-sm" data-testid="project-invoice"><FileText className="w-4 h-4" aria-hidden />Invoice</Link>}
          {p.actions.includes('BILL') && <Link href={`/purchases/bills/new?project=${p.id}`} className="btn-secondary h-9 text-sm"><Receipt className="w-4 h-4" aria-hidden />Record a cost</Link>}
          {p.actions.includes('LOG_TIME') && <Link href="/timesheet" className="btn-secondary h-9 text-sm"><Timer className="w-4 h-4" aria-hidden />Log time</Link>}
          {p.actions.includes('DELETE') && <button className="btn-icon w-9 h-9" aria-label={`Delete this ${one.toLowerCase()}`} onClick={() => setDeleting(true)}><Trash2 size={15} /></button>}
        </div>
      </div>

      {p.flags.length > 0 && (
        <div className="rounded-xl px-4 py-3" style={{ background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)' }} role="status">
          <FlagChips flags={p.flags} />
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="project-kpis">
        <div className="card">
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Milestones</p>
          <p className="text-lg font-bold">{p.milestones.length ? `${done} of ${p.milestones.length}` : 'None yet'} <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>{p.milestones.length ? `${p.progress}%` : ''}</span></p>
          <Bar pct={p.progress} color="#15803d" label="Milestones done" />
        </div>
        <div className="card">
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Schedule</p>
          <p className="text-lg font-bold" style={{ color: sch?.late ? '#b91c1c' : undefined }}>{sch?.label ?? 'No dates set'}</p>
          <Bar pct={sch?.pct ?? 0} color={sch?.late ? '#ef4444' : '#6366f1'} label="Time elapsed" />
        </div>
        <div className="card">
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Hours</p>
          <p className="text-lg font-bold">{hrs(p.hours.logged)}{p.estimatedHours ? <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}> of {hrs(p.estimatedHours)}</span> : null}</p>
          {p.estimatedHours ? <Bar pct={(Number(p.hours.logged) / Number(p.estimatedHours)) * 100} color={Number(p.hours.logged) > Number(p.estimatedHours) ? '#ef4444' : '#0ea5e9'} label="Hours used" />
            : <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{hrs(p.hours.waiting)} waiting for approval</p>}
        </div>
        {m ? (
          <div className="card">
            <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Margin (before GST)</p>
            <p className="text-lg font-bold" style={{ color: m.margin < 0 ? '#b91c1c' : '#15803d' }}>{inr(m.margin)} <span className="text-xs font-normal">{m.marginPct != null ? `${m.marginPct}%` : ''}</span></p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>billed {inr(m.billed)} · costs {inr(m.costs)}</p>
          </div>
        ) : p.contractValue != null ? (
          <div className="card"><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Contract value</p><p className="text-lg font-bold">{inr(p.contractValue)}</p></div>
        ) : <div className="card" />}
      </div>

      {m && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="card">
            <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}><span>Billed of the contract value</span>
              <span>{m.contractValue != null ? `${inr(m.billed)} of ${inr(m.contractValue)}${m.billedPct != null ? ` · ${m.billedPct}%` : ''}` : 'no contract value set'}</span></div>
            <Bar pct={Number(m.billedPct ?? 0)} color="#2563eb" label="Billed" testId="billed-bar" />
          </div>
          <div className="card">
            <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}><span>Costs of the budget</span>
              <span>{m.budget != null ? `${inr(m.costs)} of ${inr(m.budget)}${m.budgetUsedPct != null ? ` · ${m.budgetUsedPct}%` : ''}` : 'no budget set'}</span></div>
            <Bar pct={Number(m.budgetUsedPct ?? 0)} color={Number(m.budgetUsedPct ?? 0) > 100 ? '#ef4444' : '#f59e0b'} label="Budget used" testId="budget-bar" />
          </div>
        </div>
      )}

      <div role="tablist" aria-label={`${one} sections`} className="flex flex-wrap gap-1" style={{ borderBottom: '1px solid var(--border)' }}>
        {([['overview', 'Overview'], ['milestones', `Milestones (${p.milestones.length})`], ['time', 'Time'], ...(p.values ? [['money', 'Billing & costs']] : [])] as [Tab, string][]).map(([k, label]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`tab-${k}`}
            style={{ padding: '8px 14px', fontSize: 13, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer',
              color: tab === k ? 'var(--gold)' : 'var(--text-muted)', borderBottom: tab === k ? '2px solid var(--gold)' : '2px solid transparent' }}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && <Overview p={p} canEdit={p.actions.includes('EDIT')} />}
      {tab === 'milestones' && <MilestonesTab p={p} onChanged={put} />}
      {tab === 'time' && <TimeTab p={p} />}
      {tab === 'money' && p.values && <MoneyTab p={p} />}

      {editing && <ProjectForm project={p} one={one} values={p.values} onClose={() => setEditing(false)} onSaved={d => { put(d); setEditing(false) }} />}
      {confirm && (
        <Modal open onClose={() => setConfirm(null)} title={`${confirm.label} — ${p.name}?`} size="sm">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {confirm.status === 'CANCELLED' ? 'Time can no longer be logged on it, and it leaves the projects going on. It can be reopened later.'
              : `It is marked complete today${p.milestones.length - done > 0 ? ` — ${p.milestones.length - done} milestone(s) are not done yet` : ''}. Time can no longer be logged on it; it can be reopened.`}</p>
          <div className="flex justify-end gap-2 mt-4">
            <button className="btn-secondary h-9" onClick={() => setConfirm(null)}>Not now</button>
            <button className={confirm.status === 'CANCELLED' ? 'btn-danger h-9' : 'btn-primary h-9'} disabled={move.isPending} onClick={() => move.mutate(confirm)}
              data-testid="move-confirm">{confirm.label}</button>
          </div>
        </Modal>
      )}
      {deleting && (
        <Modal open onClose={() => setDeleting(false)} title={`Delete ${p.projectCode}?`} size="sm">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Nothing belongs to it yet — no invoice, bill, order or time — so it can go. Its milestones go with it.</p>
          <div className="flex justify-end gap-2 mt-4">
            <button className="btn-secondary h-9" onClick={() => setDeleting(false)}>Keep it</button>
            <button className="btn-danger h-9" disabled={remove.isPending} onClick={() => remove.mutate()} data-testid="project-delete">Delete</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Overview({ p, canEdit }: { p: ProjectDetail; canEdit: boolean }) {
  const extra = useExtraFields('PROJECT', p.id)
  const [savingExtra, setSavingExtra] = useState(false)
  const facts: [string, React.ReactNode][] = [
    ['Starts', p.startDate ? formatDate(p.startDate) : '—'], ['Ends', p.endDate ? formatDate(p.endDate) : '—'],
    ...(p.completedOn ? [['Completed on', formatDate(p.completedOn)] as [string, React.ReactNode]] : []),
    ['Estimated hours', p.estimatedHours != null ? hrs(p.estimatedHours) : '—'],
    ['Contract value', p.contractValue != null ? inr(p.contractValue) : '—'],
    ...(p.values ? [['Budget', p.budgetAmount != null ? inr(p.budgetAmount) : '—'], ['Billing rate', p.billingRate != null ? `${inr(p.billingRate)}/hour` : '—'],
      ['Cost per hour', p.costRate != null ? `${inr(p.costRate)}/hour` : '—']] as [string, React.ReactNode][] : []),
    ['Client', p.customerName ?? 'Internal'], ['Manager', p.managerName ?? '—'],
    ['Created', `${p.createdAt ? formatDate(p.createdAt) : ''}${p.createdBy ? ` by ${p.createdBy}` : ''}` || '—'],
  ]
  const save = async () => {
    const xp = extra.problem(); if (xp) { toast.error(xp); return }
    setSavingExtra(true)
    try { const warn = await extra.save(p.id); if (warn) toast.error(warn); else toast.success('Details saved') }
    finally { setSavingExtra(false) }
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <dl className="card grid grid-cols-2 gap-3 text-sm lg:col-span-2" data-testid="project-facts">
        {facts.map(([k, v]) => <div key={k}><dt className="text-xs" style={{ color: 'var(--text-muted)' }}>{k}</dt><dd className="font-medium">{v}</dd></div>)}
        {p.description && <div className="col-span-2"><dt className="text-xs" style={{ color: 'var(--text-muted)' }}>Description</dt>
          <dd className="whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>{p.description}</dd></div>}
      </dl>
      <section className="card space-y-3" aria-label="Extra details">
        <h3 className="font-semibold text-sm">Details</h3>
        {extra.loading ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</p>
          : extra.fields.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No extra fields are set up for projects. They are added under Settings → Industry → Extra fields.</p>
          : <><div className="grid grid-cols-1 gap-3"><ExtraFields state={extra} title=" " readOnly={!canEdit} /></div>
            {canEdit && <button className="btn-secondary h-9 text-sm" disabled={savingExtra} onClick={save} data-testid="project-details">{savingExtra ? 'Saving…' : 'Save details'}</button>}</>}
      </section>
    </div>
  )
}
