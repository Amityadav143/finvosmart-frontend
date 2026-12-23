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

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Briefcase, CalendarCheck, FolderKanban, History, IndianRupee, Landmark, Lock, MessageSquare, RefreshCw, ShoppingCart, Sparkles, Trash2, Users } from 'lucide-react'
import { ChatPanel } from '@/components/assistant/ChatPanel'
import { EmailSupport, useAssistantStatus } from '@/components/assistant/AppAssistant'
import { assistantApi, fromKept, type ChatMessage, type CopilotAgent } from '@/lib/assistant'
import { agentBlocked, agentPrompts } from '@/lib/copilotPrompts'
import { useAuthStore } from '@/lib/store/slices/authStore'
import { apiError } from '@/lib/apiError'
import { useUrlParams } from '@/lib/hooks/useUrlParams'

const AGENT_ICON: Record<string, typeof Sparkles> = {
  FINANCE: Landmark, GST: IndianRupee, HR: Users, SALES: Briefcase, PROCUREMENT: ShoppingCart, PROJECTS: FolderKanban, GENERAL: Sparkles,
}

/**
 * The AI Copilot: the whole screen for asking — the conversation (with figures shown on cards and changes to confirm),
 * the morning briefing worked out from the company's records, what each agent can do for this person (only what their
 * role and plan allow), the changes they prepared, and — when the company keeps them — their past conversations.
 * Voice: questions spoken in English or Hindi, answers read aloud, where the browser can.
 */
