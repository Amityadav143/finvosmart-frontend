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

import axios from 'axios'
import { restoreLegacyRefreshToken, takeLegacyRefreshToken, useAuthStore, type UserInfo } from '@/lib/store/slices/authStore'
import { queryClientRef } from '@/lib/queryClientRef'
import { postSealed } from '@/lib/security/seal'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1'

/**
 * The session of this browser. The refresh token is in an HttpOnly cookie the server sets (scripts can't read it);
 * the access token is in each tab's memory. A tab opened while another tab of this browser is signed in takes the
 * session from that tab (BroadcastChannel) — it opens at once, with nothing asked of the server. Otherwise it renews
 * by asking the server with the cookie — one renewal at a time across all tabs (Web Locks), each refresh token working
 * once — and tells the other tabs the new session, so the browser renews once rather than once a tab. The tabs also
 * tell each other when someone signs in or out, so no tab keeps showing the last person's data.
 *
 * Only the server's own refusal ends a session here (signed out, run out, switched off). A busy or restarting server
 * — "too many requests", a gateway's error page, no answer at all — is asked again, and the session is kept.
 *
 * Handing the access token to another tab gives nothing away: only pages of this site receive the messages, and any
 * script on this site could already get an access token from the server with the cookie. The refresh token itself
 * never leaves its cookie.
 */

/** The header that makes the server answer with the cookie instead of a refresh token in the body. */
export const SESSION_HEADERS = { 'X-Finvo-Session': 'cookie' }

export type Renewal = { ok: true; auth: any } | { ok: false; ended: boolean; reason?: string }

/** How much life a token handed between tabs must have left (a token about to run out is renewed instead). */
const SPARE_MS = 60_000
/** How long a tab waits for the others to hand it the session. */
const ASK_MS = 350
/** The server's own refusal of a renewal is a 400 carrying its reason; anything else is no proper answer. */
const AGAIN_AFTER_MS = [800, 2000]
const ANSWER_WAIT_MS = 15_000

let renewing: Promise<Renewal> | null = null

/** Runs fn while holding the browser-wide renewal lock (every tab of this site shares it); without Web Locks, at once. */
async function oneTabAtATime<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? (navigator as any).locks : undefined
  if (locks?.request) return locks.request('finvo-session-renewal', fn)
  return fn()
}

const fresh = (expiresAt: number | null | undefined) => expiresAt == null || expiresAt - Date.now() > SPARE_MS
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

/** The session this tab holds, as the renewal answer would give it (null without a fresh access token). */
function held(): { user: UserInfo; accessToken: string; expiresAt: number | null } | null {
  const s = useAuthStore.getState()
  if (!s.user || !s.accessToken || !fresh(s.expiresAt)) return null
  return { user: s.user, accessToken: s.accessToken, expiresAt: s.expiresAt }
}

/** This tab's session in the shape of a renewal's answer (what the callers of renewSession read). */
function asAuth(h: { user: UserInfo; accessToken: string }) {
  return { ...h.user, accessToken: h.accessToken, platformAdmin: h.user.consoleSaid ? h.user.platformAdmin : undefined }
}

/**
 * Renews the session: from another tab of this browser when one holds it (and `server` isn't asked for), else with
 * the cookie (or, once, with a refresh token an older version saved in the browser's storage — it moves into the
 * cookie). `stale`: the access token the server just refused; with `reason` EXPIRED (it simply ran out) another
 * tab's newer one will do, for any other reason only the server can say. ended: the server refused (signed out, run
 * out, switched off) — with its reason; not ended: no proper answer (offline, a restart, too busy), so the session is
 * kept and tried again later.
 */
export function renewSession(opts: { stale?: string | null; reason?: string; server?: boolean } = {}): Promise<Renewal> {
  if (renewing) return renewing
  const mayShare = !opts.server && (!opts.stale || opts.reason === 'EXPIRED')
  const usable = (token: string | null | undefined) => !!token && token !== opts.stale
  renewing = (async (): Promise<Renewal> => {
    if (mayShare) {
      const mine = held()
      if (mine && usable(mine.accessToken)) return { ok: true, auth: asAuth(mine) }
      const given = await fromOtherTabs()
      if (given && usable(given.accessToken) && take(given)) return { ok: true, auth: asAuth(given) }
    }
    return oneTabAtATime(async (): Promise<Renewal> => {
      // renewed by another tab while this one waited its turn: that session will do
      if (mayShare) {
        const mine = held()
        if (mine && usable(mine.accessToken)) return { ok: true, auth: asAuth(mine) }
      }
      return fromServer()
    })
  })().finally(() => { renewing = null })
  return renewing
}

