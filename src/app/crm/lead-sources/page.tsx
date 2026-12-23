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
import { ArrowLeft, Copy, ExternalLink, KeyRound, Plus, Power, RefreshCw, ScrollText, Trash2, Users } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { apiError } from '@/lib/apiError'
import { leadSourcesApi, SOURCE_KINDS, type Capture, type FormSettings, type LeadSource, type SourceInput, type SourceKind, type SourcesPage } from '@/lib/api/leadSources'

const FIELD_LABELS: Record<string, string> = { name: 'Name', phone: 'Phone', email: 'Email', company: 'Company', city: 'City', requirement: 'What they need', message: 'Message' }
const OUTCOME: Record<Capture['outcome'], { label: string; color: string }> = {
  CREATED: { label: 'New lead', color: '#16a34a' }, REPEAT: { label: 'Enquired again', color: '#3b82f6' }, TEST: { label: 'Test', color: '#8b5cf6' },
  REFUSED: { label: 'Not added', color: '#dc2626' }, SPAM: { label: 'Spam', color: '#64748b' }, PENDING: { label: 'Being read', color: '#f59e0b' },
}
const kindLabel = (k: SourceKind) => SOURCE_KINDS.find(x => x.kind === k)?.label ?? k

/**
 * CRM → Lead sources (company admins): where leads come in from by themselves — a website form with its link, QR code
 * and embed code, IndiaMART, JustDial, Google Ads lead forms, Facebook and Instagram lead ads, WhatsApp, forwarded
 * emails, and other tools through the API. Each source says what it needs, who its leads go to and where they land,
 * and shows what came in.
 */
export default function LeadSourcesPage() {
  return (
    <PermissionGate anyOf={['CRM_ADMIN']} showDenied>
      <Sources />
    </PermissionGate>
  )
}

function Sources() {
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['lead-sources'], queryFn: leadSourcesApi.page })
  const [adding, setAdding] = useState<SourceKind | null>(null)
  const [shownKey, setShownKey] = useState<Record<string, string>>({})
  const [rotation, setRotation] = useState(false)
  const refresh = () => qc.invalidateQueries({ queryKey: ['lead-sources'] })
  const connect = useMutation({
    mutationFn: leadSourcesApi.facebookUrl,
    onSuccess: url => { window.location.href = url },
    onError: (e: any) => toast.error(apiError(e, "Couldn't start connecting Facebook")),
  })
  return (
    <div className="space-y-5" data-testid="lead-sources-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/crm/leads" className="text-sm flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3.5 h-3.5" aria-hidden />Leads</Link>
          <h1 className="page-title">Lead sources</h1>
          <p className="text-sm mt-0.5 max-w-2xl" style={{ color: 'var(--text-muted)' }}>
            Enquiries from these come into your pipeline by themselves. Someone who enquires again while their lead is open is added to that lead, not made twice.</p>
        </div>
        {data && <button type="button" className="btn-secondary h-9 text-sm" data-testid="rotation-open" onClick={() => setRotation(true)}>
          <Users className="w-4 h-4" aria-hidden />Share new leads in turn{data.rotation.length ? ` (${data.rotation.length})` : ''}</button>}
      </div>

      {isError && <div className="card flex items-center justify-between" role="alert"><p className="text-sm">Couldn&apos;t load the sources.</p>
        <button className="btn-secondary h-8" onClick={() => refetch()}>Try again</button></div>}
      {isLoading && <div className="skeleton h-40 rounded-2xl" />}

      {data && (
        <>
          <section aria-label="Add a source" className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3" data-testid="source-kinds">
            {SOURCE_KINDS.map(k => {
              const avail = data.kinds.find(x => x.kind === k.kind)
              return (
                <div key={k.kind} className="card flex flex-col gap-2" data-kind={k.kind}>
                  <p className="font-semibold text-sm">{k.label}</p>
                  <p className="text-xs flex-1" style={{ color: 'var(--text-muted)' }}>{k.blurb}</p>
                  {avail?.available === false ? <p className="text-xs" style={{ color: '#b45309' }} data-testid="kind-unavailable">{avail.why}</p>
                    : k.kind === 'META' ? <button type="button" className="btn-secondary h-8 text-xs" data-testid="connect-facebook" disabled={connect.isPending}
                        onClick={() => connect.mutate()}>{connect.isPending ? 'Opening Facebook…' : 'Connect Facebook pages'}</button>
                    : <button type="button" className="btn-secondary h-8 text-xs" data-testid={`add-${k.kind}`} onClick={() => setAdding(k.kind)}>
                        <Plus className="w-3.5 h-3.5" aria-hidden />Add</button>}
                </div>
              )
            })}
          </section>

          <section aria-label="Your sources" className="space-y-3">
            <h2 className="font-display text-lg">Your sources ({data.sources.length} of {data.max})</h2>
            {data.sources.length === 0 && <p className="text-sm" style={{ color: 'var(--text-muted)' }} data-testid="sources-empty">
              None yet — add one above. A website form takes a minute.</p>}
            {data.sources.map(s => <SourceCard key={s.id} s={s} page={data} shownKey={shownKey[s.id] ?? (s.kind === 'GOOGLE' ? s.key ?? undefined : undefined)}
              onKey={k => setShownKey(m => ({ ...m, [s.id]: k }))} onChanged={refresh} />)}
          </section>
        </>
      )}

      {adding && data && <AddSource kind={adding} page={data} onClose={() => setAdding(null)}
        onAdded={s => { setAdding(null); if (s.key) setShownKey(m => ({ ...m, [s.id]: s.key! })); refresh(); toast.success(`${kindLabel(s.kind)} added`) }} />}
      {rotation && data && <Rotation page={data} onClose={() => setRotation(false)} onSaved={() => { setRotation(false); refresh() }} />}
    </div>
  )
}

