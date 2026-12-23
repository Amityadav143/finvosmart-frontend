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
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Building2, CalendarClock, CheckCircle2, FileUp, Mail, Phone, RotateCcw } from 'lucide-react'
import { platformApi, moment, PLAN_NAMES, type EnquiryBoard, type EnquiryCard, type LeadFilter, type LeadKind, type LeadRow } from '@/lib/api/platform'
import { Pagination } from '@/components/ui/Pagination'
import { SearchInput } from '@/components/ui/SearchInput'
import { Badge } from '@/components/ui/Badge'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ConsoleHeading, FilterChips, NoteDialog, useConsoleList } from '@/components/platform/ConsoleKit'
import { KanbanBoard, MoveTo } from '@/components/kanban/KanbanBoard'
import { Modal } from '@/components/ui/Modal'
import { apiError } from '@/lib/apiError'

const FILTERS: LeadFilter[] = ['NEW', 'HANDLED']
const KINDS: { value: '' | LeadKind; label: string }[] = [
  { value: '', label: 'Everything' }, { value: 'DEMO', label: 'Demo requests' }, { value: 'CALLBACK', label: 'Call-backs' },
  { value: 'CALL', label: 'Setup calls' }, { value: 'IMPORT', label: 'Data imports' },
]
const KIND_BADGE: Record<LeadKind, string> = { DEMO: 'Demo request', CALL: 'Setup call', IMPORT: 'Data import', CALLBACK: 'Call-back' }
const STAGE_COLORS: Record<string, string> = { NEW: '#3b82f6', CONTACTED: '#8b5cf6', DEMO: '#f59e0b', TRIAL: '#14b8a6', WON: '#22c55e', LOST: '#ef4444' }

/**
 * What people sent through the website's contact and demo form — and the free setup calls and data imports companies
 * asked for in the app — newest first: who, from which company, what they asked, when to call — and whether someone
 * followed up (who, when, a note), kept in the platform company's audit log.
 */
export default function PlatformLeadsPage() {
  const [view, setView] = useState<'list' | 'board'>('list')
  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="group" aria-label="View" data-testid="leads-view">
        {(['list', 'board'] as const).map(v => <button key={v} type="button" aria-pressed={view === v} data-view={v}
          className={view === v ? 'btn-primary h-8 px-3 text-xs' : 'btn-secondary h-8 px-3 text-xs'} onClick={() => setView(v)}>{v === 'list' ? 'List' : 'Board'}</button>)}
      </div>
      {view === 'list' ? <LeadList /> : <EnquiryBoardView />}
    </div>
  )
}

/**
 * The website's demo and call-back requests as a board — new, contacted, demo given, on trial, won, lost — each with
 * the campaign or channel the visitor came from. Moving one out of New marks it followed up; moving one to Lost asks why.
 */
