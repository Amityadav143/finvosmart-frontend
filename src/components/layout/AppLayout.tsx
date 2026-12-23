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

import { useState, useEffect, useRef, useCallback, createContext, useContext } from 'react'
import { AppAssistant, useAssistantStatus } from '@/components/assistant/AppAssistant'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/lib/store/slices/authStore'
import { followOtherTabs, forgetHere, renewSession } from '@/lib/auth/session'
import { Sidebar } from './Sidebar'
import { MobileTabs } from './MobileTabs'
import { Topbar } from './Topbar'
import { TrialBanner } from '../billing/TrialBanner'
import { DocumentsDialog, DocumentsGate } from '../billing/DocumentsDialog'
import { PlatformNotice } from './PlatformNotice'
import { CommandPalette } from '../ui/CommandPalette'
import { ShortcutsHelp } from './ShortcutsHelp'
import { useCreateAllowed } from './QuickCreate'
import { useIndustry } from '@/lib/hooks/useIndustry'
import { CREATE_ACTIONS, GO_TO } from '@/lib/quickCreate'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { goTo } from '@/lib/hooks/useUrlParams'
import PlanGate from '@/components/ui/PlanGate'
import { featureForRoute } from '@/lib/billing/routeFeatures'

/** Typing in a box (or a menu) must never trigger a shortcut. */
function typing(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (!t) return false
  const tag = t.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable
}

/** Set inside the app shell, so a second AppLayout further down renders only its page. */
const InShell = createContext(false)

/**
 * The signed-in app: sidebar, top bar, search and shortcuts around the page. A layout lower in
 * the tree that wraps it again gets the page alone — two shells meant two menus on screen and
 * every shortcut handled twice.
 */
export function AppLayout({ children }: { children: React.ReactNode }) {
  if (useContext(InShell)) return <>{children}</>
  return <InShell.Provider value={true}><Shell>{children}</Shell></InShell.Provider>
}

