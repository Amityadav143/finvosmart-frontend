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

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, TrendingUp, IndianRupee, Target, Award, CalendarClock, UserCheck, Settings2, Radio, Search, ListChecks } from 'lucide-react'
import { crmApi } from '@/lib/api/crm'
import { pipelineApi, sourceLabel, SOURCE_LABELS, type Board, type Column, type LeadCard } from '@/lib/api/pipeline'
import { Modal } from '@/components/ui/Modal'
import { KanbanBoard, MoveTo } from '@/components/kanban/KanbanBoard'
import { LeadPanel } from '@/components/crm/LeadPanel'
import { StageEditor } from '@/components/crm/StageEditor'
import { formatCurrency, formatDate } from '@/lib/utils'
import { apiError } from '@/lib/apiError'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useIndustry } from '@/lib/hooks/useIndustry'
import { useUrlParams } from '@/lib/hooks/useUrlParams'
import { useDebounce } from '@/lib/hooks'
import { todayIST } from '@/lib/money'

const EMPTY_FORM = { name: '', email: '', phone: '', companyName: '', source: 'WEBSITE', estimatedValue: '', nextFollowUp: '', notes: '' }
const MANUAL_SOURCES = ['WEBSITE', 'REFERRAL', 'COLD_CALL', 'EVENT', 'WALK_IN', 'WHATSAPP', 'OTHER']

/**
 * CRM → Leads: the pipeline as a board. Drag a lead to another stage or place (or use its "Move to"); a lead moved to a
 * lost stage asks why. Filter by owner, source and words; open a lead for its details, history and tasks. Company
 * admins (CRM_ADMIN) name the stages their own way and set up where leads come in from.
 */