function EnquiryBoardView() {
  const qc = useQueryClient()
  const { data, isLoading, isError, error } = useQuery({ queryKey: ['platform', 'lead-board'], queryFn: platformApi.leadBoard })
  const [lost, setLost] = useState<{ id: string; afterId: string | null; name: string } | null>(null)
  const [open, setOpen] = useState<EnquiryCard | null>(null)
  const move = useMutation({
    mutationFn: (m: { id: string; stage: string; afterId: string | null; lostReason?: string }) => platformApi.leadMove(m.id, m.stage, m.afterId, m.lostReason),
    onMutate: async m => {
      await qc.cancelQueries({ queryKey: ['platform', 'lead-board'] })
      const before = qc.getQueryData<EnquiryBoard>(['platform', 'lead-board'])
      if (before) {
        const card = before.cards.find(c => c.id === m.id)
        if (card) {
          const rest = before.cards.filter(c => c.id !== m.id)
          const col = rest.filter(c => c.stage === m.stage)
          const at = m.afterId ? rest.indexOf(col.find(c => c.id === m.afterId)!) + 1 : (col.length ? rest.indexOf(col[0]) : rest.length)
          const next = [...rest]; next.splice(Math.max(0, at), 0, { ...card, stage: m.stage, lostReason: m.lostReason ?? null })
          qc.setQueryData<EnquiryBoard>(['platform', 'lead-board'], { ...before, cards: next })
        }
      }
      return { before }
    },
    onError: (e: unknown, _m, ctx) => { if (ctx?.before) qc.setQueryData(['platform', 'lead-board'], ctx.before); toast.error(apiError(e, 'That could not be moved.')) },
    onSettled: () => { qc.invalidateQueries({ queryKey: ['platform', 'lead-board'] }); qc.invalidateQueries({ queryKey: ['platform', 'leads'] }) },
  })
  if (isError) return <div className="card text-sm" role="alert" style={{ color: '#dc2626' }}>{apiError(error, 'The board could not be loaded.')}</div>
  if (isLoading || !data) return <SkeletonCard lines={4} />
  const columns = data.stages.map(st => ({ key: st, title: data.labels[st] ?? st, color: STAGE_COLORS[st] ?? '#64748b', cards: data.cards.filter(c => c.stage === st) }))
  const onMove = (id: string, to: string, afterId: string | null) => {
    if (to === 'LOST') { setLost({ id, afterId, name: data.cards.find(c => c.id === id)?.name ?? 'this enquiry' }); return }
    move.mutate({ id, stage: to, afterId })
  }
  return (
    <div className="space-y-3" data-testid="enquiry-board-page">
      <ConsoleHeading title="Website enquiries" line="Demos and call-backs from the website — drag one along as it goes. Won and lost ones stay 90 days." />
      <KanbanBoard<EnquiryCard> columns={columns} canMove testId="enquiry-board" emptyText="None"
        onMove={onMove}
        renderCard={c => (
          <div className="rounded-xl p-3 space-y-1" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }} data-testid="enquiry-card" data-enquiry={c.name}>
            <button type="button" className="text-sm font-semibold text-left hover:underline" onClick={() => setOpen(c)}>{c.name}</button>
            {c.company && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{c.company}</p>}
            <div className="flex flex-wrap gap-1">
              <Badge variant={c.kind === 'CALLBACK' ? 'warning' : 'info'}>{KIND_BADGE[c.kind]}</Badge>
              {(c.campaign || c.channel) && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                data-testid="enquiry-campaign">{c.campaign ? `${c.source ?? ''}${c.medium ? ` / ${c.medium}` : ''} · ${c.campaign}` : c.channel?.toLowerCase()}</span>}
            </div>
            {c.callAt && <p className="text-xs flex items-center gap-1" style={{ color: 'var(--text-primary)' }}><CalendarClock size={12} aria-hidden />Call {c.callAt}</p>}
            {c.phone && <a className="text-xs text-link flex items-center gap-1" href={`tel:${c.phone}`}><Phone size={11} aria-hidden />{c.phone}</a>}
            {c.lostReason && <p className="text-xs" style={{ color: '#dc2626' }}>Lost: {c.lostReason}</p>}
            <MoveTo columns={columns.map(x => ({ key: x.key, title: x.title }))} current={c.stage} label={`Column for ${c.name}`} disabled={move.isPending}
              onMove={to => onMove(c.id, to, null)} />
          </div>
        )} />
      {lost && <NoteDialog title={`Why was ${lost.name} lost?`} testId="enquiry-lost" action="Mark lost" label="The reason (kept with the enquiry)"
        placeholder="e.g. Chose to stay on Excel for now" text="It moves to Lost. You can move it back any time."
        run={note => platformApi.leadMove(lost.id, 'LOST', lost.afterId, note)}
        onClose={() => setLost(null)} onDone={() => { setLost(null); qc.invalidateQueries({ queryKey: ['platform', 'lead-board'] }); toast.success('Moved to Lost') }} />}
      {open && <Modal open onClose={() => setOpen(null)} title={open.name} subtitle={[open.company, KIND_BADGE[open.kind]].filter(Boolean).join(' · ')}>
        <div className="space-y-2 text-sm">
          {open.email && <p><a className="text-link" href={`mailto:${open.email}`}>{open.email}</a></p>}
          {open.phone && <p><a className="text-link" href={`tel:${open.phone}`}>{open.phone}</a></p>}
          {open.callAt && <p>Call {open.callAt}</p>}
          {open.companySize && <p>{open.companySize} people</p>}
          {open.plan && <p>Interested in {PLAN_NAMES[open.plan.toUpperCase()] ?? open.plan}</p>}
          {(open.campaign || open.channel) && <p>Came from {[open.source, open.medium, open.campaign].filter(Boolean).join(' / ') || open.channel}</p>}
          {open.message && <p className="whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>{open.message}</p>}
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Received {moment(open.receivedAt ?? undefined)}</p>
        </div>
      </Modal>}
    </div>
  )
}

