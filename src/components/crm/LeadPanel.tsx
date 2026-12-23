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
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ArrowRight, FileText, MessageSquare, Phone, StickyNote, Users, UserCheck, Inbox, Repeat, UserPlus, Flag, PartyPopper } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { RecordTasks } from '@/components/tasks/TaskModal'
import { crmApi } from '@/lib/api/crm'
import { pipelineApi, sourceLabel, type Activity, type LeadCard, type Person } from '@/lib/api/pipeline'
import { apiError } from '@/lib/apiError'
import { formatDate } from '@/lib/utils'
import type { LeadUpdate } from '@/types'

const ACTIVITY: Record<Activity['kind'], { icon: any; color: string; words: (a: Activity) => string }> = {
  CREATED: { icon: UserPlus, color: '#3b82f6', words: a => `Added${a.by ? ` by ${a.by}` : ''}${a.toStage ? ` in ${a.toStage}` : ''}` },
  CAPTURED: { icon: Inbox, color: '#0ea5e9', words: a => a.body ?? `Came in${a.sourceName ? ` through ${a.sourceName}` : ''}` },
  IMPORTED: { icon: Inbox, color: '#64748b', words: a => `Imported${a.by ? ` by ${a.by}` : ''}` },
  STAGE: { icon: ArrowRight, color: '#8b5cf6', words: a => `${a.fromStage ? `${a.fromStage} → ` : ''}${a.toStage ?? ''}${a.by ? ` · ${a.by}` : ''}` },
  NOTE: { icon: StickyNote, color: '#f59e0b', words: a => `Note${a.by ? ` · ${a.by}` : ''}` },
  CALL: { icon: Phone, color: '#14b8a6', words: a => `Call${a.by ? ` · ${a.by}` : ''}` },
  MEETING: { icon: Users, color: '#f97316', words: a => `Meeting${a.by ? ` · ${a.by}` : ''}` },
  MESSAGE: { icon: MessageSquare, color: '#22c55e', words: a => `Message${a.by ? ` · ${a.by}` : ''}` },
  REPEAT: { icon: Repeat, color: '#ec4899', words: a => `Enquired again${a.sourceName ? ` (${a.sourceName})` : ''}` },
  ASSIGNED: { icon: Flag, color: '#64748b', words: a => `${a.body ?? 'Owner changed'}${a.by ? ` · by ${a.by}` : ''}` },
  CONVERTED: { icon: PartyPopper, color: '#16a34a', words: a => `${a.body ?? 'Became a customer'}${a.by ? ` · ${a.by}` : ''}` },
}

/**
 * One lead: its details (editable, including who owns it), its history — how it came in, each stage it moved to, notes,
 * calls, meetings and messages, enquiring again — with a note or call added from here, and its tasks.
 */
export function LeadPanel({ lead, people, canEdit, canMakeCustomer, converting, onConvert, onClose, onSaved, defaultTab = 'details' }: {
  lead: LeadCard; people: Person[]; canEdit: boolean; canMakeCustomer: boolean; converting: boolean
  onConvert: () => void; onClose: () => void; onSaved: () => void; defaultTab?: 'details' | 'history' | 'tasks'
}) {
  const [tab, setTab] = useState(defaultTab)
  const subtitle = [lead.companyName, lead.source && `from ${sourceLabel(lead.source)}`, lead.sourceDetail].filter(Boolean).join(' · ') || 'Lead'
  return (
    <Modal open onClose={onClose} title={lead.name} subtitle={subtitle} size="lg">
      <div className="flex gap-1 mb-4" role="tablist" aria-label="Lead">
        {([['details', 'Details'], ['history', 'History'], ['tasks', `Tasks${lead.openTasks ? ` (${lead.openTasks})` : ''}`]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} data-testid={`lead-tab-${k}`} onClick={() => setTab(k)}
            className={tab === k ? 'btn-primary h-8 px-3 text-xs' : 'btn-secondary h-8 px-3 text-xs'}>{l}</button>
        ))}
      </div>
      {tab === 'details' && <LeadDetails lead={lead} people={people} canEdit={canEdit} canMakeCustomer={canMakeCustomer} converting={converting}
        onConvert={onConvert} onClose={onClose} onSaved={onSaved} />}
      {tab === 'history' && <LeadHistory lead={lead} canEdit={canEdit} />}
      {tab === 'tasks' && <RecordTasks kind="LEAD" id={lead.id} label={lead.name} />}
    </Modal>
  )
}

