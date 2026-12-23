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

import Link from 'next/link'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Database, History, Lock, MessageSquare, PenLine, ShieldCheck, Sparkles } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { askAssistant, useAssistantStatus } from '@/components/assistant/AppAssistant'
import { assistantApi, type AppStatus } from '@/lib/assistant'
import { apiError } from '@/lib/apiError'
import { formatDate } from '@/lib/utils'

/** A switch on this page: what it is, what On and Off mean, and who may change it. */
function Switch({ id, icon: Icon, title, on, text, changed, changedTestid, canSwitch, busy, onChange, label, testid }: {
  id: string; icon: typeof Sparkles; title: string; on: boolean; text: string; changed?: string | null; changedTestid?: string; canSwitch: boolean; busy: boolean
  onChange: (on: boolean) => void; label: string; testid: string
}) {
  return (
    <div className="flex items-start gap-4" id={id}>
      <Icon size={20} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />
      <div className="flex-1 min-w-0">
        <h2 className="section-title">{title}</h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{text}</p>
        {changed && <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }} data-testid={changedTestid}>{changed}</p>}
      </div>
      <label className="flex items-center gap-2 flex-shrink-0 cursor-pointer select-none" title={canSwitch ? undefined : 'A company admin can change this'}>
        <input type="checkbox" role="switch" className="w-5 h-5 accent-amber-500" checked={on} disabled={!canSwitch || busy}
          onChange={e => onChange(e.target.checked)} aria-label={label} data-testid={testid} />
        <span className="text-sm font-semibold">{on ? 'On' : 'Off'}</span>
      </label>
    </div>
  )
}