/** Who a source's new leads go to, and where they land: shared by new sources and existing ones. */
function Routing({ page, v, set, id }: { page: SourcesPage; v: { ownerId: string; rotate: boolean; stageId: string }; set: (p: Partial<{ ownerId: string; rotate: boolean; stageId: string }>) => void
  /** The fields' ids: each source's set-up and the add dialog can be open at once. */
  id: string }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <div><label className="label" htmlFor={`${id}-owner`}>New leads go to</label>
        <select id={`${id}-owner`} className="input h-9" value={v.rotate ? 'ROTATE' : v.ownerId}
          onChange={e => e.target.value === 'ROTATE' ? set({ rotate: true, ownerId: '' }) : set({ rotate: false, ownerId: e.target.value })}>
          <option value="">Nobody yet (CRM admins are told)</option>
          <option value="ROTATE">Shared in turn{page.rotation.length ? ` (${page.rotation.length} people)` : ' (choose the people first)'}</option>
          {page.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></div>
      <div><label className="label" htmlFor={`${id}-stage`}>They land in</label>
        <select id={`${id}-stage`} className="input h-9" value={v.stageId} onChange={e => set({ stageId: e.target.value })}>
          <option value="">The first stage</option>
          {page.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select></div>
    </div>
  )
}

function AddSource({ kind, page, onClose, onAdded }: { kind: SourceKind; page: SourcesPage; onClose: () => void; onAdded: (s: LeadSource) => void }) {
  const [f, setF] = useState({ name: '', key: '', phoneNumberId: '', appSecret: '', ownerId: '', rotate: false, stageId: '' })
  const add = useMutation({
    mutationFn: () => {
      const b: SourceInput = { kind, name: f.name || undefined, ownerId: f.ownerId || undefined, rotate: f.rotate, stageId: f.stageId || undefined }
      if (kind === 'INDIAMART') b.key = f.key
      if (kind === 'WHATSAPP') { b.phoneNumberId = f.phoneNumberId; b.appSecret = f.appSecret }
      return leadSourcesApi.create(b)
    },
    onSuccess: onAdded,
    onError: (e: any) => toast.error(apiError(e, "Couldn't add the source")),
  })
  const missing = kind === 'INDIAMART' && !f.key.trim() ? 'Paste your IndiaMART CRM key.'
    : kind === 'WHATSAPP' && (!f.phoneNumberId.trim() || !f.appSecret.trim()) ? 'Enter the phone number ID and the app secret.' : null
  return (
    <Modal open onClose={onClose} title={`Add ${kindLabel(kind)}`} subtitle={SOURCE_KINDS.find(k => k.kind === kind)?.blurb}>
      <form className="space-y-3" data-testid="add-source" onSubmit={e => { e.preventDefault(); if (!missing) add.mutate() }}>
        <div><label className="label" htmlFor="src-name">Name (for you)</label>
          <input id="src-name" className="input h-9" maxLength={80} value={f.name} onChange={e => setF(p => ({ ...p, name: e.target.value }))}
            placeholder={kind === 'FORM' ? 'e.g. Website contact form' : kindLabel(kind)} /></div>
        {kind === 'INDIAMART' && <div><label className="label label-required" htmlFor="src-key">IndiaMART CRM key</label>
          <input id="src-key" className="input h-9 font-mono" value={f.key} onChange={e => setF(p => ({ ...p, key: e.target.value }))} autoComplete="off" />
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>In IndiaMART: Lead Manager → ⋮ → Import/Export Leads → Pull API → Generate Key. A key unused for 7 days expires; this server uses it every ten minutes.</p></div>}
        {kind === 'WHATSAPP' && <>
          <div><label className="label label-required" htmlFor="src-pnid">Phone number ID</label>
            <input id="src-pnid" className="input h-9 font-mono" value={f.phoneNumberId} onChange={e => setF(p => ({ ...p, phoneNumberId: e.target.value }))} />
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Your Meta app → WhatsApp → API Setup (a number, not the phone number itself).</p></div>
          <div><label className="label label-required" htmlFor="src-secret">App secret</label>
            <input id="src-secret" className="input h-9 font-mono" value={f.appSecret} onChange={e => setF(p => ({ ...p, appSecret: e.target.value }))} autoComplete="off" />
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Your Meta app → App settings → Basic → App secret. It proves each message really comes from WhatsApp.</p></div>
        </>}
        <Routing page={page} v={f} set={p => setF(x => ({ ...x, ...p }))} id="src" />
        <div className="flex justify-end gap-2 pt-2">
          {missing && <span className="text-xs self-center" style={{ color: 'var(--text-muted)' }}>{missing}</span>}
          <button type="button" className="btn-secondary h-9" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary h-9" data-testid="add-source-save" disabled={!!missing || add.isPending}>{add.isPending ? 'Adding…' : 'Add'}</button>
        </div>
      </form>
    </Modal>
  )
}

function Copyable({ label, value, testId, mono = true }: { label: string; value: string; testId?: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <div className="flex gap-2">
        <input readOnly className={`input h-9 flex-1 text-xs ${mono ? 'font-mono' : ''}`} value={value} data-testid={testId} onFocus={e => e.currentTarget.select()} aria-label={label} />
        <button type="button" className="btn-secondary h-9 px-3" aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => { navigator.clipboard?.writeText(value).then(() => toast.success('Copied'), () => toast.error('Copy it by hand')) }}>
          <Copy className="w-4 h-4" aria-hidden /></button>
      </div>
    </div>
  )
}

