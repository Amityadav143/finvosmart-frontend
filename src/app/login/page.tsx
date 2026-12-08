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

import { PlatformNotice } from '@/components/layout/PlatformNotice'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/lib/store/slices/authStore'
import { authApi } from '@/lib/api/auth'
import { useTheme } from '@/lib/context/ThemeContext'
import { useGoogleSignIn } from '@/lib/hooks/useGoogleSignIn'
import { handOverGoogleSignIn, takeGoogleSignIn } from '@/lib/googleHandoff'
import { checkNewSession, signInProblemNote, sessionEndedNote, verifyStoredSession, changePasswordAs, problemFrom, type SignInProblem } from '@/lib/auth/sessionCheck'
import { announceSignIn, forgetHere, takeAuth } from '@/lib/auth/session'
import { signInError } from '@/lib/auth/signInError'
import { ServerNotice } from '@/components/auth/ServerNotice'
import { askServer } from '@/lib/auth/server'
import { companyFromLink } from '@/lib/auth/links'
import toast from 'react-hot-toast'
import { Zap, Eye, EyeOff, ArrowRight, Sun, Moon } from 'lucide-react'
import { apiError } from '@/lib/utils'

/**
 * Where to go after signing in: the page that sent the user here (?next=/invoicing/123), or the
 * dashboard. Only paths on this site are accepted, so the link can't send anyone elsewhere.
 */
function nextPath(): string {
  if (typeof window === 'undefined') return '/dashboard'
  const next = new URLSearchParams(window.location.search).get('next') || ''
  return /^\/(?![\/\\])[^\s]*$/.test(next) && !next.startsWith('/login') ? next : '/dashboard'
}

