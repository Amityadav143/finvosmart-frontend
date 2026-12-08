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

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CheckCircle2, ChevronLeft, ChevronRight, Lock, Plus, RotateCcw, Trash2, XCircle } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { EmptyState } from '@/components/ui/EmptyState'
import { TimeChip, hrs } from '@/components/projects/ProjectParts'
import { timesheetApi } from '@/lib/api/projects'
import { apiError } from '@/lib/apiError'
import { formatDate } from '@/lib/utils'
import type { ProjectOption, TimeStatus, TimesheetWeek } from '@/types/projects'

/** A row of the grid as it is being edited: hours as typed, one per day. */
interface GridRow {
  key: string; projectId: string; projectName: string; projectCode: string; projectOpen: boolean; milestoneId: string | null; milestoneTitle: string | null
  billable: boolean; note: string; hours: string[]; status: (TimeStatus | null)[]; decisionNote: (string | null)[]
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const shift = (day: string, days: number) => { const d = new Date(day + 'T00:00:00'); d.setDate(d.getDate() + days); return iso(d) }
const dayName = (day: string) => new Date(day + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short' })
const dayNum = (day: string) => new Date(day + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
let seq = 0

function fromWeek(w: TimesheetWeek): GridRow[] {
  return w.rows.map(r => ({
    key: `r${++seq}`, projectId: r.projectId, projectName: r.projectName, projectCode: r.projectCode, projectOpen: r.projectOpen,
    milestoneId: r.milestoneId ?? null, milestoneTitle: r.milestoneTitle ?? null, billable: r.billable, note: r.note ?? '',
    hours: r.cells.map(c => (c.hours != null ? String(Number(c.hours)) : '')), status: r.cells.map(c => c.status ?? null),
    decisionNote: r.cells.map(c => c.decisionNote ?? null),
  }))
}

const shape = (rows: GridRow[]) => JSON.stringify(rows.map(r => [r.projectId, r.milestoneId, r.billable, r.note.trim(), r.hours.map(h => (h.trim() === '' ? 0 : Number(h)))]))

export default function TimesheetPage() {
  return (
    <PermissionGate anyOf={['PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_EDIT', 'PROJECT_MANAGE']} showDenied>
      <Suspense fallback={<div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>}><Timesheet /></Suspense>
    </PermissionGate>
  )
}

function Timesheet() {
  // ?tab=approvals (the approvers' notice, the projects page) and ?week=<a day> (hours sent back) — read again when a link
  // to this page is followed while it is open
  const params = useSearchParams()
  const askedTab = params.get('tab') === 'approvals' ? 'approvals' as const : null
  const w = params.get('week'), askedWeek = w && /^\d{4}-\d{2}-\d{2}$/.test(w) ? w : undefined
  const [tab, setTab] = useState<'week' | 'approvals'>(askedTab ?? 'week')
  const [start, setStart] = useState<string | undefined>(askedWeek)
  useEffect(() => { if (askedTab) setTab(askedTab) }, [askedTab])
  useEffect(() => { if (askedWeek) { setStart(askedWeek); setTab('week') } }, [askedWeek])
  const week = useQuery({ queryKey: ['timesheet-week', start ?? 'this'], queryFn: () => timesheetApi.week(start) })
  const approver = week.data?.approver ?? false
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Timesheet</h1>
          <p className="page-subtitle">Hours on projects, day by day — saved hours go for approval, and approved hours count in each project’s costs</p>
        </div>
        <Link href="/projects" className="btn-secondary h-9 text-sm">Projects</Link>
      </div>
      {approver && (
        <div role="tablist" aria-label="Timesheet" className="flex gap-1" style={{ borderBottom: '1px solid var(--border)' }}>
          {([['week', 'My week'], ['approvals', 'Approvals']] as const).map(([k, label]) => (
            <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`ts-tab-${k}`}
              style={{ padding: '8px 14px', fontSize: 13, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer',
                color: tab === k ? 'var(--gold)' : 'var(--text-muted)', borderBottom: tab === k ? '2px solid var(--gold)' : '2px solid transparent' }}>{label}</button>
          ))}
        </div>
      )}
      {tab === 'approvals' && approver ? <Approvals />
        : week.isError ? <LoadError error={week.error} what="your timesheet" onRetry={() => week.refetch()} />
        : !week.data ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
        : <WeekGrid week={week.data} onWeek={setStart} />}
    </div>
  )
}

function WeekGrid({ week, onWeek }: { week: TimesheetWeek; onWeek: (start: string) => void }) {
  const qc = useQueryClient()
  const [rows, setRows] = useState<GridRow[]>(() => fromWeek(week))
  const [saved, setSaved] = useState(() => shape(fromWeek(week)))
  const [adding, setAdding] = useState(false)
  const dirty = shape(rows) !== saved
  // a fresh copy of the same week (the page coming back into view) never wipes hours being typed
  const loaded = useRef(week.start), dirtyNow = useRef(dirty)
  dirtyNow.current = dirty
  useEffect(() => {
    if (week.start === loaded.current && dirtyNow.current) return
    loaded.current = week.start
    const r = fromWeek(week); setRows(r); setSaved(shape(r))
  }, [week])
  const projects = useQuery({ queryKey: ['timesheet-projects'], queryFn: timesheetApi.projects, staleTime: 60_000 })
  const days = week.days

  const totals = useMemo(() => days.map((_, i) => rows.reduce((s, r) => s + Number(r.hours[i] || 0), 0)), [rows, days])
  const weekTotal = totals.reduce((a, b) => a + b, 0)
  const problems: string[] = []
  rows.forEach(r => r.hours.forEach((h, i) => {
    if (h.trim() === '') return
    const n = Number(h)
    if (Number.isNaN(n) || n < 0 || n > 24) problems.push(`${r.projectName}, ${dayName(days[i])}: between 0 and 24 hours`)
  }))
  totals.forEach((t, i) => { if (t > 24) problems.push(`${dayName(days[i])} ${dayNum(days[i])}: more than 24 hours across the rows`) })

  const save = useMutation({
    mutationFn: () => timesheetApi.save({ start: week.start, rows: rows.map(r => ({ projectId: r.projectId, milestoneId: r.milestoneId, billable: r.billable,
      note: r.note.trim() || null, hours: r.hours.map(h => (h.trim() === '' ? null : Number(h))) })) }),
    onSuccess: w => {
      qc.setQueryData(['timesheet-week', week.start], w)
      const r = fromWeek(w); setRows(r); setSaved(shape(r))
      qc.invalidateQueries({ queryKey: ['project-time'] }); qc.invalidateQueries({ queryKey: ['projects-summary'] })
      toast.success('Saved — the hours wait for approval')
    },
    onError: e => toast.error(apiError(e, 'The timesheet could not be saved')),
  })
  const set = (key: string, f: (r: GridRow) => GridRow) => setRows(rs => rs.map(r => (r.key === key ? f(r) : r)))
  const label = `${formatDate(week.start)} – ${formatDate(week.end)}`

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button className="btn-icon w-9 h-9" aria-label="The week before" disabled={dirty} onClick={() => onWeek(shift(week.start, -7))}><ChevronLeft size={16} /></button>
          <span className="font-semibold text-sm" data-testid="ts-week">{label}</span>
          <button className="btn-icon w-9 h-9" aria-label="The week after" disabled={dirty || week.end >= week.today} onClick={() => onWeek(shift(week.start, 7))}><ChevronRight size={16} /></button>
          {!(week.today >= week.start && week.today <= week.end) && <button className="btn-ghost h-8 text-xs" disabled={dirty} onClick={() => onWeek(week.today)}>This week</button>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
          {week.waiting > 0 && <span>{week.waiting} waiting for approval</span>}
          {week.approved > 0 && <span style={{ color: '#15803d' }}>{week.approved} approved</span>}
          {week.sentBack > 0 && <span style={{ color: '#b91c1c', fontWeight: 600 }}>{week.sentBack} sent back — see the red cells</span>}
        </div>
      </div>

      {rows.length === 0 && !adding ? (
        <div className="card" style={{ padding: 0 }}>
          <EmptyState icon={Plus} title="No hours this week yet" description="Add a row for each project you worked on, then fill in the hours day by day."
            action={{ label: 'Add a project', onClick: () => setAdding(true) }} />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="w-full text-sm" data-testid="ts-grid">
            <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
              <th className="table-header min-w-[14rem]">Project</th>
              {days.map(d => <th key={d} className="table-header text-center" style={{ color: d === week.today ? 'var(--gold)' : undefined }}>
                <span className="block">{dayName(d)}</span><span className="block text-[11px] font-normal">{dayNum(d)}</span></th>)}
              <th className="table-header text-right">Total</th><th className="table-header" />
            </tr></thead>
            <tbody>
              {rows.map(r => {
                const hasApproved = r.status.some(s => s === 'APPROVED')
                const total = r.hours.reduce((s, h) => s + Number(h || 0), 0)
                return (
                  <tr key={r.key} className="table-row align-top" data-testid="ts-row">
                    <td className="table-cell">
                      <p className="font-medium">{r.projectName} <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>{r.projectCode}</span></p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{r.milestoneTitle ?? 'Whole project'} · {r.billable ? 'billable' : 'not billable'}
                        {!r.projectOpen && ' · closed'}</p>
                      <input className="input h-8 text-xs mt-1" placeholder="What was done (for the approver)" value={r.note} maxLength={500}
                        onChange={e => set(r.key, x => ({ ...x, note: e.target.value }))} aria-label={`Note for ${r.projectName}`} />
                    </td>
                    {days.map((d, i) => {
                      const st = r.status[i]
                      const future = d > week.today
                      const locked = st === 'APPROVED' || future || !r.projectOpen
                      const tone = st === 'APPROVED' ? 'rgba(34,197,94,0.10)' : st === 'REJECTED' ? 'rgba(220,38,38,0.10)' : st === 'SUBMITTED' ? 'rgba(59,130,246,0.06)' : undefined
                      return (
                        <td key={d} className="table-cell text-center" title={st === 'REJECTED' ? `Sent back: ${r.decisionNote[i] ?? ''}` : st === 'APPROVED' ? 'Approved — fixed' : future ? 'A day still to come' : !r.projectOpen ? 'The project is closed' : undefined}>
                          <div className="relative">
                            <input type="number" min="0" max="24" step="0.25" inputMode="decimal" className="input h-9 w-16 text-center px-1"
                              style={{ background: tone, opacity: future || (!r.projectOpen && st !== 'APPROVED') ? 0.4 : 1, cursor: locked ? 'not-allowed' : undefined }}
                              value={r.hours[i]} disabled={locked}
                              onChange={e => set(r.key, x => ({ ...x, hours: x.hours.map((h, j) => (j === i ? e.target.value : h)) }))}
                              aria-label={`${r.projectName}, ${dayName(d)} ${dayNum(d)}`} data-testid="ts-cell" />
                            {st === 'APPROVED' && <Lock size={10} className="absolute top-1 right-1" style={{ color: '#15803d' }} aria-hidden />}
                          </div>
                        </td>
                      )
                    })}
                    <td className="table-cell text-right font-semibold whitespace-nowrap">{hrs(total)}</td>
                    <td className="table-cell">
                      <button className="btn-icon w-8 h-8" disabled={hasApproved} aria-label={`Remove the row for ${r.projectName}`}
                        title={hasApproved ? 'Approved hours stay on the timesheet' : undefined} onClick={() => setRows(rs => rs.filter(x => x.key !== r.key))}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                )
              })}
              <tr style={{ borderTop: '1px solid var(--border)' }}>
                <td className="table-cell font-semibold">Day total</td>
                {totals.map((t, i) => <td key={i} className="table-cell text-center font-semibold" style={{ color: t > 24 ? '#b91c1c' : undefined }}>{t ? hrs(t) : ''}</td>)}
                <td className="table-cell text-right font-bold" data-testid="ts-total">{hrs(weekTotal)}</td><td />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {problems.length > 0 && <ul className="text-xs" style={{ color: '#b91c1c' }}>{problems.slice(0, 4).map(p => <li key={p}>{p}</li>)}</ul>}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-secondary h-9 text-sm" onClick={() => setAdding(true)} data-testid="ts-add"><Plus size={14} aria-hidden />Add a project</button>
        <span className="flex-1" />
        {dirty && <button className="btn-ghost h-9 text-sm" onClick={() => { const r = fromWeek(week); setRows(r) }}>Undo changes</button>}
        <button className="btn-primary h-9 text-sm" disabled={!dirty || problems.length > 0 || save.isPending} onClick={() => save.mutate()} data-testid="ts-save">
          {save.isPending ? 'Saving…' : 'Save the week'}</button>
      </div>
      {dirty && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Save before moving to another week.</p>}
      {adding && <AddRow options={projects.data ?? []} loading={projects.isLoading} error={projects.error} rows={rows} onClose={() => setAdding(false)}
        onAdd={row => { setRows(rs => [...rs, row]); setAdding(false) }} />}
    </div>
  )
}

function AddRow({ options, loading, error, rows, onClose, onAdd }: {
  options: ProjectOption[]; loading: boolean; error: unknown; rows: GridRow[]; onClose: () => void; onAdd: (r: GridRow) => void
}) {
  const [projectId, setProjectId] = useState('')
  const [milestoneId, setMilestoneId] = useState('')
  const [billable, setBillable] = useState(true)
  const p = options.find(o => o.id === projectId)
  const dup = rows.some(r => r.projectId === projectId && (r.milestoneId ?? '') === milestoneId && r.billable === billable)
  return (
    <Modal open onClose={onClose} title="Add a project to the week" size="sm">
      {error ? <p className="text-sm" style={{ color: '#b91c1c' }}>{apiError(error, 'The projects could not be loaded')}</p> : (
        <div className="space-y-3">
          <div><label className="label label-required" htmlFor="ts-project">Project</label>
            <select id="ts-project" className="input h-10" value={projectId} onChange={e => { setProjectId(e.target.value); setMilestoneId('') }} data-testid="ts-project">
              <option value="">{loading ? 'Loading…' : options.length ? 'Choose…' : 'No project is going on'}</option>
              {options.map(o => <option key={o.id} value={o.id}>{o.name} ({o.projectCode})</option>)}
            </select></div>
          {p && p.milestones.length > 0 && (
            <div><label className="label" htmlFor="ts-ms">Milestone</label>
              <select id="ts-ms" className="input h-10" value={milestoneId} onChange={e => setMilestoneId(e.target.value)}>
                <option value="">The whole project</option>
                {p.milestones.filter(m => m.status !== 'DONE').map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select></div>
          )}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={billable} onChange={e => setBillable(e.target.checked)} />Billable to the client</label>
          {dup && <p className="text-xs" style={{ color: '#b45309' }}>That row is already on the week.</p>}
          <div className="flex justify-end gap-2">
            <button className="btn-secondary h-9" onClick={onClose}>Cancel</button>
            <button className="btn-primary h-9" disabled={!p || dup} data-testid="ts-add-confirm" onClick={() => p && onAdd({
              key: `r${++seq}`, projectId: p.id, projectName: p.name, projectCode: p.projectCode, projectOpen: true, milestoneId: milestoneId || null,
              milestoneTitle: p.milestones.find(m => m.id === milestoneId)?.title ?? null, billable, note: '', hours: Array(7).fill(''),
              status: Array(7).fill(null), decisionNote: Array(7).fill(null),
            })}>Add</button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function Approvals() {
  const qc = useQueryClient()
  const [status, setStatus] = useState<TimeStatus>('SUBMITTED')
  const [projectId, setProjectId] = useState('')
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [sendBack, setSendBack] = useState(false)
  const [note, setNote] = useState('')
  const projects = useQuery({ queryKey: ['timesheet-projects'], queryFn: timesheetApi.projects, staleTime: 60_000 })
  const lines = useQuery({ queryKey: ['time-approvals', status, projectId], queryFn: () => timesheetApi.approvals({ status, projectId: projectId || undefined }) })
  const decide = useMutation({
    mutationFn: (action: 'APPROVE' | 'REJECT' | 'REOPEN') => timesheetApi.decide({ ids: Array.from(chosen), action, note: action === 'REJECT' ? note.trim() : null }),
    onSuccess: d => {
      toast.success(`${d.changed} ${d.changed === 1 ? 'line' : 'lines'} done${d.skipped ? `; ${d.skipped} left as they were` : ''}`)
      setChosen(new Set()); setSendBack(false); setNote('')
      qc.invalidateQueries({ queryKey: ['time-approvals'] }); qc.invalidateQueries({ queryKey: ['projects-summary'] }); qc.invalidateQueries({ queryKey: ['project-time'] })
    },
    onError: e => toast.error(apiError(e, 'The hours could not be decided')),
  })
  const list = lines.data ?? []
  const toggle = (id: string) => setChosen(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const chosenHours = list.filter(l => chosen.has(l.id)).reduce((s, l) => s + Number(l.hours), 0)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 p-1 rounded-xl" role="tablist" aria-label="Which hours" style={{ border: '1px solid var(--border)' }}>
          {([['SUBMITTED', 'Waiting'], ['APPROVED', 'Approved'], ['REJECTED', 'Sent back']] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={status === k} onClick={() => { setStatus(k); setChosen(new Set()) }} className="px-3 h-8 rounded-lg text-sm"
              style={{ background: status === k ? 'var(--gold-muted)' : 'transparent', fontWeight: status === k ? 600 : 400 }}>{label}</button>
          ))}
        </div>
        <select className="input h-9 w-64" value={projectId} onChange={e => { setProjectId(e.target.value); setChosen(new Set()) }} aria-label="Project">
          <option value="">Every project</option>
          {(projects.data ?? []).map(o => <option key={o.id} value={o.id}>{o.name} ({o.projectCode})</option>)}
        </select>
      </div>
      {lines.isError ? <LoadError error={lines.error} what="the hours" onRetry={() => lines.refetch()} />
        : lines.isLoading ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
        : list.length === 0 ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>{status === 'SUBMITTED' ? 'Nothing waiting for approval.' : 'None.'}</div> : (
          <div className="table-wrap">
            <table className="w-full text-sm" data-testid="ts-approvals">
              <thead><tr>
                <th className="table-header"><input type="checkbox" aria-label="Choose all" checked={chosen.size === list.length}
                  onChange={e => setChosen(e.target.checked ? new Set(list.map(l => l.id)) : new Set())} /></th>
                {['Day', 'Person', 'Project', 'Hours', 'Billable', 'Note', 'Status'].map(h => <th key={h} className={`table-header ${h === 'Hours' ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody>{list.map(l => (
                <tr key={l.id} className="table-row">
                  <td className="table-cell"><input type="checkbox" checked={chosen.has(l.id)} onChange={() => toggle(l.id)} aria-label={`Choose ${l.person}, ${formatDate(l.date)}`} /></td>
                  <td className="table-cell whitespace-nowrap">{formatDate(l.date)}</td>
                  <td className="table-cell">{l.person}</td>
                  <td className="table-cell"><Link href={`/projects/${l.projectId}`} className="hover:underline">{l.projectName}</Link>
                    {l.milestoneTitle && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{l.milestoneTitle}</span>}</td>
                  <td className="table-cell text-right">{hrs(l.hours)}</td>
                  <td className="table-cell">{l.billable ? 'Yes' : 'No'}</td>
                  <td className="table-cell text-xs">{l.note ?? ''}{l.decisionNote && <span className="block" style={{ color: '#b91c1c' }}>{l.decisionNote}</span>}</td>
                  <td className="table-cell"><TimeChip status={l.status} label={l.statusLabel} />{l.decidedBy && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{l.decidedBy}</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      {chosen.size > 0 && (
        <div className="flex flex-wrap items-center gap-2" data-testid="ts-decide">
          <span className="text-sm">{chosen.size} chosen · {hrs(chosenHours)}</span>
          {status === 'SUBMITTED' && <button className="btn-primary h-9 text-sm" disabled={decide.isPending} onClick={() => decide.mutate('APPROVE')} data-testid="ts-approve">
            <CheckCircle2 size={14} aria-hidden />Approve</button>}
          {status !== 'REJECTED' && <button className="btn-secondary h-9 text-sm" disabled={decide.isPending} onClick={() => setSendBack(true)} data-testid="ts-send-back">
            <XCircle size={14} aria-hidden />Send back</button>}
          {status !== 'SUBMITTED' && <button className="btn-secondary h-9 text-sm" disabled={decide.isPending} onClick={() => decide.mutate('REOPEN')}>
            <RotateCcw size={14} aria-hidden />Open again</button>}
        </div>
      )}
      {sendBack && (
        <Modal open onClose={() => setSendBack(false)} title="Send the hours back" size="sm">
          <label className="label label-required" htmlFor="ap-note">Why — so they can be put right</label>
          <textarea id="ap-note" className="input" rows={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)} data-testid="ts-note" />
          <div className="flex justify-end gap-2 mt-3">
            <button className="btn-secondary h-9" onClick={() => setSendBack(false)}>Cancel</button>
            <button className="btn-primary h-9" disabled={!note.trim() || decide.isPending} onClick={() => decide.mutate('REJECT')} data-testid="ts-send-back-confirm">Send back</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