function SourceCard({ s, page, shownKey, onKey, onChanged }: { s: LeadSource; page: SourcesPage; shownKey?: string; onKey: (k: string) => void; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const [log, setLog] = useState(false)
  const [route, setRoute] = useState({ ownerId: s.ownerId ?? '', rotate: s.rotate, stageId: s.stageId ?? '' })
  const [form, setForm] = useState<FormSettings | null>(s.kind === 'FORM' ? (s.settings as FormSettings) : null)
  const [newKey, setNewKey] = useState('')
  const save = useMutation({
    mutationFn: (b: SourceInput) => leadSourcesApi.update(s.id, b),
    onSuccess: () => { toast.success('Saved'); setNewKey(''); onChanged() },
    onError: (e: any) => toast.error(apiError(e, "Couldn't save")),
  })
  const rekey = useMutation({
    mutationFn: () => leadSourcesApi.newKey(s.id),
    onSuccess: r => { if (r.key) onKey(r.key); toast.success('New key made — the old one no longer works'); onChanged() },
    onError: (e: any) => toast.error(apiError(e, "Couldn't make a new key")),
  })
  const remove = useMutation({
    mutationFn: () => leadSourcesApi.remove(s.id),
    onSuccess: () => { toast.success('Source removed'); onChanged() },
    onError: (e: any) => toast.error(apiError(e, "Couldn't remove it")),
  })
  const { data: captures } = useQuery({ queryKey: ['lead-source-log', s.id], queryFn: () => leadSourcesApi.log(s.id), enabled: log })
  const a = s.addresses
  const origin = page.site
  const embed = a.embed ? `<iframe id="finvosmart-form-${s.token}" src="${a.embed}" title="${(form?.title ?? 'Enquiry form').replace(/"/g, '&quot;')}" width="100%" height="560" loading="lazy" style="border:0;max-width:640px"></iframe>
<script>(function(){var f=document.getElementById('finvosmart-form-${s.token}');if(!f)return;var q=location.search.slice(1);f.src+=(f.src.indexOf('?')<0?'?':'&')+(q?q+'&':'')+'page='+encodeURIComponent(location.origin+location.pathname);window.addEventListener('message',function(e){if(e.origin!=='${origin}'||!e.data||e.data.type!=='finvosmart:height'||e.data.id!=='lead-form-${s.token}')return;f.style.height=e.data.height+'px'})})()</script>` : ''
  return (
    <div className="card space-y-3" data-testid="source-card" data-kind={s.kind} data-active={String(s.active)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{s.name} <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>· {kindLabel(s.kind)}</span></p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }} data-testid="source-summary">
            {s.active ? 'On' : 'Switched off'} · {s.leadsCount} lead{s.leadsCount === 1 ? '' : 's'}{s.lastLeadAt ? ` · last ${new Date(s.lastLeadAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}
            {' · '}{s.rotate ? 'shared in turn' : s.ownerName ? `to ${s.ownerName}` : 'to nobody yet'}{s.stageName ? ` · into ${s.stageName}` : ''}</p>
          {s.lastError && <p className="text-xs mt-1" style={{ color: '#dc2626' }} data-testid="source-error">{s.lastError}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary h-8 text-xs" onClick={() => setOpen(o => !o)} data-testid="source-open">{open ? 'Close' : 'Set up'}</button>
          <button type="button" className="btn-secondary h-8 text-xs" onClick={() => setLog(l => !l)} data-testid="source-log-toggle"><ScrollText className="w-3.5 h-3.5" aria-hidden />What came in</button>
          <button type="button" className="btn-secondary h-8 text-xs" data-testid="source-toggle" disabled={save.isPending}
            onClick={() => save.mutate({ active: !s.active })}><Power className="w-3.5 h-3.5" aria-hidden />{s.active ? 'Switch off' : 'Switch on'}</button>
          <button type="button" className="btn-secondary h-8 text-xs" aria-label={`Remove ${s.name}`} data-testid="source-delete" disabled={remove.isPending}
            onClick={() => { if (window.confirm(`Remove "${s.name}"? Leads it brought stay; what it logged goes.`)) remove.mutate() }}><Trash2 className="w-3.5 h-3.5" aria-hidden /></button>
        </div>
      </div>

      {shownKey && (s.kind === 'API' || s.kind === 'GOOGLE') && (
        <div className="rounded-xl p-3 space-y-2" style={{ background: 'rgba(200,162,74,0.08)', border: '1px solid rgba(200,162,74,0.35)' }} data-testid="source-key">
          <Copyable label={s.kind === 'API' ? 'API key — shown this once; keep it somewhere safe' : 'Key for Google Ads'} value={shownKey} />
        </div>
      )}

      {open && (
        <div className="space-y-4 pt-3" style={{ borderTop: '1px solid var(--border)' }} data-testid="source-setup">
          {s.kind === 'FORM' && form && <>
            <div className="grid md:grid-cols-[1fr_auto] gap-4 items-start">
              <div className="space-y-3">
                <Copyable label="Link to share (WhatsApp, Instagram bio, email signature)" value={a.link} testId="form-link" />
                <a href={a.link} target="_blank" rel="noopener" className="text-xs underline flex items-center gap-1"><ExternalLink className="w-3 h-3" aria-hidden />Open the form</a>
                <div><p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Code for your website (paste where the form should show)</p>
                  <textarea readOnly className="input text-xs font-mono" rows={4} value={embed} data-testid="form-embed" onFocus={e => e.currentTarget.select()} aria-label="Embed code" /></div>
              </div>
              <figure className="text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.qr} alt={`QR code for ${s.name}`} width={140} height={140} className="rounded-lg bg-white p-1" data-testid="form-qr" />
                <figcaption className="text-xs mt-1"><a href={a.qr} download={`${s.name}-qr.svg`} className="underline">Download to print</a></figcaption>
              </figure>
            </div>
            <FormEditor value={form} onChange={setForm} id={`fe-${s.id}`} />
          </>}
          {s.kind === 'INDIAMART' && <>
            <p className="text-sm">This server asks IndiaMART for new enquiries every ten minutes with your key{s.keyHint ? ` (${s.keyHint})` : ''}{s.pulledTo ? `; it has everything up to ${new Date(s.pulledTo).toLocaleString('en-IN')}` : ''}. For leads the moment they come, also set up IndiaMART&apos;s push:</p>
            <Copyable label="Push API address (Lead Manager → Import/Export Leads → Push API → Other)" value={a.push} testId="indiamart-push" />
            <div><label className="label" htmlFor={`k-${s.id}`}>A new key (when IndiaMART gave you another)</label>
              <div className="flex gap-2"><input id={`k-${s.id}`} className="input h-9 font-mono flex-1" value={newKey} onChange={e => setNewKey(e.target.value)} autoComplete="off" />
                <button type="button" className="btn-secondary h-9 text-xs" disabled={!newKey.trim() || save.isPending} onClick={() => save.mutate({ key: newKey })}>Save key</button></div></div>
          </>}
          {s.kind === 'JUSTDIAL' && <>
            <p className="text-sm">JustDial sends leads to an address you give your JustDial account manager. Send them this address and ask for &ldquo;real-time lead push&rdquo; for your listing:</p>
            <Copyable label="Address for JustDial" value={a.push} testId="justdial-push" />
          </>}
          {s.kind === 'GOOGLE' && <>
            <p className="text-sm">In Google Ads, open your lead form → Lead delivery → Webhook integration, paste the address and the key, and press &ldquo;Send test data&rdquo; — the test shows under &ldquo;What came in&rdquo;.</p>
            <Copyable label="Webhook URL" value={a.webhook} testId="google-webhook" />
            {!shownKey && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>The key shows here.</p>}
            <button type="button" className="btn-secondary h-8 text-xs" disabled={rekey.isPending} onClick={() => { if (window.confirm('Make a new key? Leads sent with the old one will be refused.')) rekey.mutate() }}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden />New key</button>
          </>}
          {s.kind === 'META' && <p className="text-sm">Page <strong>{s.settings.pageName ?? s.name}</strong> is connected: leads from its Facebook and Instagram lead ads come in by themselves.
            If they stop, connect the page again from &ldquo;Connect Facebook pages&rdquo; above.</p>}
          {s.kind === 'WHATSAPP' && <>
            <p className="text-sm">In your Meta app → WhatsApp → Configuration → Webhook, paste the callback URL and the verify token, then subscribe to <code>messages</code>.</p>
            <Copyable label="Callback URL" value={a.webhook} testId="whatsapp-webhook" />
            <Copyable label="Verify token" value={String(s.settings.verifyToken ?? '')} />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Phone number ID {s.settings.phoneNumberId ?? '—'} · app secret {s.keyHint ?? 'not saved'}</p>
          </>}
          {s.kind === 'EMAIL' && <>
            <p className="text-sm">Forward enquiry emails to this address — or, in Gmail, add it under Settings → Forwarding and filter your enquiries to it. Gmail&apos;s confirmation code shows under &ldquo;What came in&rdquo;.</p>
            {a.email ? <Copyable label="Your forwarding address" value={a.email} testId="email-address" /> : <p className="text-sm" style={{ color: '#b45309' }}>Incoming email isn&apos;t set up on this site yet.</p>}
          </>}
          {s.kind === 'API' && <>
            <p className="text-sm">POST a lead as JSON (or a form) with the key in an <code>X-Api-Key</code> header. Fields: name, phone, email, company, city, requirement, message, source, campaign, external_id.</p>
            <Copyable label="Address" value={a.api} testId="api-address" />
            <textarea readOnly className="input text-xs font-mono" rows={3} aria-label="Example"
              value={`curl -X POST '${a.api}' -H 'X-Api-Key: YOUR_KEY' -H 'Content-Type: application/json' -d '{"name":"Asha Rao","phone":"9876543210","requirement":"Rooftop solar","source":"Facebook","campaign":"Diwali"}'`} />
            <button type="button" className="btn-secondary h-8 text-xs" disabled={rekey.isPending} data-testid="api-new-key"
              onClick={() => { if (window.confirm('Make a new key? The old one stops working at once.')) rekey.mutate() }}><KeyRound className="w-3.5 h-3.5" aria-hidden />New key</button>
          </>}
          <Routing page={page} v={route} set={p => setRoute(r => ({ ...r, ...p }))} id={`src-${s.id}`} />
          <div className="flex justify-end">
            <button type="button" className="btn-primary h-9" data-testid="source-save" disabled={save.isPending}
              onClick={() => save.mutate({ ownerId: route.rotate ? '' : route.ownerId, rotate: route.rotate, stageId: route.stageId, ...(form ? { form } : {}) })}>
              {save.isPending ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      )}

      {log && (
        <div className="pt-3 space-y-1" style={{ borderTop: '1px solid var(--border)' }} data-testid="source-log">
          {!captures ? <div className="skeleton h-12 rounded-xl" /> : captures.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nothing yet in the last 90 days.</p>
            : captures.map(c => (
              <div key={c.id} className="flex flex-wrap items-center gap-2 text-sm" data-testid="capture-row" data-outcome={c.outcome}>
                <span className="text-[11px] px-1.5 py-0.5 rounded" style={{ background: `${OUTCOME[c.outcome].color}1a`, color: OUTCOME[c.outcome].color }}>{OUTCOME[c.outcome].label}</span>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{new Date(c.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
                {c.leadId ? <Link href={`/crm/leads?open=${c.leadId}`} className="underline">{c.leadName ?? c.who}</Link> : c.who && <span>{c.who}</span>}
                {c.detail && <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>— {c.detail}</span>}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

/** A form's words and fields. */
function FormEditor({ value: f, onChange, id }: { value: FormSettings; onChange: (f: FormSettings) => void; id: string }) {
  const set = (p: Partial<FormSettings>) => onChange({ ...f, ...p })
  const toggle = (k: string) => {
    if (k === 'name') return
    const on = f.fields.includes(k)
    const fields = on ? f.fields.filter(x => x !== k) : Object.keys(FIELD_LABELS).filter(x => x === k || f.fields.includes(x))
    set({ fields, required: f.required.filter(r => fields.includes(r)) })
  }
  return (
    <div className="space-y-3" data-testid="form-editor">
      <div className="grid sm:grid-cols-2 gap-3">
        <div><label className="label" htmlFor={`${id}-title`}>Title</label><input id={`${id}-title`} className="input h-9" maxLength={80} value={f.title} onChange={e => set({ title: e.target.value })} /></div>
        <div><label className="label" htmlFor={`${id}-button`}>Button</label><input id={`${id}-button`} className="input h-9" maxLength={30} value={f.button} onChange={e => set({ button: e.target.value })} /></div>
      </div>
      <div><label className="label" htmlFor={`${id}-intro`}>Line under the title</label><input id={`${id}-intro`} className="input h-9" maxLength={300} value={f.intro ?? ''} onChange={e => set({ intro: e.target.value })} /></div>
      <div>
        <p className="label">Fields (tick to ask; star to require)</p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(FIELD_LABELS).map(([k, l]) => (
            <span key={k} className="flex items-center gap-1 text-sm rounded-lg px-2 py-1" style={{ border: '1px solid var(--border)' }}>
              <input type="checkbox" checked={f.fields.includes(k)} disabled={k === 'name'} onChange={() => toggle(k)} aria-label={`Ask for ${l}`} />{l}
              {f.fields.includes(k) && <button type="button" aria-pressed={f.required.includes(k)} aria-label={`${l} required`} title="Required"
                onClick={() => set({ required: f.required.includes(k) ? f.required.filter(r => r !== k) : [...f.required, k] })}
                style={{ color: f.required.includes(k) ? '#dc2626' : 'var(--text-muted)' }}>*</button>}
            </span>
          ))}
        </div>
      </div>
      {f.fields.includes('requirement') && <div><label className="label" htmlFor={`${id}-interests`}>Choices for &ldquo;What do you need?&rdquo; (one per line; none: they type it)</label>
        <textarea id={`${id}-interests`} className="input text-sm" rows={3} value={f.interests.join('\n')}
          onChange={e => set({ interests: e.target.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 12) })} /></div>}
      <div className="grid sm:grid-cols-[1fr_auto] gap-3">
        <div><label className="label" htmlFor={`${id}-thanks`}>What they see after sending</label><input id={`${id}-thanks`} className="input h-9" maxLength={300} value={f.thanks} onChange={e => set({ thanks: e.target.value })} /></div>
        <div><label className="label" htmlFor={`${id}-accent`}>Colour</label><input id={`${id}-accent`} type="color" className="h-9 w-16 rounded" value={f.accent} onChange={e => set({ accent: e.target.value })} /></div>
      </div>
      <div><label className="label" htmlFor={`${id}-consent`}>Consent line under the button</label><input id={`${id}-consent`} className="input h-9" maxLength={300} value={f.consent ?? ''} onChange={e => set({ consent: e.target.value })} /></div>
    </div>
  )
}

function Rotation({ page, onClose, onSaved }: { page: SourcesPage; onClose: () => void; onSaved: () => void }) {
  const [ids, setIds] = useState<string[]>(page.rotation.map(r => r.userId))
  const save = useMutation({
    mutationFn: () => leadSourcesApi.rotation(ids),
    onSuccess: () => { toast.success('Saved'); onSaved() },
    onError: (e: any) => toast.error(apiError(e, "Couldn't save")),
  })
  return (
    <Modal open onClose={onClose} title="Share new leads in turn" subtitle="Sources set to “shared in turn” give each new lead to the next of these people — whoever was given one longest ago.">
      <div className="space-y-2" data-testid="rotation">
        {page.people.map(p => (
          <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ids.includes(p.id)}
            onChange={() => setIds(x => x.includes(p.id) ? x.filter(i => i !== p.id) : [...x, p.id])} />{p.name}</label>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary h-9" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary h-9" data-testid="rotation-save" disabled={save.isPending} onClick={() => save.mutate()}>Save</button>
        </div>
      </div>
    </Modal>
  )
}