export default function LoginPage() {
  const router   = useRouter()
  const { toggle, isDark } = useTheme()

  const [form, setForm]       = useState({ email: '', password: '', companyCode: '' })
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState<'login'|'mfa'|'newPassword'>('login')
  const [mfaSession, setMfaSession] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [welcomeNew, setWelcomeNew] = useState(false)
  const [expired, setExpired] = useState(false)       // sent here because the session ended
  const [endedWhy, setEndedWhy] = useState('')        // …and why, as the server said (EXPIRED, NOT_RECOGNISED…)
  // Signed in, but the server refused the new session straight away: a server set-up problem, explained
  const [problem, setProblem] = useState<SignInProblem | null>(null)
  const [useBackup, setUseBackup] = useState(false)   // second step: a backup code instead of the app
  // Why the last sign-in didn't work — on the page, where it can't be missed (a toast vanished in seconds)
  const [error, setError] = useState('')
  // Signed in with a password printed in the guides (the demo administrator's): the session waits
  // here, not kept, until a new password is chosen
  const [pending, setPending] = useState<any>(null)
  const [newPw, setNewPw] = useState({ next: '', again: '' })

  // ── Multi-channel login state ──────────────────────────────────────────
  const [tab, setTab] = useState<'password'|'otp'>('password')
  // Codes by email by default; by SMS only where the server can send them (not yet outside sandbox mode)
  const [otpChannel, setOtpChannel] = useState<'SMS'|'EMAIL'>('EMAIL')
  const [smsOn, setSmsOn] = useState(false)
  const [otpId, setOtpId] = useState('')            // phone or email
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpCompany, setOtpCompany] = useState('')  // shown only if multiple companies
  const [companyChoices, setCompanyChoices] = useState<{companyCode:string;companyName:string}[]>([])
  // A Google account no login uses: offer to start a company with it
  const [newGoogle, setNewGoogle] = useState<{ email: string } | null>(null)
  const [devHint, setDevHint] = useState('')
  // the company code a link brought (filled in below; said under the field)
  const [fromLink, setFromLink] = useState('')

  useEffect(() => {
    let live = true
    askServer().then(a => { if (live) setSmsOn('info' in a && a.info.smsCodes) })
    return () => { live = false }
  }, [])

  useEffect(() => {
    setMounted(true)
    // New visitors arriving from a "Start Free Trial" CTA get a friendly welcome.
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      if (params.get('expired') === '1') { setExpired(true); setEndedWhy(params.get('reason') ?? '') }
      if (params.get('signedout') === '1') { setExpired(true); setEndedWhy('LOGGED_OUT') }
      // A link with the company's code (the plan emails' "Choose a plan" — ?next=/settings/subscription?company=…):
      // filled in, so signing in asks only for the email and password
      const linked = companyFromLink(window.location.search)
      if (linked) { setForm(f => (f.companyCode ? f : { ...f, companyCode: linked })); setFromLink(linked) }
      if (params.get('register') === '1' || params.get('trial') === '1') {
        // Old "start trial" links pointed here; self-service sign-up now has its own page.
        router.replace('/register')
      }
    }
  }, [])

  // Already signed in (e.g. came back via a link): go straight to the page asked for — once the server
  // has taken the saved session (renewed if need be). One it refuses is forgotten here, quietly: it
  // used to open the app, fail every request, and come back to this page.
  useEffect(() => {
    let live = true
    const go = async () => {
      const saved = useAuthStore.getState()
      if (!saved.isAuthenticated) return
      const v = await verifyStoredSession()
      // Signed in meanwhile (or out, in another way): that session stands — the answer is about the old one
      const now = useAuthStore.getState()
      if (!live || (now.accessToken && now.accessToken !== v.renewed?.accessToken)) return
      if (v.state === 'ok') {
        router.replace(nextPath())
      } else if (v.state === 'ended') {
        forgetHere()
      }
    }
    if (useAuthStore.persist.hasHydrated()) go()
    const unsub = useAuthStore.persist.onFinishHydration(() => { go() })
    return () => { live = false; unsub() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * The last step of every way of signing in: check the server takes the new session, then open
   * the app. A session the server refuses is not kept — opening the app with it only sent people
   * back here (after a burst of failing requests) with no reason given.
   */
  const openApp = async (auth: any, greeting = 'Welcome') => {
    const refused = await checkNewSession(auth?.accessToken)
    if (refused) { setProblem(refused); setStep('login'); return false }
    setProblem(null)
    if (auth?.passwordChangeRequired) {
      // signed in with a password anyone can read in the guides: a new one first, then the app
      setPending(auth); setNewPw({ next: '', again: '' }); setError(''); setStep('newPassword')
      return false
    }
    takeAuth(auth)
    announceSignIn(auth)                // other tabs showing someone else reload
    toast.success(`${greeting}${auth.fullName ? ', ' + auth.fullName.split(' ')[0] : ''}!`)
    router.push(nextPath())
    return true
  }

  const finishLogin = async (auth: any) => {
    // Multi-company users get a chooser instead of tokens
    if (auth?.companyChooser?.length) {
      setCompanyChoices(auth.companyChooser)
      toast('Select your company to continue')
      return false
    }
    if (auth?.mfaPending) {
      setMfaSession(auth.mfaSessionToken); setMfaCode(''); setUseBackup(false); setStep('mfa')
      return false
    }
    return openApp(auth)
  }

  // How the person got to the company chooser: picking a company repeats that sign-in with it.
  const chooserVia = useRef<'password'|'otp'|'google'>('password')
  const googleToken = useRef('')

  // ── Google sign-in (GIS) ───────────────────────────────────────────────
  // Shown only when the server has Google sign-in switched on (GOOGLE_CLIENT_ID). Google's window
  // returns an ID token; the server checks it and opens the login it belongs to — or, when no login
  // uses that address, says so and the page offers to start a free trial with the same Google account.
  const signInWithGoogle = async (idToken: string) => {
    setLoading(true)
    try {
      googleToken.current = idToken
      chooserVia.current = 'google'
      const auth = await authApi.google(idToken)
      if (auth?.signUpWithGoogle) { setNewGoogle({ email: auth.email }); return }
      await finishLogin(auth)
    } catch (err: any) {
      toast.error(apiError(err, 'Google sign-in didn’t work. Please try again.'), { duration: 9000 })
    } finally { setLoading(false) }
  }
  const google = useGoogleSignIn(signInWithGoogle)

  // Google's official button, drawn again whenever the sign-in form is back on screen.
  const googleBtnRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (google.ready && step === 'login' && companyChoices.length === 0 && !newGoogle) google.renderButton(googleBtnRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google.ready, step, companyChoices.length, newGoogle])

  // Sent here from sign-up by a Google account that already has a login: sign in with it.
  useEffect(() => {
    const handed = takeGoogleSignIn()
    if (handed) signInWithGoogle(handed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startTrialWithGoogle = () => {
    handOverGoogleSignIn(googleToken.current)
    router.push('/register')
  }

  // ── OTP handlers ───────────────────────────────────────────────────────
  const sendOtp = async () => {
    if (!otpId) { toast.error(otpChannel === 'SMS' ? 'Enter your mobile number' : 'Enter your email'); return }
    setLoading(true)
    try {
      const res = await authApi.requestOtp(otpId, otpChannel)
      setOtpSent(true)
      if (res?.devCode) setDevHint(`Dev code: ${res.devCode}`)
      toast.success('Verification code sent')
    } catch (err: any) {
      toast.error(apiError(err, 'Could not send code'))
    } finally { setLoading(false) }
  }

  const verifyOtp = async () => {
    if (!otpCode) { toast.error('Enter the code'); return }
    setLoading(true)
    try {
      chooserVia.current = 'otp'
      const auth = await authApi.verifyOtp(otpId, otpCode, otpChannel, otpCompany || undefined)
      await finishLogin(auth)
    } catch (err: any) {
      toast.error(apiError(err, 'Invalid code'))
    } finally { setLoading(false) }
  }

  const chooseCompany = async (code: string) => {
    setLoading(true)
    try {
      const via = chooserVia.current
      const auth = via === 'google' ? await authApi.google(googleToken.current, code)
        : via === 'otp' ? await authApi.verifyOtp(otpId, otpCode, otpChannel, code)
        : await authApi.login(form.email, form.password, code)
      setCompanyChoices([])
      await finishLogin(auth)
    } catch (err: any) {
      toast.error(apiError(err, 'Could not sign in to that company'))
    } finally { setLoading(false) }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email || !form.password || !form.companyCode) {
      setError('Fill in the company code, your email and your password.')
      return
    }
    setLoading(true)
    setProblem(null)
    setError('')
    try {
      chooserVia.current = 'password'
      const auth = await authApi.login(form.email, form.password, form.companyCode)
      await finishLogin(auth)
    } catch (err: any) {
      setError(signInError(err, form.companyCode))
    } finally {
      setLoading(false)
    }
  }

  // The new password, after signing in with one printed in the guides. The server changes it with the
  // waiting session's own token and answers with a fresh session (other devices signed out).
  const saveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const p = newPw.next
    if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) { setError('Use at least 8 characters, with a letter and a number.'); return }
    if (new TextEncoder().encode(p).length > 72) { setError('Use 72 characters or fewer.'); return }
    if (p !== newPw.again) { setError('The two passwords don’t match.'); return }
    if (p === form.password) { setError('Choose a password different from the one printed in the guides.'); return }
    setLoading(true); setError('')
    try {
      const fresh = await changePasswordAs(pending.accessToken, form.password, p)
      setPending(null); setForm(f => ({ ...f, password: '' }))
      await openApp({ ...fresh, passwordChangeRequired: false }, 'Password changed. Welcome')
    } catch (err: any) {
      // The waiting session refused (two backends, a proxy dropping the sign-in…): the server's set-up,
      // explained — the server's own words, "Your session has ended", only sent people round in circles.
      const refused = problemFrom(err)
      if (refused) {
        setPending(null); setForm(f => ({ ...f, password: '' })); setNewPw({ next: '', again: '' })
        setStep('login'); setProblem(refused)
        return
      }
      setError(apiError(err, 'The new password couldn’t be saved. Please try again.'))
    } finally { setLoading(false) }
  }

  return (
    <main
      className="min-h-screen relative flex items-center justify-center p-4"
      style={{ background: 'var(--bg-base)' }}
    >
      {/* Background grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(var(--border-strong) 1px, transparent 1px)`,
          backgroundSize: '28px 28px',
          opacity: isDark ? 0.5 : 0.4,
        }}
      />
      {/* Glow effects */}
      <div className="absolute top-0 right-0 w-96 h-96 pointer-events-none" style={{ background: `radial-gradient(circle, ${isDark ? 'rgba(245,158,11,0.07)' : 'rgba(180,83,9,0.05)'} 0%, transparent 70%)` }} />
      <div className="absolute bottom-0 left-0 w-96 h-96 pointer-events-none" style={{ background: `radial-gradient(circle, ${isDark ? 'rgba(59,130,246,0.05)' : 'rgba(37,99,235,0.04)'} 0%, transparent 70%)` }} />

      {/* Theme toggle */}
      {mounted && (
        <button className="btn-icon absolute top-4 right-4 z-10" onClick={toggle} aria-label="Toggle theme">
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      )}

      <div className="relative w-full max-w-md slide-up">

        {/* Logo */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center rounded-2xl mb-4"
            style={{ width: '56px', height: '56px', background: 'var(--btn-primary-bg)', boxShadow: 'var(--btn-primary-shadow)', animation: 'float 3s ease-in-out infinite' }}
          >
            <Zap size={26} style={{ color: 'var(--text-on-gold)' }} />
          </div>
          <p className="font-serif text-gold-grad" style={{ fontSize: '36px', letterSpacing: '-0.02em' }}>
            FINVOSMART
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            India&apos;s Business Operating System
          </p>
        </div>

        {/* Login card */}
        <div className="card" style={{ borderRadius: '20px', padding: '32px', boxShadow: 'var(--shadow-lg)', border: '1px solid var(--border-strong)' }}>
          {welcomeNew && (
            <div style={{ marginBottom: '20px', padding: '14px 16px', borderRadius: '12px', background: 'var(--gold-muted)', border: '1px solid var(--border-strong)' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--gold)', marginBottom: '3px' }}>👋 Welcome to FINVOSMART!</div>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                Sign in with the credentials provided to you, or <Link href="/register" style={{ color: 'var(--gold)', textDecoration: 'none', fontWeight: 500 }}>start your own free trial</Link>.
              </div>
            </div>
          )}
          {expired && step === 'login' && (
            <div role="status" data-testid="session-ended" style={{ marginBottom: '18px', padding: '12px 14px', borderRadius: '12px', background: 'var(--gold-muted)', border: '1px solid var(--border-strong)', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {sessionEndedNote(endedWhy)}
            </div>
          )}
          <ServerNotice />
          {/* Finvosmart's notice to everyone (planned maintenance…), from the platform console */}
          <div className="mb-4 empty:hidden"><PlatformNotice compact /></div>
          <h1 className="font-serif text-xl mb-5" style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em', fontWeight: 400 }}>
            {step === 'newPassword' ? 'Choose your own password' : welcomeNew ? 'Get started' : 'Sign in to Finvosmart'}
          </h1>

          {problem && (() => {
            // a server set-up problem: plain words here, the diagnosis for its administrator (?check, developer console)
            const why = signInProblemNote(problem)
            return (
              <div role="alert" data-testid="sign-in-problem" data-reason={problem.reason} data-setup={String(why.setup)}
                style={{ marginBottom: '18px', padding: '12px 14px', borderRadius: '12px', background: 'rgba(220,38,38,0.07)',
                         border: '1px solid rgba(220,38,38,0.3)', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px' }}>{why.title}</p>
                <p style={{ margin: '0 0 6px' }}>{why.detail}</p>
                {why.fix && <p style={{ margin: 0, fontSize: '12px' }}>{why.fix}</p>}
              </div>
            )
          })()}

          {error && (step === 'login' || step === 'newPassword') && (
            <div role="alert" data-testid="sign-in-error"
              style={{ marginBottom: '18px', padding: '12px 14px', borderRadius: '12px', background: 'rgba(220,38,38,0.07)',
                       border: '1px solid rgba(220,38,38,0.3)', fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.6 }}>
              {error}
            </div>
          )}

          {/* A Google account no login uses: start a free trial with it */}
          {step === 'newPassword' ? (
            <form className="space-y-4" onSubmit={saveNewPassword} data-testid="new-password">
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                You signed in with a password that’s printed in Finvosmart’s guides, so anyone could use it.
                Choose one of your own to continue — at least 8 characters, with a letter and a number.
              </p>
              <div>
                <label className="label" htmlFor="np-next">New password</label>
                <input id="np-next" className="input" type="password" autoComplete="new-password" autoFocus value={newPw.next}
                  onChange={e => setNewPw(v => ({ ...v, next: e.target.value }))} />
              </div>
              <div>
                <label className="label" htmlFor="np-again">The same again</label>
                <input id="np-again" className="input" type="password" autoComplete="new-password" value={newPw.again}
                  onChange={e => setNewPw(v => ({ ...v, again: e.target.value }))} />
              </div>
              <button type="submit" className="btn-primary w-full" style={{ height: '44px' }} disabled={loading}>
                {loading ? 'Saving…' : 'Save and continue'}
              </button>
              <button type="button" onClick={() => { setPending(null); setStep('login'); setError(''); setForm(f => ({ ...f, password: '' })) }}
                className="text-xs w-full" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontFamily: 'inherit' }}>
                ← Back to sign-in
              </button>
            </form>
          ) : newGoogle ? (
            <div data-testid="google-new" className="space-y-3">
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                No Finvosmart login uses <strong style={{ color: 'var(--text-primary)', wordBreak: 'break-all' }}>{newGoogle.email}</strong> yet.
              </p>
              <button type="button" className="btn-primary w-full" style={{ height: '44px' }} onClick={startTrialWithGoogle}>
                Start a free trial with this Google account <ArrowRight size={16} />
              </button>
              <button type="button" className="btn-secondary w-full" style={{ height: '40px' }} onClick={() => setNewGoogle(null)}>
                Use a different Google account
              </button>
              <p className="text-xs" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Joining your company’s Finvosmart instead? Ask its admin to invite {newGoogle.email}, or sign in with the
                Google account of the email you were invited with.
              </p>
            </div>
          ) : companyChoices.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Your account exists in multiple companies. Choose one:
              </p>
              {companyChoices.map(c => (
                <button key={c.companyCode} onClick={() => chooseCompany(c.companyCode)} disabled={loading}
                  className="w-full flex items-center justify-between"
                  style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-strong)',
                    background: 'var(--bg-surface)', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  <span>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', display: 'block' }}>{c.companyName}</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{c.companyCode}</span>
                  </span>
                  <ArrowRight size={16} style={{ color: 'var(--gold)' }} />
                </button>
              ))}
              <button onClick={() => setCompanyChoices([])} className="text-xs"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontFamily: 'inherit' }}>
                ← Back
              </button>
            </div>
          ) : step === 'mfa' ? (
            <form className="space-y-4" onSubmit={async e => {
              e.preventDefault()
              const ready = useBackup ? /^\d{4}-?\d{4}$/.test(mfaCode) : mfaCode.length === 6
              if (!ready || loading) return
              setLoading(true)
              try {
                const auth = await authApi.verifyMfa(mfaSession, mfaCode)
                await openApp(auth, 'Welcome back')
              } catch (err: any) {
                const msg = apiError(err, 'That code didn’t match. Try again.')
                toast.error(msg)
                setMfaCode('')
                if (/sign in again/i.test(msg)) { setStep('login'); setForm(f => ({ ...f, password: '' })) }
              } finally { setLoading(false) }
            }}>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {useBackup ? 'Enter one of your backup codes. Each one works once.' : 'Enter the 6-digit code from your authenticator app.'}
              </p>
              <input className="input" inputMode="numeric" autoComplete="one-time-code" autoFocus aria-label={useBackup ? 'Backup code' : '6-digit code'}
                maxLength={useBackup ? 9 : 6} value={mfaCode}
                onChange={e => setMfaCode(useBackup ? e.target.value.replace(/[^\d-]/g, '').slice(0, 9) : e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={useBackup ? '1234-5678' : '000000'}
                style={{ letterSpacing: '0.3em', textAlign: 'center', fontSize: '20px' }} />
              <button type="submit" className="btn-primary w-full" style={{ height: '44px' }}
                disabled={loading || !(useBackup ? /^\d{4}-?\d{4}$/.test(mfaCode) : mfaCode.length === 6)}>
                {loading ? 'Checking…' : 'Verify & Sign In'}
              </button>
              <button type="button" onClick={() => { setUseBackup(v => !v); setMfaCode('') }} className="text-xs w-full"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gold)', fontFamily: 'inherit' }}>
                {useBackup ? 'Use the code from my app instead' : 'Lost your phone? Use a backup code'}
              </button>
              <button type="button" onClick={() => { setStep('login'); setMfaCode('') }} className="text-xs w-full"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontFamily: 'inherit' }}>
                ← Back to login
              </button>
            </form>
          ) : (
          <>
          {/* Tab switcher */}
          <div style={{ display: 'flex', gap: '4px', padding: '4px', background: 'var(--bg-surface)', borderRadius: '12px', marginBottom: '20px' }}>
            {([['password','Password'],['otp', smsOn ? 'Mobile / Email' : 'Email code']] as const).map(([id,label]) => (
              <button key={id} type="button" onClick={() => { setTab(id); setOtpSent(false); setDevHint('') }}
                style={{ flex: 1, padding: '8px 6px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer',
                  borderRadius: '8px', border: 'none', fontFamily: 'inherit',
                  background: tab === id ? 'var(--btn-primary-bg)' : 'transparent',
                  color: tab === id ? 'var(--text-on-gold)' : 'var(--text-muted)' }}>
                {label}
              </button>
            ))}
          </div>

          {/* PASSWORD TAB */}
          {tab === 'password' && (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label" htmlFor="login-company">Company Code</label>
              <input id="login-company" className="input" value={form.companyCode}
                onChange={e => setForm(f => ({ ...f, companyCode: e.target.value.toUpperCase() }))}
                placeholder="e.g. NVGROW001" required autoComplete="organization" />
              {fromLink && form.companyCode === fromLink && (
                <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }} data-testid="login-company-from-link">
                  Filled in from your link — {fromLink}.
                </p>
              )}
              <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
                It’s in your welcome email. Don’t have it?{' '}
                <button type="button" onClick={() => { setTab('otp'); setOtpSent(false); setDevHint('') }}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--gold)', fontFamily: 'inherit', fontSize: '12px',
                    textDecoration: 'underline', textUnderlineOffset: '2px' }}>
                  {smsOn ? 'Sign in with a code sent to your mobile or email' : 'Sign in with a code sent to your email'}
                </button>{' '}— no company code needed.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="login-email">Email Address</label>
              <input id="login-email" className="input" type="email" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="you@company.in" required autoComplete="username" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label className="label" htmlFor="login-password">Password</label>
                <Link href="/forgot-password" style={{ fontSize: '12.5px', color: 'var(--gold)', textDecoration: 'none', fontWeight: 500, marginBottom: '6px' }}>
                  Forgot password?
                </Link>
              </div>
              <div style={{ position: 'relative' }}>
                <input id="login-password" className="input" type={showPwd ? 'text' : 'password'} value={form.password} autoComplete="current-password"
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  style={{ paddingRight: '44px' }} required />
                <button type="button" onClick={() => setShowPwd(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '6px', lineHeight: 0 }}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}>
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full" style={{ height: '44px', fontSize: '15px' }} disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <span style={{ width: '16px', height: '16px', border: '2px solid rgba(0,0,0,0.2)', borderTopColor: 'var(--text-on-gold)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
                  Signing in...
                </span>
              ) : (<><span>Sign In</span><ArrowRight size={16} /></>)}
            </button>
          </form>
          )}

          {/* OTP TAB */}
          {tab === 'otp' && (
            <div className="space-y-4">
              {smsOn && <div style={{ display: 'flex', gap: '4px', padding: '3px', background: 'var(--bg-surface)', borderRadius: '10px' }}>
                {([['EMAIL','Email code'],['SMS','Mobile code']] as const).map(([id,label]) => (
                  <button key={id} type="button" onClick={() => { setOtpChannel(id); setOtpSent(false); setOtpId('') }}
                    style={{ flex: 1, padding: '7px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', borderRadius: '7px',
                      border: 'none', fontFamily: 'inherit',
                      background: otpChannel === id ? 'var(--gold-muted)' : 'transparent',
                      color: otpChannel === id ? 'var(--gold)' : 'var(--text-muted)' }}>
                    {label}
                  </button>
                ))}
              </div>}

              {!otpSent ? (
                <>
                  <div>
                    <label className="label">{otpChannel === 'SMS' ? 'Mobile Number' : 'Email Address'}</label>
                    <input className="input" type={otpChannel === 'SMS' ? 'tel' : 'email'} value={otpId}
                      onChange={e => setOtpId(e.target.value)}
                      placeholder={otpChannel === 'SMS' ? '+91 98765 43210' : 'you@company.in'} />
                  </div>
                  <button type="button" className="btn-primary w-full" style={{ height: '44px' }} disabled={loading} onClick={sendOtp}>
                    {loading ? 'Sending…' : 'Send Code'}
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <label className="label">Enter 6-digit code</label>
                    <input className="input" inputMode="numeric" maxLength={6} value={otpCode}
                      onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))} placeholder="000000"
                      style={{ letterSpacing: '0.4em', textAlign: 'center', fontSize: '20px' }} />
                    <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                      Sent to {otpId}. <button type="button" onClick={() => { setOtpSent(false); setOtpCode('') }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gold)', fontFamily: 'inherit', fontSize: '12px' }}>Change</button>
                    </p>
                    {devHint && <p className="text-xs mt-1" style={{ color: 'var(--gold)', fontFamily: 'monospace' }}>{devHint}</p>}
                  </div>
                  <button type="button" className="btn-primary w-full" style={{ height: '44px' }} disabled={loading || otpCode.length < 6} onClick={verifyOtp}>
                    {loading ? 'Verifying…' : 'Verify & Sign In'}
                  </button>
                  <button type="button" onClick={sendOtp} disabled={loading} className="text-xs w-full"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontFamily: 'inherit' }}>
                    Resend code
                  </button>
                </>
              )}
            </div>
          )}

          {/* GOOGLE — only where the server has Google sign-in switched on (GOOGLE_CLIENT_ID) */}
          {google.configured && (
            <div data-testid="google-signin" style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>or</span>
                <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              </div>
              {google.ready ? (
                <div ref={googleBtnRef} aria-busy={loading} style={{ display: 'flex', justifyContent: 'center', minHeight: '44px', opacity: loading ? 0.6 : 1 }} />
              ) : google.failed ? (
                <p role="status" className="text-xs text-center" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Google sign-in couldn’t load — check your connection or browser extensions, or sign in above.
                </p>
              ) : (
                <div className="skeleton" aria-label="Loading Google sign-in" style={{ height: '44px', borderRadius: '6px' }} />
              )}
              <p className="text-xs mt-2.5 text-center" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Works with the Gmail or Google Workspace address you sign in with. Using another Google account?
                Link it first under Settings → Sign-in &amp; security. New to Finvosmart? Continue with Google to start a free trial.
              </p>
            </div>
          )}
          </>
          )}
        </div>

        {/* New here? */}
        <p className="text-center mt-5" style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
          New to Finvosmart?{' '}
          <Link href="/register" style={{ color: 'var(--gold)', fontWeight: 600, textDecoration: 'none' }}>Start a free trial</Link>
        </p>

        {/* Footer */}
        <div className="text-center mt-5" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
          <Link href="/" style={{ fontSize: '12px', color: 'var(--text-muted)', textDecoration: 'none' }}>
            ← Back to website
          </Link>
          <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>·</span>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }} data-nosnippet>
            © 2026 Navgrow Engineering Service Pvt. Ltd.
          </p>
        </div>
      </div>
    </main>
  )
}