/** Renews with the cookie: asked again while the answer is no proper answer, then left for later. */
async function fromServer(): Promise<Renewal> {
  const legacy = takeLegacyRefreshToken()
  for (let attempt = 0; ; attempt++) {
    const r = await askServer(legacy)
    if (r.ok || r.ended) return r
    if (r.reason === 'NO_ANSWER_YET' || attempt >= AGAIN_AFTER_MS.length) {
      if (legacy) restoreLegacyRefreshToken(legacy)      // no answer: the one-time move to the cookie is tried again
      return { ok: false, ended: false }
    }
    await sleep(Math.max(AGAIN_AFTER_MS[attempt], r.retryAfterMs ?? 0))
  }
}

/**
 * One renewal. The request is never cut off by this page: an answer that comes late still lands (the browser keeps
 * its new cookie, and this tab its session) — cutting it off once left the browser with a refresh token the server
 * had already replaced.
 */
async function askServer(legacy: string | null): Promise<Renewal & { retryAfterMs?: number }> {
  const request = postSealed(`${API_URL}/auth/refresh`, legacy ? { refreshToken: legacy } : {},
    { headers: SESSION_HEADERS, withCredentials: true })
  const late = Symbol('late')
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const r: any = await Promise.race([request, new Promise(res => { timer = setTimeout(() => res(late), ANSWER_WAIT_MS) })])
    if (r === late) {
      request.then((res: any) => { const a = res?.data?.data; if (a?.accessToken && !a.passwordChangeRequired) { takeAuth(a); shareSession() } })
        .catch(() => { /* the server refused or never answered: the next renewal finds out */ })
      return { ok: false, ended: false, reason: 'NO_ANSWER_YET' }
    }
    const auth = r.data?.data
    if (!auth?.accessToken) return { ok: false, ended: true }
    // a session that may only choose a new password is not kept (the sign-in page asks for one)
    if (auth.passwordChangeRequired) {
      await endSession()
      return { ok: false, ended: true, reason: 'PASSWORD_CHANGE_REQUIRED' }
    }
    takeAuth(auth)
    shareSession()
    return { ok: true, auth }
  } catch (e: any) {
    return refusalOf(e)
  } finally {
    clearTimeout(timer)
  }
}

/**
 * What a failed renewal means. The server refuses with a 400 and its reason (signed out, run out, a copied token…);
 * renewing is public, so its 401 is an address the server didn't know (changed on the way) — both end the session.
 * Anything else is no proper answer: no connection, a restart (502, 503, 504 from the gateway), "too many requests"
 * (429), a page that isn't the server's — the session is kept.
 */
export function refusalOf(e: any): Renewal & { retryAfterMs?: number } {
  const st = e?.response?.status
  if (!st) return { ok: false, ended: false }
  if (st === 401) return { ok: false, ended: true, reason: 'NOT_AN_API_ADDRESS' }
  const data = e.response.data
  if (st === 400 && data && typeof data === 'object' && data.success === false) {
    return { ok: false, ended: true, reason: typeof data.reason === 'string' ? data.reason : undefined }
  }
  const after = Number(e.response.headers?.['retry-after'])
  return { ok: false, ended: false, retryAfterMs: Number.isFinite(after) && after > 0 ? Math.min(after, 5) * 1000 : undefined }
}

/** Answers that are the same for everyone (Finvosmart's public details): kept when a person's are forgotten. */
const PUBLIC_QUERIES = new Set(['platform-info'])

/** Empties the cache of everything about a person or company (every answer but the public ones, every form sent). */
function forgetCached() {
  const qc = queryClientRef.current
  if (!qc) return
  qc.removeQueries({ predicate: q => !PUBLIC_QUERIES.has(String(q.queryKey[0])) })
  qc.getMutationCache().clear()
}

/**
 * Keeps a new session (signed in, renewed): the profile and the access token. A different person or company than
 * before in this tab means nothing cached may be shown again: the cache is emptied first.
 */