function Shell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  const router = useRouter()
  // a page of a module the plan leaves out (Essentials: payroll and HR, projects, the online store, warranty claims)
  const pathname = usePathname()
  const needs = featureForRoute(pathname)
  // the AI Copilot's own page is the assistant: no panel beside it
  const onCopilot = pathname === '/assistant' || !!pathname?.startsWith('/assistant/')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  // the menu folded to a rail of icons on a wide screen — remembered in this browser
  const [rail, setRail] = useState(false)
  useEffect(() => { try { setRail(localStorage.getItem('finvo-menu-rail') === '1') } catch { /* not remembered */ } }, [])
  const toggleRail = () => setRail(r => { try { localStorage.setItem('finvo-menu-rail', r ? '0' : '1') } catch { /* not remembered */ } return !r })
  const [cmdOpen, setCmdOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  // the assistant: open or not (kept while the person moves between pages), and a question asked from the search
  const [asstOpen, setAsstOpen] = useState(false)
  const [ask, setAsk] = useState<{ text: string; at: number } | null>(null)
  const { data: assistant } = useAssistantStatus()
  useEffect(() => { try { setAsstOpen(sessionStorage.getItem('finvo-assistant-open:app') === '1') } catch { /* storage blocked */ } }, [])
  useEffect(() => { try { sessionStorage.setItem('finvo-assistant-open:app', asstOpen ? '1' : '0') } catch { /* storage blocked */ } }, [asstOpen])
  const copilotOpen = useRef(onCopilot)
  copilotOpen.current = onCopilot
  useEffect(() => {
    const on = (e: Event) => {
      if (copilotOpen.current) return                       // the Copilot page asks it itself
      const q = String((e as CustomEvent).detail?.question ?? '').trim()
      setAsstOpen(true)
      if (q) setAsk({ text: q, at: Date.now() })
    }
    window.addEventListener('finvo:ask', on)
    return () => window.removeEventListener('finvo:ask', on)
  }, [])
  const closeAssistant = useCallback(() => setAsstOpen(false), [])
  const createAllowed = useCreateAllowed()
  const { canAny, isSuperAdmin } = usePermissions()
  const { visible } = useIndustry()
  // the latest permission checks, read by the one keyboard listener below
  const perms = useRef({ createAllowed, canAny, isSuperAdmin, visible })
  perms.current = { createAllowed, canAny, isSuperAdmin, visible }
  // The saved session is read from the browser after the first render. Deciding before that
  // sent signed-in people to the login page on every refresh or opened link.
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true))
    setHydrated(useAuthStore.persist.hasHydrated())
    return unsub
  }, [])

  // Not signed in as far as this browser's saved profile knows — but the session may still be open (signed in from
  // another tab, or the saved profile was lost): the session is asked for once (another tab, else the cookie) before
  // the sign-in page is shown. It used to go straight there, and a page opened in a new tab asked to sign in again.
  // Only a tab that opened that way asks: one whose person just signed out (or whose session the server ended) goes
  // straight to the sign-in page — asking then could pick up the session another tab hasn't yet heard was ended.
  const [unsure, setUnsure] = useState<'idle' | 'asking' | 'offline' | 'no'>('idle')
  const openedSignedIn = useRef<boolean | null>(null)
  const askOnce = useCallback(() => {
    setUnsure('asking')
    renewSession().then(r => {
      if (r.ok) { openedSignedIn.current = true; setUnsure('idle'); return }
      if (!r.ended) { setUnsure('offline'); return }
      setUnsure('no')
    })
  }, [])
  useEffect(() => {
    if (!hydrated) return
    if (openedSignedIn.current === null) openedSignedIn.current = useAuthStore.getState().isAuthenticated
    if (isAuthenticated) return
    if (!openedSignedIn.current && unsure === 'idle') { askOnce(); return }
    if (openedSignedIn.current || unsure === 'no') {
      const here = window.location.pathname + window.location.search
      router.replace(here && here !== '/' ? `/login?next=${encodeURIComponent(here)}` : '/login')
    }
  }, [hydrated, isAuthenticated, unsure, askOnce, router])

  // After a reload the access token (kept in memory only) is gone: the session is taken from another tab, or renewed
  // with its cookie, before the app shows anything. Refused: the session is over (the sign-in page says why). No
  // proper answer (offline, a restart, too busy): say so and offer to try again — the person stays signed in.
  const accessToken = useAuthStore(s => s.accessToken)
  const [renewal, setRenewal] = useState<'idle' | 'renewing' | 'offline'>('idle')
  const renew = useCallback(() => {
    setRenewal('renewing')
    renewSession().then(r => {
      if (r.ok) { setRenewal('idle'); return }
      if (!r.ended) { setRenewal('offline'); return }
      forgetHere()
      const here = window.location.pathname + window.location.search
      window.location.href = `/login?expired=1${r.reason && /^[A-Z_]{1,40}$/.test(r.reason) ? `&reason=${r.reason}` : ''}&next=${encodeURIComponent(here)}`
    })
  }, [])
  useEffect(() => {
    if (hydrated && isAuthenticated && !accessToken && renewal === 'idle') renew()
  }, [hydrated, isAuthenticated, accessToken, renewal, renew])
  const signInInstead = () => {
    forgetHere()
    const here = window.location.pathname + window.location.search
    window.location.href = `/login?next=${encodeURIComponent(here)}`
  }
  // Other tabs: signed out there → signed out here; someone else signed in → reload, so nothing of this person stays
  useEffect(() => followOtherTabs(
    () => { window.location.href = '/login?signedout=1' },
    () => { window.location.reload() },
  ), [])

  // Ctrl/⌘ K or "/" search · "?" shortcuts · "g" then a letter goes to a list · "n" then a letter creates
  useEffect(() => {
    let lead: 'g' | 'n' | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmdOpen(v => !v); return }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e) || document.querySelector('[role="dialog"], .cmd-overlay')) return
      const k = e.key.toLowerCase()
      if (lead) {
        const was = lead; lead = null; clearTimeout(timer)
        const p = perms.current
        if (was === 'g') {
          const to = GO_TO.find(g => g.key === k && (!g.module || p.visible(g.module)) && (!g.perms || p.isSuperAdmin || p.canAny(...g.perms)))
          if (to) { e.preventDefault(); router.push(to.href) }
        } else {
          const make = CREATE_ACTIONS.find(a => a.key === k && p.createAllowed(a))
          if (make) { e.preventDefault(); goTo(router, make.href) }
        }
        return
      }
      if (e.key === '?') { e.preventDefault(); setHelpOpen(true); return }
      if (e.key === '/') { e.preventDefault(); setCmdOpen(true); return }
      if (k === 'g' || k === 'n') { lead = k; clearTimeout(timer); timer = setTimeout(() => { lead = null }, 1500) }
    }
    window.addEventListener('keydown', handler)
    return () => { window.removeEventListener('keydown', handler); clearTimeout(timer) }
  }, [router])

  if (!hydrated) return null
  if (!isAuthenticated || !accessToken) {
    const offline = isAuthenticated ? renewal === 'offline' : unsure === 'offline'
    return (
      <div className="flex h-screen items-center justify-center p-6" style={{ background: 'var(--bg-base)' }} data-testid="session-renewing">
        {offline ? (
          <div className="card max-w-sm text-center space-y-3" data-testid="session-offline">
            <p className="font-semibold">Can’t reach the server</p>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {isAuthenticated ? 'You are still signed in. ' : ''}The server didn’t answer, or is busy for a moment. Check your connection — the app opens as soon as the server answers.
            </p>
            <div className="flex justify-center gap-2">
              <button className="btn-primary h-9 px-4" onClick={isAuthenticated ? renew : askOnce}>Try again</button>
              <button className="btn-secondary h-9 px-4" onClick={signInInstead} data-testid="session-sign-in">Sign in</button>
            </div>
          </div>
        ) : (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }} role="status">Opening Finvosmart…</p>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col flex-shrink-0" style={{ width: rail ? '68px' : '252px', transition: 'width .2s' }} data-menu={rail ? 'rail' : 'open'}>
        <Sidebar rail={rail} onToggleRail={toggleRail} onHelp={() => setHelpOpen(true)} />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }} />
          <div className="absolute left-0 top-0 bottom-0" style={{ width: '268px', zIndex: 50 }}
            onClick={(e: any) => e.stopPropagation()}>
            <Sidebar onClose={() => setSidebarOpen(false)} onHelp={() => { setSidebarOpen(false); setHelpOpen(true) }} />
          </div>
        </div>
      )}

      {/* Main content (on a wide screen it makes room for the assistant beside it, rather than going under it) */}
      <div className={`flex-1 flex flex-col min-w-0 overflow-hidden${asstOpen && assistant?.available && !onCopilot ? ' asst-push' : ''}`}>
        <Topbar onSearchOpen={() => setCmdOpen(true)} onShortcuts={() => setHelpOpen(true)}
          assistant={assistant?.available && !onCopilot ? { open: asstOpen, toggle: () => setAsstOpen(v => !v) } : undefined} />
        <TrialBanner />
        <DocumentsGate />
        <DocumentsDialog />
        <PlatformNotice />
        <main className="app-main flex-1 overflow-y-auto p-5 md:p-6 pb-24 lg:pb-6 page-enter" style={{ background: 'var(--bg-base)' }}>
          <div className="max-w-screen-2xl mx-auto">{needs ? <PlanGate feature={needs}>{children}</PlanGate> : children}</div>
        </main>
      </div>

      <MobileTabs onMenu={() => setSidebarOpen(true)} onSearch={() => setCmdOpen(true)} />
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      <AppAssistant open={asstOpen} onClose={closeAssistant} ask={ask} />
    </div>
  )
}