export default function CopilotPage() {
  const { data: s, isLoading } = useAssistantStatus()
  const qc = useQueryClient()
  const userId = useAuthStore(st => st.user?.userId ?? st.user?.email ?? '')
  const [ask, setAsk] = useState<{ text: string; at: number } | null>(null)
  const [load, setLoad] = useState<{ messages: ChatMessage[]; conversationId: string | null; at: number } | null>(null)
  const [current, setCurrent] = useState<string | null>(null)
  const copilot = s?.copilot
  const data = !!s?.dataAccess

  const briefing = useQuery({ queryKey: ['copilot-briefing'], queryFn: assistantApi.briefing, enabled: !!s?.available, staleTime: 5 * 60_000, retry: false })
  const changes = useQuery({ queryKey: ['copilot-actions'], queryFn: assistantApi.actions, enabled: !!s?.available, staleTime: 30_000, retry: false })
  const kept = useQuery({ queryKey: ['copilot-conversations'], queryFn: assistantApi.conversations, enabled: !!copilot?.history, staleTime: 30_000, retry: false })

  // a question in the address (?ask=…, the Automations page's examples): asked once the page opens — a change it
  // prepares is still only a card to confirm
  useUrlParams(p => {
    const q = (p.get('ask') ?? '').trim().slice(0, 500)
    if (q) setAsk({ text: q, at: Date.now() })
  })

  // a question from the search ("Ask the assistant") while this page is open: asked here
  useEffect(() => {
    const on = (e: Event) => {
      const q = String((e as CustomEvent).detail?.question ?? '').trim()
      if (q) setAsk({ text: q, at: Date.now() })
    }
    window.addEventListener('finvo:ask', on)
    return () => window.removeEventListener('finvo:ask', on)
  }, [])

  const open = async (id: string) => {
    try {
      const c = await assistantApi.conversation(id)
      setLoad({ messages: fromKept(c.messages), conversationId: c.id, at: Date.now() })
    } catch (e) { toast.error(apiError(e, 'That conversation couldn’t be opened.')) }
  }
  const remove = async (id: string) => {
    try {
      await assistantApi.deleteConversation(id)
      if (id === current) setLoad({ messages: [], conversationId: null, at: Date.now() })
      qc.invalidateQueries({ queryKey: ['copilot-conversations'] })
      toast.success('Conversation deleted.')
    } catch (e) { toast.error(apiError(e, 'It couldn’t be deleted.')) }
  }
  const removeAll = async () => {
    if (!window.confirm('Delete all your kept conversations? This can’t be undone.')) return
    try {
      const n = await assistantApi.deleteConversations()
      setLoad({ messages: [], conversationId: null, at: Date.now() })
      qc.invalidateQueries({ queryKey: ['copilot-conversations'] })
      toast.success(n === 1 ? '1 conversation deleted.' : `${n} conversations deleted.`)
    } catch (e) { toast.error(apiError(e, 'They couldn’t be deleted.')) }
  }

  if (isLoading) return <div className="card" role="status">Opening the Copilot…</div>
  if (!s?.available) {
    return (
      <div className="card max-w-2xl" data-testid="copilot-unavailable">
        <h1 className="page-title flex items-center gap-2"><Sparkles size={22} style={{ color: 'var(--gold)' }} aria-hidden />AI Copilot</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>The assistant isn’t switched on for this Finvosmart server. Its administrators switch it on in the platform console.</p>
      </div>
    )
  }

  const agents: CopilotAgent[] = (copilot?.agents ?? []).filter(a => a.agent !== 'GENERAL')
  const starters = [...new Set(agents.flatMap(a => agentPrompts(a, 1)))].slice(0, 6)
  const near = !!s.claude && s.dailyLimit > 0 && s.usedToday >= s.dailyLimit * 0.8

  return (
    <div className="copilot" data-testid="copilot-page">
      <div className="copilot-head">
        <div>
          <h1 className="page-title flex items-center gap-2"><Sparkles size={22} style={{ color: 'var(--gold)' }} aria-hidden />AI Copilot</h1>
          <p className="page-subtitle">
            Ask about your business in plain words — in English, Hindi or Hinglish. {data
              ? copilot?.actions ? 'It looks up your figures and prepares changes for you to confirm, within your role.' : 'It looks up your figures, within your role.'
              : 'It guides you through Finvosmart; your figures are read once your admin allows it.'}
          </p>
        </div>
      </div>

      <div className="copilot-grid">
        <div className="copilot-chat">
          <ChatPanel
            audience="app"
            variant="page"
            voice
            attach={!!copilot?.files}
            title="AI Copilot"
            storageKey={`finvo-assistant:app:${userId}`}
            subtitle={copilot?.provider ? `Finvosmart’s own answers, and ${copilot.provider} for the rest` : 'Answered by Finvosmart’s own server'}
            intro={<p>Hi! I can look up figures for each part of your business — finance, GST, HR, sales and CRM, purchases and stock, projects —{' '}
              {copilot?.actions ? 'and prepare customers, leads, quotation and invoice drafts, purchase orders, milestones, leave, payment reminders, changes to existing documents and automations for you to confirm. ' : ''}
              {copilot?.files ? 'Attach a supplier’s bill (📎) and I’ll read it into a draft bill. ' : ''}
              Ask a question, or pick one below.</p>}
            starters={starters.length ? starters : s.starters}
            banner={!data ? (
              <p data-testid="asst-data-off">I don’t read your company’s figures yet.{' '}
                {s.canSwitch ? <Link href="/settings/assistant" className="asst-link">Let me answer from them</Link> : 'A company admin can let me answer from them.'}</p>
            ) : near ? <p>{s.usedToday} of today’s {s.dailyLimit} questions for the AI model are used by your company — Finvosmart’s own answers don’t count.</p> : undefined}
            where={() => ({ page: '/assistant', pageTitle: 'AI Copilot' })}
            maxLength={2000}
            onClose={() => { window.history.length > 1 ? window.history.back() : (window.location.href = '/dashboard') }}
            ask={ask}
            load={load}
            onConversation={id => { setCurrent(id); qc.invalidateQueries({ queryKey: ['copilot-conversations'] }) }}
            onAnswered={() => {
              qc.invalidateQueries({ queryKey: ['assistant-status'] })
              qc.invalidateQueries({ queryKey: ['copilot-actions'] })
              if (copilot?.history) qc.invalidateQueries({ queryKey: ['copilot-conversations'] })
            }}
            handoff={(c, busy) => <EmailSupport conversation={c} busy={busy} />}
            handoffHint="“Email this chat to support” below gets you a person."
          />
        </div>

        <aside className="copilot-side" aria-label="Your briefing and agents">
          <section className="card copilot-briefing" data-testid="copilot-briefing" aria-labelledby="cb-title">
            <div className="flex items-center justify-between gap-2">
              <h2 id="cb-title" className="section-title flex items-center gap-2"><CalendarCheck size={16} aria-hidden />Today’s briefing</h2>
              <button type="button" className="btn-icon" onClick={() => briefing.refetch()} aria-label="Work it out again" title="Work it out again"
                disabled={briefing.isFetching}><RefreshCw size={14} className={briefing.isFetching ? 'animate-spin' : ''} /></button>
            </div>
            {briefing.isLoading ? <p className="text-sm" role="status" style={{ color: 'var(--text-muted)' }}>Working it out…</p>
              : briefing.error ? <p className="asst-error" role="alert">{apiError(briefing.error, 'The briefing couldn’t be worked out.')}</p>
              : briefing.data && (<>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{briefing.data.dateText} · as of {briefing.data.asOf.slice(11, 16)}</p>
                {briefing.data.sections.length === 0 && <p className="text-sm">Nothing to show for your role yet.</p>}
                {briefing.data.sections.map((sec, i) => (
                  <div key={i} className="copilot-bsec">
                    <h3>{sec.title}</h3>
                    <ul>{sec.lines.map((l, j) => (
                      <li key={j} data-tone={l.tone ?? undefined}>{l.href ? <Link href={l.href} className="copilot-bline">{l.text}</Link> : l.text}</li>
                    ))}</ul>
                  </div>
                ))}
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{briefing.data.source}
                  {briefing.data.leavesOut.length > 0 && <> Not included: {briefing.data.leavesOut.join('; ')}.</>}</p>
                <button type="button" className="btn-secondary h-8 px-3 text-xs" onClick={() => setAsk({ text: 'What needs my attention today?', at: Date.now() })}>
                  <MessageSquare size={13} aria-hidden />Ask about today
                </button>
              </>)}
          </section>

          <section className="card" aria-labelledby="ca-title" data-testid="copilot-agents">
            <h2 id="ca-title" className="section-title">Agents</h2>
            <div className="copilot-agents">
              {agents.map(a => {
                const Icon = AGENT_ICON[a.agent] ?? Sparkles
                const prompts = agentPrompts(a, 3)
                const blocked = agentBlocked(a)
                return (
                  <div key={a.agent} className="copilot-agent" data-agent={a.agent} data-blocked={blocked ?? undefined}>
                    <p className="copilot-agent-name"><Icon size={14} aria-hidden />{a.label}</p>
                    {blocked ? (
                      <p className="text-xs flex items-start gap-1" style={{ color: 'var(--text-muted)' }}><Lock size={12} className="mt-0.5 flex-shrink-0" aria-hidden />
                        {blocked === 'data' ? 'Needs your company’s figures (Settings → AI assistant).'
                          : blocked === 'plan' ? 'Not in your company’s plan (Settings → Subscription).' : 'Not part of your role.'}</p>
                    ) : (
                      <div className="copilot-prompts">{prompts.map(q => (
                        <button key={q} type="button" className="asst-starter" onClick={() => setAsk({ text: q, at: Date.now() })} data-testid="copilot-prompt">{q}</button>
                      ))}</div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          <section className="card" aria-labelledby="cc-title" data-testid="copilot-changes">
            <h2 id="cc-title" className="section-title">Your changes</h2>
            {!copilot?.actions && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{!data ? 'Changes are prepared once your company lets the assistant read its figures.'
              : !copilot?.actionsAllowedByCompany ? 'Your company has switched off changes from the assistant.' : 'Changes from the assistant are switched off on this server.'}</p>}
            {(changes.data ?? []).length === 0 ? (copilot?.actions && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>None yet. Ask, for example: “Create a new lead for ABC Industries”.</p>) : (
              <ul className="copilot-list">
                {(changes.data ?? []).slice(0, 8).map(c => (
                  <li key={c.id} data-status={c.status}>
                    <span className="copilot-chip" data-status={c.status}>{c.statusText}</span>
                    {c.link && c.status === 'DONE' ? <Link href={c.link} className="asst-link">{c.title}</Link> : <span>{c.title}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {copilot?.history && (
            <section className="card" aria-labelledby="ch-title" data-testid="copilot-history">
              <div className="flex items-center justify-between gap-2">
                <h2 id="ch-title" className="section-title flex items-center gap-2"><History size={16} aria-hidden />Your conversations</h2>
                {(kept.data ?? []).length > 0 && <button type="button" className="btn-ghost h-8 px-2 text-xs" onClick={removeAll} data-testid="copilot-delete-all">Delete all</button>}
              </div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Your company keeps them for {copilot.historyDays} days. Only you see yours.</p>
              {(kept.data ?? []).length === 0 ? <p className="text-xs mt-2">None yet.</p> : (
                <ul className="copilot-list">
                  {(kept.data ?? []).slice(0, 15).map(c => (
                    <li key={c.id} data-current={c.id === current || undefined}>
                      <button type="button" className="copilot-conv" onClick={() => open(c.id)} title={`${c.messages} messages`}>{c.title}</button>
                      <button type="button" className="btn-icon" onClick={() => remove(c.id)} aria-label={`Delete “${c.title}”`}><Trash2 size={13} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