export function takeAuth(auth: any) {
  const before = useAuthStore.getState().user
  if (before && (before.userId !== auth.userId || before.companyId !== auth.companyId)) forgetCached()
  useAuthStore.getState().setAuth(auth)
}

/** Ends the session on the server (and the cookie), leaving this tab's state as it is. */
async function endSession() {
  try {
    const token = useAuthStore.getState().accessToken
    await axios.post(`${API_URL}/auth/logout`, {}, {
      headers: { ...SESSION_HEADERS, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, withCredentials: true, timeout: 10000 })
  } catch { /* offline: the cookie is still removed by the next answer that ends the session */ }
}

/**
 * Signs out: the server ends the session at once (no copy of its tokens works again) and removes the cookie; this
 * tab forgets the person and everything cached; the other tabs are told and go to the sign-in page too.
 */
export async function signOut(): Promise<void> {
  await endSession()
  forgetHere()
  tell({ type: 'signed-out' })
}

/** Forgets the person in this tab: profile, access token and every cached answer about them. */
export function forgetHere() {
  forgetCached()
  useAuthStore.getState().logout()
}

// ── the other tabs ─────────────────────────────────────────────────────────────────────

type Shared = { user: UserInfo; accessToken: string; expiresAt: number | null }
type Message =
  | { type: 'signed-out' }
  | { type: 'signed-in'; userId: string; companyId: string }
  /** a tab without a session asks the others for theirs */
  | { type: 'need-session'; from: string }
  /** a tab's session: the answer to one tab (to), or told to all after a renewal */
  | ({ type: 'session'; to?: string } & Shared)

let channel: BroadcastChannel | null | undefined
function bus(): BroadcastChannel | null {
  if (channel === undefined) channel = typeof window !== 'undefined' && 'BroadcastChannel' in window ? new BroadcastChannel('finvo-session') : null
  return channel
}

function tell(m: Message) {
  try { bus()?.postMessage(m) } catch { /* closed */ }
}

/**
 * Tells the other tabs who just signed in: they reload if they show someone else, and those of the same person take
 * the new session (a sign-in replaces the browser's earlier one on the server).
 */
export function announceSignIn(auth: { userId: string; companyId: string }) {
  tell({ type: 'signed-in', userId: auth.userId, companyId: auth.companyId })
  shareSession()
}

/** Tells the other tabs this tab's session (after a sign-in or a renewal): those of the same person use it too. */
export function shareSession() {
  const h = held()
  if (h) tell({ type: 'session', user: h.user, accessToken: h.accessToken, expiresAt: h.expiresAt })
}

const sharedOk = (m: any): m is Shared =>
  !!m && typeof m.accessToken === 'string' && !!m.accessToken && !!m.user && typeof m.user.userId === 'string'
  && typeof m.user.companyId === 'string' && (m.expiresAt === null || typeof m.expiresAt === 'number') && fresh(m.expiresAt)

/** Takes a session another tab handed over: a different person or company than this tab showed starts clean. */
function take(given: Shared): boolean {
  if (!sharedOk(given)) return false
  const before = useAuthStore.getState().user
  if (before && (before.userId !== given.user.userId || before.companyId !== given.user.companyId)) forgetCached()
  useAuthStore.getState().setShared(given.user, given.accessToken, given.expiresAt)
  return true
}

/**
 * The tabs of this site signed in at the moment, other than this one — each holds a shared Web Lock while it is open
 * (null where the browser has no Web Locks, or can't say).
 */
let present = false
async function otherTabs(): Promise<number | null> {
  const locks = typeof navigator !== 'undefined' ? (navigator as any).locks : undefined
  if (!locks?.query) return null
  try {
    const q = await locks.query()
    const n = (q?.held ?? []).filter((l: any) => l?.name === PRESENT).length
    return Math.max(0, n - (present ? 1 : 0))
  } catch { return null }
}
const PRESENT = 'finvo-tab-signed-in'
function markPresent() {
  if (present) return
  const locks = typeof navigator !== 'undefined' ? (navigator as any).locks : undefined
  if (!locks?.request) return
  present = true
  locks.request(PRESENT, { mode: 'shared' }, () => new Promise<void>(() => { /* held while this tab is open */ })).catch(() => { present = false })
}

/** Asks the other tabs for their session; null when none answers in time. */
function askOtherTabs(ms: number): Promise<Shared | null> {
  const b = bus()
  if (!b) return Promise.resolve(null)
  const from = Math.random().toString(36).slice(2) + Date.now().toString(36)
  return new Promise(resolve => {
    let done = false
    const finish = (v: Shared | null) => {
      if (done) return
      done = true
      clearTimeout(t)
      b.removeEventListener('message', on)
      resolve(v)
    }
    const on = (e: MessageEvent) => {
      const m = e?.data
      if (m?.type === 'session' && m.to === from && sharedOk(m)) finish({ user: m.user, accessToken: m.accessToken, expiresAt: m.expiresAt })
    }
    b.addEventListener('message', on)
    const t = setTimeout(() => finish(null), ms)
    tell({ type: 'need-session', from })
  })
}

/**
 * The question a tab opened signed in asks as soon as it loads (before the page has even drawn): by the time the
 * page needs the session, the answer is usually there.
 */
let early: Promise<Shared | null> | null = null
async function fromOtherTabs(): Promise<Shared | null> {
  const asked = early
  early = null
  const others = await otherTabs()
  if (others === 0) return null
  return asked ?? askOtherTabs(ASK_MS)
}

if (typeof window !== 'undefined') {
  const b = bus()
  // answer the tabs that ask, and use the newer session another tab of the same person renewed
  b?.addEventListener('message', (e: MessageEvent) => {
    const m = e?.data
    if (m?.type === 'need-session' && typeof m.from === 'string') {
      const h = held()
      if (h) tell({ type: 'session', to: m.from, user: h.user, accessToken: h.accessToken, expiresAt: h.expiresAt })
    } else if (m?.type === 'session' && !m.to && sharedOk(m)) {
      const s = useAuthStore.getState()
      const same = s.user && s.user.userId === m.user.userId && s.user.companyId === m.user.companyId
      if (same && s.isAuthenticated && (!s.accessToken || s.expiresAt == null || (m.expiresAt != null && m.expiresAt > s.expiresAt)))
        s.setShared(m.user, m.accessToken, m.expiresAt)
    }
  })
  // a tab holding a session counts as open for the others (they ask it instead of the server)
  if (useAuthStore.getState().accessToken) markPresent()
  useAuthStore.subscribe(st => { if (st.accessToken) markPresent() })
  try {
    const saved = JSON.parse(localStorage.getItem('finvo-auth') || 'null')
    if (b && saved?.state?.isAuthenticated && !useAuthStore.getState().accessToken) early = askOtherTabs(ASK_MS + 250)
  } catch { /* nothing saved, or storage off */ }
}

/**
 * Follows what the other tabs do: someone signed out → this tab forgets them and onSignedOut runs; someone else (or
 * another company) signed in → onOtherPerson runs (the app reloads, so nothing of the last person stays on screen).
 * Without BroadcastChannel, the change of the saved profile tells the same. Returns the unsubscribe.
 */
export function followOtherTabs(onSignedOut: () => void, onOtherPerson: () => void): () => void {
  const mine = () => useAuthStore.getState().user
  const handle = (m: Message) => {
    if (m.type === 'signed-out') {
      if (mine()) { forgetHere(); onSignedOut() }
    } else if (m.type === 'signed-in') {
      const u = mine()
      if (!u || u.userId !== m.userId || u.companyId !== m.companyId) onOtherPerson()
    }
  }
  const b = bus()
  const onMessage = (e: MessageEvent) => { if (e?.data && typeof e.data.type === 'string') handle(e.data as Message) }
  b?.addEventListener('message', onMessage)
  const onStorage = (e: StorageEvent) => {
    if (b || e.key !== 'finvo-auth') return
    try {
      const next = e.newValue ? JSON.parse(e.newValue)?.state : null
      if (!next?.isAuthenticated || !next?.user) handle({ type: 'signed-out' })
      else handle({ type: 'signed-in', userId: next.user.userId, companyId: next.user.companyId })
    } catch { /* not ours */ }
  }
  window.addEventListener('storage', onStorage)
  return () => { b?.removeEventListener('message', onMessage); window.removeEventListener('storage', onStorage) }
}