export default function AssistantSettingsPage() {
  const { data: s, isLoading } = useAssistantStatus()
  const qc = useQueryClient()
  const change = useMutation({
    mutationFn: (on: boolean) => assistantApi.setDataAccess(on),
    onSuccess: (next, on) => {
      qc.setQueryData(['assistant-status'], next)
      toast.success(on ? 'The assistant may now answer from your company’s figures.' : 'The assistant no longer reads your company’s figures.')
    },
    onError: (e: any) => toast.error(apiError(e, 'That could not be changed. Please try again.')),
  })
  const options = useMutation({
    mutationFn: (o: { actions?: boolean; history?: boolean }) => assistantApi.setOptions(o),
    onSuccess: (next: AppStatus, o) => {
      qc.setQueryData(['assistant-status'], next)
      qc.invalidateQueries({ queryKey: ['copilot-conversations'] })
      toast.success(o.actions !== undefined
        ? (o.actions ? 'The assistant may prepare changes for your people to confirm.' : 'The assistant no longer prepares changes.')
        : (o.history ? `Conversations are now kept for ${next.copilot?.historyDays ?? 90} days.` : 'Conversations are no longer kept — those kept were deleted.'))
    },
    onError: (e: any) => toast.error(apiError(e, 'That could not be changed. Please try again.')),
  })
  const c = s?.copilot
  const provider = c?.provider

  return (
    <PermissionGate anyOf={['SETTINGS_VIEW', 'SETTINGS_COMPANY']} showDenied>
      <div className="space-y-6 max-w-3xl" data-testid="assistant-settings">
        <div>
          <h1 className="page-title flex items-center gap-2"><Sparkles size={22} style={{ color: 'var(--gold)' }} aria-hidden />AI assistant</h1>
          <p className="page-subtitle">“Ask Finvosmart” and the <Link href="/assistant" className="asst-link">AI Copilot</Link> answer your team’s questions in the app — how to do things, with links to the pages — and, if you allow it, from your company’s own figures.</p>
        </div>

        {isLoading || !s ? <SkeletonCard /> : !s.available ? (
          <div className="card" data-testid="assistant-unavailable">
            <p className="font-semibold">The assistant isn’t switched on for this server</p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Finvosmart’s administrators switch it on in the platform console. Your choices below are kept and apply once it is on.
            </p>
          </div>
        ) : (
          <div className="card flex flex-wrap items-center gap-3 justify-between">
            <div className="flex items-center gap-3">
              <MessageSquare size={18} style={{ color: 'var(--gold)' }} aria-hidden />
              <p className="text-sm">{s.claude
                ? <><strong>{s.usedToday}</strong> of today’s {s.dailyLimit} questions for the AI model used by your company — Finvosmart’s own answers don’t count, and go on after it.</>
                : <>Answered by Finvosmart’s own server — nothing is sent outside, and there is no daily limit.</>}</p>
            </div>
            <button type="button" className="btn-secondary h-9 px-4" onClick={() => askAssistant('')} data-testid="assistant-try">
              <Sparkles size={14} aria-hidden />Open the assistant
            </button>
          </div>
        )}

        {s && (
          <div className="card space-y-5" data-testid="assistant-data">
            <Switch id="figures" icon={Database} title="Answers from your company’s figures" on={s.dataAccess} canSwitch={s.canSwitch} busy={change.isPending}
              onChange={on => change.mutate(on)} label="Let the assistant answer from your company’s figures" testid="assistant-data-switch"
              text={s.dataAccess
                ? 'On. The assistant can look up, for each person, what their role may see: what customers owe and what is overdue, bills to pay, cash for the next 13 weeks, sales, profit and loss, the month’s GST, stock and what to reorder, attendance and leave, leads and the pipeline, deliveries to come, past purchase prices, projects and their milestones, the next document numbers, and a record by name or number.'
                : 'Off. The assistant explains how to do things and takes people to the right page, but doesn’t read any of your figures.'}
              changed={s.changedAt ? `Last changed${s.changedBy ? ` by ${s.changedBy}` : ''} on ${formatDate(s.changedAt.slice(0, 10), 'd MMM yyyy')}.` : null}
              changedTestid="assistant-changed" />

            {c && (
              <Switch id="changes" icon={PenLine} title="Changes for your people to confirm" on={c.actionsAllowedByCompany} canSwitch={s.canSwitch}
                busy={options.isPending} onChange={on => options.mutate({ actions: on })} label="Let the assistant prepare changes for your people to confirm"
                testid="assistant-actions-switch"
                text={!c.actionsOnServer ? 'Switched off for this Finvosmart server by its administrators.'
                  : c.actionsAllowedByCompany
                    ? `On${s.dataAccess ? '' : ' (from when the assistant may read your figures)'}. Asked to, the AI model prepares a customer, a lead, a supplier, a draft quotation, invoice, proforma or challan, a draft purchase order, a project milestone, the person’s own leave, or payment reminders — and shows exactly what will be saved. Nothing is saved until that person presses Confirm, and only what their role and your plan allow them on the pages. Issuing, approving, paying and deleting stay on the pages.`
                    : 'Off. The assistant only answers; it prepares no change.'} />
            )}

            {c && (
              <Switch id="history" icon={History} title="Keep conversations" on={c.history} canSwitch={s.canSwitch} busy={options.isPending}
                onChange={on => { if (!on && !window.confirm('Stop keeping conversations? Everyone’s kept conversations will be deleted.')) return; options.mutate({ history: on }) }}
                label="Keep your people’s conversations with the assistant for 90 days" testid="assistant-history-switch"
                text={c.history
                  ? `On. Each person’s conversations are kept for ${c.historyDays} days after their last message, so they can come back to them on the Copilot page. Only they see theirs, and they can delete them at any time. Turning this off deletes them all.`
                  : 'Off. Conversations stay only in the browser tab they were had in; Finvosmart keeps none — only how many questions were asked each day.'}
                changed={c.optionsChangedAt ? `Last changed${c.optionsChangedBy ? ` by ${c.optionsChangedBy}` : ''} on ${formatDate(c.optionsChangedAt.slice(0, 10), 'd MMM yyyy')}.` : null}
                changedTestid="assistant-options-changed" />
            )}

            {!s.canSwitch && (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Only someone who manages the company’s settings can change these.</p>
            )}
            <ul className="grid gap-3 sm:grid-cols-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              <li className="flex gap-2"><ShieldCheck size={16} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--ok-text)' }} aria-hidden />
                <span>It sees no more than the person asking: only what their role may open, and only what your plan includes.</span></li>
              <li className="flex gap-2"><Lock size={16} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--ok-text)' }} aria-hidden />
                <span>It never saves a change by itself: a change it prepares is saved once, when the person confirms it, and is logged with who confirmed it.</span></li>
              <li className="flex gap-2"><Sparkles size={16} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />
                <span>Most questions, figures included, are answered by Finvosmart’s own server, and nothing of them leaves Finvosmart.{provider
                  ? ` A question it can’t answer itself goes to the AI model of ${provider}, which Finvosmart uses — with the figures that answer needs.`
                  : ' No AI model is set up on this server, so nothing goes to one.'}</span></li>
              <li className="flex gap-2"><MessageSquare size={16} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />
                <span>A chat reaches our support team only when someone emails it there. <Link href="/privacy#assistant" className="asst-link">How chats are handled</Link></span></li>
            </ul>
          </div>
        )}
      </div>
    </PermissionGate>
  )
}