function LeadList() {
  const qc = useQueryClient()
  const list = useConsoleList(FILTERS)
  const [handling, setHandling] = useState<LeadRow | null>(null)
  const [kind, setKind] = useState<'' | LeadKind>('')
  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ['platform', 'leads', list.q, list.filter, list.page, kind],
    queryFn: () => platformApi.leads(list.q, list.filter, list.page, kind),
    placeholderData: keepPreviousData,
  })
  const changed = (message: string) => {
    qc.invalidateQueries({ queryKey: ['platform', 'leads'] })
    qc.invalidateQueries({ queryKey: ['platform', 'overview'] })
    setHandling(null)
    toast.success(message)
  }
  const reopen = useMutation({
    mutationFn: (l: LeadRow) => platformApi.leadReopen(l.id),
    onSuccess: () => changed('Back to waiting'),
    onError: (e: unknown) => toast.error(apiError(e, 'That could not be done.')),
  })

  const c = data?.counts
  return (
    <div className="space-y-4" data-testid="platform-leads">
      <ConsoleHeading title="Website enquiries"
        line={<>{c ? `${c.waiting.toLocaleString('en-IN')} waiting for a reply${c.callsWaiting || c.importsWaiting ? ` (${c.callsWaiting ?? 0} setup call${c.callsWaiting === 1 ? '' : 's'}, ${c.importsWaiting ?? 0} data import${c.importsWaiting === 1 ? '' : 's'})` : ''} · ${c.last7Days.toLocaleString('en-IN')} in the last 7 days` : 'What people sent through the website’s contact form, and what companies asked for in the app'}
          {isFetching && data ? ' · updating…' : ''}</>}>
        <SearchInput value={list.typed} onChange={list.setTyped} placeholder="Name, email, phone or company" className="w-full sm:w-80" />
      </ConsoleHeading>

      <FilterChips value={list.filter} onChange={list.setFilter} options={[
        { value: '', label: 'All', count: c?.all }, { value: 'NEW', label: 'Waiting', count: c?.waiting }, { value: 'HANDLED', label: 'Followed up' },
      ]} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="What was asked for" data-testid="lead-kinds">
        {KINDS.map(k => (
          <button key={k.value} type="button" aria-pressed={kind === k.value} data-kind={k.value || 'ALL'}
            className={kind === k.value ? 'btn-primary h-8 px-3 text-xs' : 'btn-secondary h-8 px-3 text-xs'}
            onClick={() => { setKind(k.value); list.setPage(0) }}>{k.label}</button>
        ))}
      </div>

      {isError ? (
        <div className="card text-sm" role="alert" style={{ color: '#dc2626' }}>{apiError(error, 'The enquiries could not be loaded.')}</div>
      ) : isLoading ? <SkeletonCard lines={4} /> : (
        <>
          {(data?.items.length ?? 0) === 0 ? (
            <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>
              {list.q || list.filter ? 'No enquiry matches — try another search or filter.' : 'No enquiries yet: they arrive here from the website’s contact form.'}
            </div>
          ) : (
            <ul className="space-y-3" data-testid="lead-list">
              {data!.items.map(l => (
                <li key={l.id} className="card space-y-2" data-lead={l.email} data-handled={String(!!l.handledAt)} data-kind={l.kind ?? 'DEMO'}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>{l.name} <span className="font-normal" style={{ color: 'var(--text-secondary)' }}>· {l.company}</span>
                        {l.kind && l.kind !== 'DEMO' && <span className="ml-2 align-middle"><Badge variant="info">{KIND_BADGE[l.kind]}</Badge></span>}</p>
                      {l.callAt && <p className="text-sm flex items-center gap-1.5 mt-1" style={{ color: 'var(--text-primary)' }} data-testid="lead-call-at">
                        <CalendarClock size={14} aria-hidden style={{ color: 'var(--gold)' }} />Call {l.callAt}</p>}
                      {l.kind === 'IMPORT' && l.language && <p className="text-xs flex items-center gap-1.5 mt-1" style={{ color: 'var(--text-secondary)' }}>
                        <FileUp size={13} aria-hidden />Write to them by the next working day{l.language === 'HI' ? ', in Hindi' : ''}.</p>}
                      <p className="text-xs flex flex-wrap gap-x-3 gap-y-1 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        <a className="inline-flex items-center gap-1 text-link" href={`mailto:${l.email}`}><Mail size={12} aria-hidden />{l.email}</a>
                        {l.phone && <a className="inline-flex items-center gap-1 text-link" href={`tel:${l.phone}`}><Phone size={12} aria-hidden />{l.phone}</a>}
                        <span>received {moment(l.receivedAt)}</span>
                        {l.companySize && <span>{l.companySize} people</span>}
                        {l.plan && <span>interested in {PLAN_NAMES[l.plan.toUpperCase()] ?? l.plan}</span>}
                        {l.sourcePage && <span>from {l.sourcePage}</span>}
                        {l.companyId && <Link className="inline-flex items-center gap-1 text-link" href={`/platform/companies/${l.companyId}`}><Building2 size={12} aria-hidden />open the company</Link>}
                      </p>
                    </div>
                    {l.handledAt
                      ? <Badge variant="success">Followed up</Badge>
                      : <Badge variant="warning">Waiting</Badge>}
                  </div>
                  {l.message && <p className="text-sm whitespace-pre-line break-words" style={{ color: 'var(--text-secondary)' }}>{l.message}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1" style={{ borderTop: '1px solid var(--border)' }}>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {l.handledAt ? <>Followed up {moment(l.handledAt)}{l.handledBy ? ` by ${l.handledBy}` : ''}{l.handledNote ? ` — ${l.handledNote}` : ''}</> : 'Nobody has followed up yet.'}
                    </p>
                    {l.handledAt
                      ? <button type="button" className="btn-ghost h-8 px-2 text-xs" disabled={reopen.isPending} onClick={() => reopen.mutate(l)} data-action="reopen">
                          <RotateCcw size={13} /> Back to waiting</button>
                      : <button type="button" className="btn-secondary h-8 px-3 text-xs" onClick={() => setHandling(l)} data-action="handled">
                          <CheckCircle2 size={13} /> Mark followed up</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data && data.total > data.size && <Pagination currentPage={data.page} totalPages={Math.ceil(data.total / data.size)} onPageChange={list.setPage}
            totalElements={data.total} pageSize={data.size} />}
        </>
      )}

      {handling && <NoteDialog title={`Followed up: ${handling.name}`} testId="lead-dialog" action="Mark followed up"
        label="What was done (kept with the enquiry)" placeholder="e.g. Called on 9 Nov, demo booked for Thursday"
        text={`${handling.name} of ${handling.company} (${handling.email}) moves out of the waiting list. You can put it back any time.`}
        run={note => platformApi.leadHandled(handling.id, note)} onClose={() => setHandling(null)} onDone={() => changed('Marked as followed up')} />}
    </div>
  )
}