function LeadDetails({ lead, people, canEdit, canMakeCustomer, converting, onConvert, onClose, onSaved }: {
  lead: LeadCard; people: Person[]; canEdit: boolean; canMakeCustomer: boolean; converting: boolean
  onConvert: () => void; onClose: () => void; onSaved: () => void
}) {
  const [f, setF] = useState({
    name: lead.name ?? '', companyName: lead.companyName ?? '', email: lead.email ?? '', phone: lead.phone ?? '',
    estimatedValue: lead.estimatedValue != null ? String(lead.estimatedValue) : '', nextFollowUp: lead.nextFollowUp ?? '',
    expectedCloseDate: lead.expectedCloseDate ?? '', assignedTo: lead.assignedTo ?? '',
  })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF(p => ({ ...p, [k]: e.target.value }))
  const { data: customer } = useQuery({ queryKey: ['customer', lead.convertedToCustomerId], queryFn: () => crmApi.customers.get(lead.convertedToCustomerId!), enabled: !!lead.convertedToCustomerId })
  const save = useMutation({
    mutationFn: () => {
      const body: LeadUpdate = {
        name: f.name, companyName: f.companyName, email: f.email, phone: f.phone,
        estimatedValue: f.estimatedValue.trim() === '' ? undefined : Number(f.estimatedValue),
        expectedCloseDate: f.expectedCloseDate || undefined,
        ...(f.nextFollowUp ? { nextFollowUp: f.nextFollowUp } : { clearFollowUp: true }),
        ...(f.assignedTo && f.assignedTo !== lead.assignedTo ? { assignedTo: f.assignedTo } : {}),
      }
      return crmApi.leads.update(lead.id, body)
    },
    onSuccess: () => { toast.success('Lead saved'); onSaved() },
    onError: (e: any) => toast.error(apiError(e, "Couldn't save the lead")),
  })
  const problem = !f.name.trim() ? 'Enter the contact’s name.'
    : f.estimatedValue.trim() !== '' && !(Number(f.estimatedValue) >= 0) ? 'The estimated value must be a number, not below zero.' : null
  return (
    <div className="space-y-4">
      {(lead.requirement || lead.city || lead.lostReason) && (
        <div className="rounded-xl p-3 text-sm space-y-1" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
          {lead.requirement && <p><span style={{ color: 'var(--text-muted)' }}>Wants: </span>{lead.requirement}</p>}
          {lead.city && <p><span style={{ color: 'var(--text-muted)' }}>Where: </span>{lead.city}</p>}
          {lead.lostReason && <p data-testid="lead-lost-reason"><span style={{ color: 'var(--text-muted)' }}>Lost because: </span>{lead.lostReason}</p>}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label className="label label-required" htmlFor="lead-name">Contact name</label><input id="lead-name" className="input h-10" value={f.name} maxLength={200} onChange={set('name')} disabled={!canEdit} /></div>
        <div><label className="label" htmlFor="lead-company">Company</label><input id="lead-company" className="input h-10" value={f.companyName} maxLength={200} onChange={set('companyName')} disabled={!canEdit} /></div>
        <div><label className="label" htmlFor="lead-email">Email</label><input id="lead-email" className="input h-10" type="email" value={f.email} maxLength={200} onChange={set('email')} disabled={!canEdit} /></div>
        <div><label className="label" htmlFor="lead-phone">Phone</label><input id="lead-phone" className="input h-10" value={f.phone} maxLength={20} onChange={set('phone')} disabled={!canEdit} /></div>
        <div><label className="label" htmlFor="lead-value">Est. value (₹)</label><input id="lead-value" className="input h-10" type="number" min="0" step="0.01" value={f.estimatedValue} onChange={set('estimatedValue')} disabled={!canEdit} /></div>
        <div><label className="label" htmlFor="lead-owner">Owner</label>
          <select id="lead-owner" className="input h-10" value={f.assignedTo} onChange={set('assignedTo')} disabled={!canEdit}>
            {!f.assignedTo && <option value="">Nobody yet</option>}
            {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></div>
        <div><label className="label" htmlFor="lead-follow">Next follow-up</label><input id="lead-follow" className="input h-10" type="date" value={f.nextFollowUp} onChange={set('nextFollowUp')} disabled={!canEdit} /></div>
        <div><label className="label" htmlFor="lead-close">Expected to close</label><input id="lead-close" className="input h-10" type="date" value={f.expectedCloseDate} onChange={set('expectedCloseDate')} disabled={!canEdit} /></div>
      </div>

      <div className="rounded-xl p-3 space-y-2" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
        {lead.convertedToCustomerId ? (
          <>
            <p className="text-sm flex items-center gap-1.5"><UserCheck className="w-4 h-4" style={{ color: '#16a34a' }} aria-hidden />
              Customer: <Link href={`/crm/customers?open=${lead.convertedToCustomerId}`} className="underline font-semibold">{customer?.name ?? 'open the customer'}</Link></p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/invoicing/new?type=QUOTATION&customer=${lead.convertedToCustomerId}`} className="btn-secondary h-9 text-sm"><FileText className="w-4 h-4" aria-hidden />New quotation</Link>
              <Link href={`/invoicing/new?customer=${lead.convertedToCustomerId}`} className="btn-secondary h-9 text-sm">New invoice</Link>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Ready to quote? Make this lead a customer — quotations and invoices then pick up their details.</p>
            {canMakeCustomer && <button type="button" className="btn-secondary h-9 text-sm" disabled={converting} onClick={onConvert}><UserCheck className="w-4 h-4" aria-hidden />{converting ? 'Adding…' : 'Make customer'}</button>}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
        <p className="text-xs" style={{ color: problem ? '#dc2626' : 'var(--text-muted)' }}>{problem ?? (lead.createdAt ? `Added ${formatDate(lead.createdAt)}` : '')}</p>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary h-10" onClick={onClose}>Close</button>
          {canEdit && <button type="button" className="btn-primary h-10" disabled={!!problem || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save'}</button>}
        </div>
      </div>
    </div>
  )
}

function LeadHistory({ lead, canEdit }: { lead: LeadCard; canEdit: boolean }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['lead-history', lead.id], queryFn: () => pipelineApi.activities(lead.id) })
  const [kind, setKind] = useState('NOTE')
  const [text, setText] = useState('')
  const add = useMutation({
    mutationFn: () => pipelineApi.log(lead.id, kind, text),
    onSuccess: () => { setText(''); toast.success('Added to the history'); qc.invalidateQueries({ queryKey: ['lead-history', lead.id] }); qc.invalidateQueries({ queryKey: ['crm-board'] }) },
    onError: (e: any) => toast.error(apiError(e, "Couldn't add it")),
  })
  return (
    <div className="space-y-4" data-testid="lead-history">
      {canEdit && (
        <form className="space-y-2" onSubmit={e => { e.preventDefault(); if (text.trim()) add.mutate() }}>
          <div className="flex gap-1" role="radiogroup" aria-label="What happened">
            {[['NOTE', 'Note'], ['CALL', 'Call'], ['MEETING', 'Meeting'], ['MESSAGE', 'Message']].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                className={kind === k ? 'btn-primary h-7 px-2.5 text-xs' : 'btn-secondary h-7 px-2.5 text-xs'}>{l}</button>
            ))}
          </div>
          <textarea className="input resize-none" rows={2} maxLength={2000} value={text} onChange={e => setText(e.target.value)} data-testid="lead-history-text"
            placeholder={kind === 'CALL' ? 'What was said on the call…' : kind === 'MEETING' ? 'What came of the meeting…' : kind === 'MESSAGE' ? 'What was sent or received…' : 'A note…'} />
          <div className="flex justify-end"><button type="submit" className="btn-primary h-8 text-xs" data-testid="lead-history-add" disabled={!text.trim() || add.isPending}>
            {add.isPending ? 'Adding…' : 'Add'}</button></div>
        </form>
      )}
      {isLoading ? <div className="skeleton h-24 rounded-xl" /> : (data ?? []).length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nothing recorded yet.</p>
      ) : (
        <ol className="space-y-3" data-testid="lead-history-list">
          {(data ?? []).map(a => {
            const A = ACTIVITY[a.kind] ?? ACTIVITY.NOTE
            const Icon = A.icon
            return (
              <li key={a.id} className="flex gap-3" data-kind={a.kind}>
                <span className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `${A.color}1f` }}>
                  <Icon className="w-3.5 h-3.5" style={{ color: A.color }} aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{A.words(a)}</p>
                  {a.body && !['CAPTURED', 'ASSIGNED', 'CONVERTED'].includes(a.kind) && <p className="text-sm whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>{a.body}</p>}
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