export default function LeadsPage() {
  const qc = useQueryClient()
  const { canAny } = usePermissions()
  const canCreate = canAny('CRM_CREATE', 'CRM_ADMIN')
  const canMove = canAny('CRM_CREATE', 'CRM_EDIT', 'CRM_ADMIN')
  const canAdmin = canAny('CRM_ADMIN')
  const canMakeCustomer = canAny('CRM_CREATE', 'CRM_ADMIN')
  const ind = useIndustry()
  const one = ind.one('/crm/leads', 'Lead'), many = ind.name('/crm/leads', 'Leads')
  const today = todayIST()

  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [openId, setOpenId] = useState<string | null>(null)
  const [editStages, setEditStages] = useState(false)
  const [lost, setLost] = useState<{ id: string; to: string; afterId: string | null; name: string } | null>(null)
  const [owner, setOwner] = useState('ALL')
  const [source, setSource] = useState('')
  const [closedDays, setClosedDays] = useState(90)
  const [q, setQ] = useState('')
  const dq = useDebounce(q, 300)
  useUrlParams(p => {
    if (p.get('new') === '1' && canCreate) setShowCreate(true)
    const o = p.get('open'); if (o) setOpenId(o)
  })

  const filter = { owner, source, q: dq.trim() || undefined, closedDays }
  const key = ['crm-board', filter]
  const { data: board, isLoading, isError, refetch } = useQuery({ queryKey: key, queryFn: () => pipelineApi.board(filter), placeholderData: keepPreviousData })
  const refresh = () => qc.invalidateQueries({ queryKey: ['crm-board'] })

  const openCard = board?.columns.flatMap(c => c.cards).find(c => c.id === openId)
  const { data: fetchedCard } = useQuery({ queryKey: ['lead-card', openId], queryFn: () => pipelineApi.card(openId!), enabled: !!openId && !!board && !openCard })
  const panelLead = openCard ?? fetchedCard

  const createMutation = useMutation({
    mutationFn: (d: any) => crmApi.leads.create(d),
    onSuccess: () => { refresh(); setShowCreate(false); setForm(EMPTY_FORM); toast.success('Lead added') },
    onError: (e: any) => toast.error(apiError(e, "Couldn't add the lead")),
  })
  const convertMutation = useMutation({
    mutationFn: (id: string) => crmApi.leads.convert(id),
    onSuccess: r => { refresh(); qc.invalidateQueries({ queryKey: ['customers'] }); toast.success(r.created ? `${r.customer.name} added as a customer` : `Linked to your customer ${r.customer.name}`) },
    onError: (e: any) => toast.error(apiError(e, "Couldn't make the lead a customer")),
  })
  const moveMutation = useMutation({
    mutationFn: (m: { id: string; to: string; afterId: string | null; lostReason?: string }) => pipelineApi.move(m.id, m.to, m.afterId, m.lostReason),
    onMutate: async m => {
      // the card moves at once; the server's answer (or an error) settles it
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<Board>(key)
      if (before) qc.setQueryData<Board>(key, moveLocally(before, m.id, m.to, m.afterId))
      return { before }
    },
    onError: (e: any, _m, ctx) => { if (ctx?.before) qc.setQueryData(key, ctx.before); toast.error(apiError(e, "Couldn't move the lead")) },
    onSettled: refresh,
  })

  const stageOf = (id: string) => board?.columns.find(c => c.stage.id === id)?.stage
  const onMove = (id: string, to: string, afterId: string | null) => {
    const st = stageOf(to)
    const card = board?.columns.flatMap(c => c.cards).find(c => c.id === id)
    if (st?.kind === 'LOST' && card?.stageId !== to) { setLost({ id, to, afterId, name: card?.name ?? 'this lead' }); return }
    moveMutation.mutate({ id, to, afterId })
  }

  const stats = useMemo(() => {
    const cols = board?.columns ?? []
    const total = cols.reduce((s, c) => s + c.count, 0)
    const won = cols.filter(c => c.stage.kind === 'WON')
    const wonCount = won.reduce((s, c) => s + c.count, 0)
    return {
      total, winRate: total > 0 ? Math.round((wonCount / total) * 100) : 0,
      wonValue: won.reduce((s, c) => s + Number(c.value || 0), 0),
      openValue: cols.filter(c => c.stage.kind !== 'WON' && c.stage.kind !== 'LOST').reduce((s, c) => s + Number(c.value || 0), 0),
      open: cols.filter(c => c.stage.kind !== 'WON' && c.stage.kind !== 'LOST').reduce((s, c) => s + c.count, 0),
    }
  }, [board])

  const stageCols = (board?.columns ?? []).map(c => ({ key: c.stage.id, title: c.stage.name }))
  const columns = (board?.columns ?? []).map(c => ({
    key: c.stage.id, title: c.stage.name, color: c.stage.color, count: c.count, cards: c.cards,
    sub: Number(c.value) > 0 ? formatCurrency(Number(c.value)) : undefined,
    footer: c.count > c.cards.length ? <p className="text-xs" style={{ color: 'var(--text-muted)' }}>and {c.count - c.cards.length} more — narrow the board with the filters</p> : undefined,
  }))

  return (
    <div className="space-y-5" data-testid="leads-page">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat icon={Target} tone="#3b82f6" label={`Total ${many}`} value={String(stats.total)} />
        <Stat icon={Award} tone="#22c55e" label="Win Rate" value={`${stats.winRate}%`} />
        <Stat icon={IndianRupee} tone="var(--gold)" label="Won Value" value={formatCurrency(stats.wonValue)} />
        <Stat icon={TrendingUp} tone="#8b5cf6" label="Active Pipeline" value={`${stats.open}`} sub={stats.openValue > 0 ? formatCurrency(stats.openValue) : undefined} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl" style={{ letterSpacing: '-0.02em' }}>Sales Pipeline</h2>
        <div className="flex flex-wrap items-center gap-2">
          {canAdmin && <Link href="/crm/lead-sources" className="btn-secondary h-9 text-sm" data-testid="leads-sources"><Radio className="w-4 h-4" aria-hidden />Lead sources</Link>}
          {canAdmin && board && <button type="button" className="btn-secondary h-9 text-sm" data-testid="leads-edit-stages" onClick={() => setEditStages(true)}>
            <Settings2 className="w-4 h-4" aria-hidden />Edit stages</button>}
          <Link href="/tasks" className="btn-secondary h-9 text-sm"><ListChecks className="w-4 h-4" aria-hidden />Tasks</Link>
          {canCreate && <button onClick={() => setShowCreate(true)} className="btn-primary h-9"><Plus className="w-4 h-4" /> New {one}</button>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" data-testid="leads-filters">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden />
          <input className="input h-9 pl-9 w-56" placeholder="Name, company, phone…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search leads" />
        </div>
        <select className="input h-9 w-44" aria-label="Whose leads" value={owner} onChange={e => setOwner(e.target.value)}>
          <option value="ALL">Everyone's</option><option value="ME">Mine</option><option value="NONE">Nobody's yet</option>
          {(board?.people ?? []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="input h-9 w-40" aria-label="Where from" value={source} onChange={e => setSource(e.target.value)}>
          <option value="">Every source</option>
          {Object.keys(SOURCE_LABELS).filter(k => k !== 'MANUAL').map(k => <option key={k} value={k}>{SOURCE_LABELS[k]}</option>)}
        </select>
        <select className="input h-9 w-52" aria-label="Won and lost leads shown" value={closedDays} onChange={e => setClosedDays(Number(e.target.value))}>
          <option value={30}>Won & lost: last 30 days</option><option value={90}>Won & lost: last 90 days</option>
          <option value={365}>Won & lost: last year</option><option value={0}>Won & lost: all</option>
        </select>
        {!!board?.lostReasons.length && (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }} data-testid="lost-reasons">
            Lost lately: {board.lostReasons.slice(0, 3).map(r => `${r.reason} (${r.count})`).join(', ')}</p>
        )}
      </div>

      {isError && (
        <div className="card flex items-center justify-between gap-3" role="alert">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Couldn&apos;t load the leads.</p>
          <button className="btn-secondary h-8" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {isLoading && !board ? (
        <div className="flex gap-3 overflow-hidden">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton rounded-2xl flex-shrink-0" style={{ width: 272, height: 360 }} />)}</div>
      ) : board && (
        <KanbanBoard<LeadCard> columns={columns} canMove={canMove} testId="lead-board" emptyText="No leads here"
          onMove={(id, to, afterId) => onMove(id, to, afterId)}
          renderCard={(lead, col) => (
            <div className="rounded-xl p-3" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }} data-testid="lead-card" data-lead={lead.name}>
              <div className="flex items-start justify-between gap-2">
                <button type="button" className="text-xs font-semibold mb-1 truncate block text-left hover:underline flex-1" style={{ color: 'var(--text-primary)' }}
                  onClick={() => setOpenId(lead.id)} aria-label={`Open ${lead.name}`}>{lead.name}</button>
                {lead.owner && <span className="text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                  title={`Owner: ${lead.owner}`}>{initials(lead.owner)}</span>}
              </div>
              {lead.companyName && <p className="text-xs mb-1 truncate" style={{ color: 'var(--text-muted)' }}>{lead.companyName}</p>}
              {lead.requirement && <p className="text-xs mb-1 truncate" style={{ color: 'var(--text-secondary)' }}>{lead.requirement}</p>}
              {!!lead.estimatedValue && <p className="text-xs font-bold mb-1" style={{ color: 'var(--gold)' }}>{formatCurrency(lead.estimatedValue)}</p>}
              {(lead.phone || lead.email) && <p className="text-xs mb-1 truncate" style={{ color: 'var(--text-muted)' }}>{lead.phone || lead.email}</p>}
              {lead.nextFollowUp && col.cards && !['WON', 'LOST'].includes(lead.status) && (
                <p className="text-xs mb-1 flex items-center gap-1" style={{ color: lead.nextFollowUp <= today ? 'var(--danger, #ef4444)' : 'var(--text-muted)' }}>
                  <CalendarClock className="w-3 h-3" aria-hidden />
                  {lead.nextFollowUp < today ? 'Follow-up overdue · ' : lead.nextFollowUp === today ? 'Follow up today · ' : 'Follow up '}
                  {formatDate(lead.nextFollowUp)}
                </p>
              )}
              {lead.status === 'LOST' && lead.lostReason && <p className="text-xs mb-1" style={{ color: '#dc2626' }}>Lost: {lead.lostReason}</p>}
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                {lead.source && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }} data-testid="lead-source">{sourceLabel(lead.source)}</span>}
                {lead.openTasks > 0 && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(59,130,246,0.1)', color: '#3b82f6' }}>
                  {lead.openTasks} task{lead.openTasks === 1 ? '' : 's'}</span>}
              </div>
              {lead.convertedToCustomerId ? (
                <p className="text-xs mb-1 flex items-center gap-1" style={{ color: '#16a34a' }}><UserCheck className="w-3 h-3" aria-hidden />Customer</p>
              ) : lead.status === 'WON' && canMakeCustomer && (
                <button type="button" className="text-xs mb-1 underline flex items-center gap-1" style={{ color: 'var(--gold)' }}
                  disabled={convertMutation.isPending} onClick={() => convertMutation.mutate(lead.id)}>
                  <UserCheck className="w-3 h-3" aria-hidden />Make customer
                </button>
              )}
              <MoveTo columns={stageCols} current={lead.stageId} disabled={!canMove || moveMutation.isPending} label={`Stage for ${lead.name}`}
                onMove={to => onMove(lead.id, to, null)} />
            </div>
          )} />
      )}

      {openId && panelLead && board && (
        <LeadPanel lead={panelLead} people={board.people} canEdit={canMove} canMakeCustomer={canMakeCustomer}
          onClose={() => setOpenId(null)} onSaved={() => { refresh(); qc.invalidateQueries({ queryKey: ['lead-card'] }) }}
          converting={convertMutation.isPending} onConvert={() => convertMutation.mutate(panelLead.id)} />
      )}

      {editStages && board && <StageEditor columns={board.columns} onClose={() => setEditStages(false)} onSaved={() => { setEditStages(false); refresh() }} />}

      {lost && board && <LostReason name={lost.name} reasons={board.reasons} onCancel={() => setLost(null)}
        onDone={reason => { moveMutation.mutate({ id: lost.id, to: lost.to, afterId: lost.afterId, lostReason: reason }); setLost(null) }} />}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title={`New ${one}`} subtitle="Add a new prospect to your pipeline">
        <form onSubmit={e => {
          e.preventDefault()
          createMutation.mutate({
            ...form,
            email: form.email || undefined, phone: form.phone || undefined, companyName: form.companyName || undefined,
            notes: form.notes || undefined, nextFollowUp: form.nextFollowUp || undefined,
            estimatedValue: form.estimatedValue ? parseFloat(form.estimatedValue) : undefined,
          })
        }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Contact Name *</label><input className="input h-10" required value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} /></div>
            <div><label className="label">Company Name</label><input className="input h-10" value={form.companyName} onChange={e => setForm(f => ({...f, companyName: e.target.value}))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Email</label><input className="input h-10" type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} /></div>
            <div><label className="label">Phone</label><input className="input h-10" value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Source</label>
              <select className="input h-10" value={form.source} onChange={e => setForm(f => ({...f, source: e.target.value}))}>
                {MANUAL_SOURCES.map(s => <option key={s} value={s}>{sourceLabel(s)}</option>)}
              </select></div>
            <div><label className="label">Est. Value (₹)</label><input className="input h-10" type="number" min="0" step="0.01" value={form.estimatedValue} onChange={e => setForm(f => ({...f, estimatedValue: e.target.value}))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Next follow-up</label><input className="input h-10" type="date" value={form.nextFollowUp} onChange={e => setForm(f => ({...f, nextFollowUp: e.target.value}))} /></div>
            <div><label className="label">Notes</label><input className="input h-10" maxLength={500} value={form.notes} onChange={e => setForm(f => ({...f, notes: e.target.value}))} /></div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="btn-primary">Create Lead</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function Stat({ icon: Icon, tone, label, value, sub }: { icon: any; tone: string; label: string; value: string; sub?: string }) {
  return (
    <div className="card flex items-center gap-4">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--bg-surface)' }}><Icon className="w-5 h-5" style={{ color: tone }} /></div>
      <div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</p><p className="text-2xl font-display">{value}</p>
        {sub && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{sub}</p>}</div>
    </div>
  )
}

/** Why a lead was lost: a common reason, or one typed. */
function LostReason({ name, reasons, onCancel, onDone }: { name: string; reasons: string[]; onCancel: () => void; onDone: (r: string) => void }) {
  const [pick, setPick] = useState('')
  const [other, setOther] = useState('')
  const reason = pick === 'OTHER' ? other.trim() : pick
  return (
    <Modal open onClose={onCancel} title={`Why was ${name} lost?`} subtitle="The reasons that come up most show on the board." size="sm">
      <div className="space-y-2" data-testid="lost-reason">
        {reasons.map(r => (
          <label key={r} className="flex items-center gap-2 text-sm"><input type="radio" name="lost" value={r} checked={pick === r} onChange={() => setPick(r)} />{r}</label>
        ))}
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="lost" value="OTHER" checked={pick === 'OTHER'} onChange={() => setPick('OTHER')} />Something else</label>
        {pick === 'OTHER' && <input className="input h-9" maxLength={200} autoFocus value={other} onChange={e => setOther(e.target.value)} aria-label="The reason" placeholder="Why…" />}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary h-9" onClick={onCancel}>Keep it where it was</button>
          <button type="button" className="btn-primary h-9" data-testid="lost-reason-save" disabled={!reason} onClick={() => onDone(reason)}>Mark lost</button>
        </div>
      </div>
    </Modal>
  )
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || name.slice(0, 2).toUpperCase()
}

/** The board with a card moved: out of its column, into the target one below afterId (or at the top). */
function moveLocally(b: Board, id: string, to: string, afterId: string | null): Board {
  let card: LeadCard | undefined
  const cols: Column[] = b.columns.map(c => {
    const found = c.cards.find(x => x.id === id)
    if (!found) return c
    card = found
    return { ...c, count: c.count - 1, value: Number(c.value) - Number(found.estimatedValue ?? 0), cards: c.cards.filter(x => x.id !== id) }
  })
  if (!card) return b
  return {
    ...b, columns: cols.map(c => {
      if (c.stage.id !== to) return c
      const moved = { ...card!, stageId: to, status: c.stage.kind }
      const i = afterId ? c.cards.findIndex(x => x.id === afterId) + 1 : 0
      const cards = [...c.cards]; cards.splice(i, 0, moved)
      return { ...c, count: c.count + 1, value: Number(c.value) + Number(card!.estimatedValue ?? 0), cards }
    }),
  }
}
