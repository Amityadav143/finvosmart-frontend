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

import { usePlatformInfo } from '@/lib/platformInfo'
import { PlatformNotice } from '@/components/layout/PlatformNotice'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Zap, Eye, EyeOff, ArrowRight, CheckCircle2, Copy } from 'lucide-react'
import { authApi } from '@/lib/api/auth'
import { useGoogleSignIn } from '@/lib/hooks/useGoogleSignIn'
import { handOverGoogleSignIn, takeGoogleSignIn } from '@/lib/googleHandoff'
import { checkNewSession, signInProblemNote } from '@/lib/auth/sessionCheck'
import { announceSignIn, takeAuth } from '@/lib/auth/session'
import { sectorsApi, PACK_NAMES, type Sector, type SectorChoice } from '@/lib/api/sectors'
import { SectorPicker } from '@/components/onboarding/SectorPicker'
import { lastDay } from '@/lib/hooks/useSubscription'
import { apiError } from '@/lib/utils'
import { ServerNotice } from '@/components/auth/ServerNotice'
import { FALLBACK_PLANS, TRIAL_DAYS, checkoutHref, cycleFrom, planFrom, priceLine, webPlans, yearlySaving, type BillingCycle, type SelfServePlan, type WebPlan } from '@/lib/billing/plans'
import { billingApi } from '@/lib/api/billing'
import { useSignedInHere } from '@/lib/auth/signedIn'
import { verifyStoredSession } from '@/lib/auth/sessionCheck'
import { forgetHere } from '@/lib/auth/session'

type Field = 'companyName' | 'fullName' | 'email' | 'phone' | 'password' | 'gstin' | 'acceptTerms'
type Form = Record<Exclude<Field, 'acceptTerms'> | 'website', string>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+0-9][0-9 -]{7,16}$/
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

// Mirrors the backend's validation, so most mistakes are caught before submitting. Signing up with
// Google, the Google account stands in for the email address and the password.
function validate(f: Form, accepted: boolean, withGoogle: boolean): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {}
  if (f.companyName.trim().length < 2) e.companyName = 'Enter your business name'
  if (f.fullName.trim().length < 2) e.fullName = 'Enter your name'
  if (!withGoogle && !EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email address'
  if (f.phone.trim() && !PHONE_RE.test(f.phone.trim())) e.phone = 'Enter a valid phone number'
  if (withGoogle) { /* no password: they sign in with Google */ }
  else if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use at least 8 characters, with a letter and a number'
  else if (f.password.length > 72) e.password = 'Use 72 characters or fewer'
  if (f.gstin.trim() && !GSTIN_RE.test(f.gstin.trim().toUpperCase())) e.gstin = 'Enter a valid 15-character GSTIN'
  if (!accepted) e.acceptTerms = 'Please accept the Terms of Service to continue'
  return e
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg-base)' }}>
      <div className="relative w-full max-w-md slide-up" style={{ padding: '24px 0' }}>
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center justify-center rounded-2xl mb-3"
                style={{ width: '52px', height: '52px', background: 'var(--btn-primary-bg)', boxShadow: 'var(--btn-primary-shadow)' }}
                aria-label="Finvosmart home">
            <Zap size={24} style={{ color: 'var(--text-on-gold)' }} />
          </Link>
          <p className="font-serif text-gold-grad" style={{ fontSize: '32px', letterSpacing: '-0.02em' }}>FINVOSMART</p>
        </div>
        {children}
      </div>
    </main>
  )
}

const cardStyle = { borderRadius: '20px', padding: '30px', boxShadow: 'var(--shadow-lg)', border: '1px solid var(--border-strong)' }

export default function RegisterPage() {
  const router = useRouter()
  // sign-ups can be paused in the platform console (Sign-ups and notices): the page says so instead of the form
  const platform = usePlatformInfo()
  const [f, setF] = useState<Form>({ companyName: '', fullName: '', email: '', phone: '', password: '', gstin: '', website: '' })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [serverError, setServerError] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [accepted, setAccepted] = useState(false)   // consent must be an active choice: never pre-ticked
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState<{ code: string; name: string; withGoogle: boolean; trialEndsAt?: string; trialDaysLeft?: number; access?: string } | null>(null)
  // after the account: what the business does (its sectors), then the template they suggest
  const [sectorCatalog, setSectorCatalog] = useState<Sector[]>([])
  const [sectors, setSectors] = useState<string[]>([])
  const [sectorOther, setSectorOther] = useState('')
  const [sectorSaved, setSectorSaved] = useState<SectorChoice | null>(null)
  const [savingSectors, setSavingSectors] = useState(false)
  // how they start: the free trial (TRIAL_DAYS, or as the server says), or a plan paid for right after the account is made
  // (the trial's days kept).
  // From the pricing page: ?plan=growth (&cycle=monthly) picks the plan; &start=pay (or checkout=1) picks paying now;
  // &code=WELCOME20 brings a discount code (checked by the server when they pay).
  const [start, setStart] = useState<'trial' | 'pay'>('trial')
  const [plan, setPlan] = useState<SelfServePlan>('GROWTH')
  const [cycle, setCycle] = useState<BillingCycle>('ANNUAL')
  const [offered, setOffered] = useState<WebPlan[]>(FALLBACK_PLANS)
  const [trialDays, setTrialDays] = useState(TRIAL_DAYS)
  const [users, setUsers] = useState(1)
  const [discount, setDiscount] = useState('')
  const [askedPlan, setAskedPlan] = useState(false)       // the link chose a plan (?plan=growth)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const asked = q.get('plan')
    const chosen = planFrom(asked)
    if (chosen) setPlan(chosen)
    setAskedPlan(!!asked && asked.toLowerCase() !== 'custom')
    setCycle(cycleFrom(q.get('cycle')))
    if (q.get('start') === 'pay' || q.get('checkout') === '1') setStart('pay')
    const code = (q.get('code') ?? '').replace(/\s+/g, '').toUpperCase().slice(0, 24)
    if (code) setDiscount(code)
    // the plans kept in the console (their prices, and plans added there); while they can't be had, the built-in ones stand
    billingApi.publicPlans().then(r => {
      if (typeof r.trialDays === 'number' && r.trialDays > 0) setTrialDays(r.trialDays)
      const live = webPlans(r.plans ?? [])
      if (!live.length) return
      setOffered(live)
      setPlan(planFrom(asked, live) ?? planFrom('GROWTH', live) ?? live[0].code)
    }).catch(() => setOffered(FALLBACK_PLANS))
  }, [])
  const chosenPlan = offered.find(p => p.code === plan) ?? offered[0]

  // Already signed in here (a trial company that came from the pricing page or a discount link): the sign-up form is
  // the wrong page — it would start a second company, or refuse their email. They pay on their Subscription page
  // (Razorpay opens there for the plan the link chose, with its code) — unless they mean to start another company.
  const me = useSignedInHere()
  const [anotherCompany, setAnotherCompany] = useState(false)
  // a session made here, by signing up, is the new company's own: nothing to check (renewing it straight away would
  // only race the sign-up's own answer)
  const madeHere = useRef(false)
  useEffect(() => {
    if (!me || madeHere.current) return
    let live = true
    // a session the server has ended is forgotten: the form is then the page for them
    verifyStoredSession().then(v => { if (live && !madeHere.current && v.state === 'ended') forgetHere() })
    return () => { live = false }
  }, [me?.userId]) // eslint-disable-line react-hooks/exhaustive-deps
  const payHref = chosenPlan ? checkoutHref(chosenPlan.code, cycle, { discount: discount || null, users: chosenPlan.perUser ? users : null })
    : '/settings/subscription'
  // "Already have an account? Sign in": back to paying for the plan chosen, when that is what the link was for
  const signInHref = start === 'pay' && askedPlan ? `/login?next=${encodeURIComponent(payHref)}` : '/login'
  const [paying, setPaying] = useState<{ plan: SelfServePlan; cycle: BillingCycle; users: number; discount: string } | null>(null)
  const payingPlan = paying ? offered.find(p => p.code === paying.plan) : undefined

  // ── Sign up with Google ─────────────────────────────────────────────────
  // Google's window says who the person is (checked by the server); the form then asks only for the
  // business. Shown only where the server has Google sign-in switched on.
  const [g, setG] = useState<{ idToken: string; email: string; hasLogins: boolean } | null>(null)
  const [checking, setChecking] = useState(false)
  const startWithGoogle = async (idToken: string) => {
    setServerError('')
    setChecking(true)
    try {
      const who = await authApi.googleSignupCheck(idToken)
      setG({ idToken, email: who.email, hasLogins: who.hasLogins })
      setF(p => ({ ...p, fullName: p.fullName.trim() ? p.fullName : (who.name ?? '') }))
      setErrors({})
    } catch (err: any) {
      setServerError(apiError(err, 'Google sign-up didn’t work. Please try again.'))
    } finally { setChecking(false) }
  }
  const google = useGoogleSignIn(startWithGoogle)
  const googleBtnRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (google.ready && !g && !done) google.renderButton(googleBtnRef.current, 'signup_with')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google.ready, g, done])
  // Sent here from sign-in by a Google account no login uses: carry on with it.
  useEffect(() => {
    const handed = takeGoogleSignIn()
    if (handed) startWithGoogle(handed)
  }, [])
  // This Google account already has a login: sign in with it instead (no second trip to Google).
  const signInInstead = () => {
    if (g) handOverGoogleSignIn(g.idToken)
    router.push('/login')
  }

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement>) => {
    setF(p => ({ ...p, [k]: e.target.value }))
    if (k in errors) setErrors(p => ({ ...p, [k]: undefined }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setServerError('')
    const errs = validate(f, accepted, !!g)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setLoading(true)
    try {
      const auth = g
        ? await authApi.registerWithGoogle({
            idToken: g.idToken, companyName: f.companyName.trim(), fullName: f.fullName.trim(), phone: f.phone.trim() || undefined,
            gstin: f.gstin.trim().toUpperCase() || undefined, website: f.website, acceptTerms: accepted,
          })
        : await authApi.register({
            companyName: f.companyName.trim(), fullName: f.fullName.trim(), email: f.email.trim(),
            password: f.password, phone: f.phone.trim() || undefined,
            gstin: f.gstin.trim().toUpperCase() || undefined, website: f.website, acceptTerms: accepted,
          })
      // The company exists now. Check the server takes the session that came with it before opening the
      // app: a server set-up problem (two backends, a new random secret) is explained here, with the
      // code to sign in with once it is fixed, instead of a trip back to the sign-in page.
      const refused = await checkNewSession(auth.accessToken)
      if (refused) {
        const why = signInProblemNote(refused)
        setServerError(`Your company was created (company code ${auth.companyCode ?? '—'}), but you couldn’t be signed in. `
          + `${why.title}. ${why.detail} ${why.fix}`.trim())
        return
      }
      madeHere.current = true
      takeAuth(auth)                         // signed in straight away, as the company's admin
      announceSignIn(auth)
      setDone({ code: auth.companyCode ?? '', name: auth.companyName ?? f.companyName.trim(), withGoogle: !!g,
        trialEndsAt: (auth as any).trialEndsAt, trialDaysLeft: (auth as any).trialDaysLeft, access: (auth as any).access })
      setPaying(start === 'pay' ? { plan: chosenPlan.code, cycle, users: chosenPlan.perUser ? users : 1, discount } : null)
      sectorsApi.get().then(c => setSectorCatalog(c.catalog)).catch(() => setSectorCatalog([]))
    } catch (err: any) {
      setServerError(apiError(err, 'We could not create your account. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  async function saveSectors() {
    if (!sectors.length) { toast.error('Choose at least one sector — or skip for now.'); return }
    if (sectors.includes('OTHER') && !sectorOther.trim()) { toast.error('Say what your business does for “Other”.'); return }
    setSavingSectors(true)
    try { setSectorSaved(await sectorsApi.save(sectors, sectorOther)) }
    catch (err: any) { toast.error(apiError(err, 'The sectors could not be saved.')) }
    finally { setSavingSectors(false) }
  }

  async function copyCode() {
    try { await navigator.clipboard.writeText(done?.code ?? ''); toast.success('Company code copied') }
    catch { toast('Select the code and copy it manually') }
  }

  if (done) {
    return (
      <Shell>
        <div className="card text-center" style={cardStyle}>
          <CheckCircle2 size={44} style={{ color: '#22c55e', margin: '0 auto 12px' }} />
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>Your account is ready</h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '22px' }}>
            {done.name} is set up, and you&apos;re signed in as its admin.
          </p>
          <div style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>
            Your company code
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '14px', borderRadius: '12px',
                        background: 'var(--gold-muted)', border: '1px solid var(--gold)', marginBottom: '12px' }}>
            <span style={{ fontSize: '26px', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--gold)', fontFamily: 'var(--font-geist-mono), monospace' }}>{done.code}</span>
            <button type="button" onClick={copyCode} className="btn-icon" aria-label="Copy company code"><Copy size={16} /></button>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '22px', lineHeight: 1.6 }}>
            {done.withGoogle
              ? <>Next time, use <strong>Continue with Google</strong> on the sign-in page — no code needed. Keep the code for your team, and for signing in with a password if you add one.</>
              : <>Save it somewhere safe — you&apos;ll need it, with your email and password, every time you sign in.</>}
          </p>
          {(paying || done.access === 'READ_ONLY') && (
            <div data-testid="register-pay" style={{ textAlign: 'left', margin: '0 0 18px', padding: '14px', borderRadius: '12px',
                                                  background: 'var(--gold-muted)', border: '1px solid var(--gold)' }}>
              <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px' }}>
                {paying ? `Your plan: ${payingPlan?.name ?? paying.plan}` : 'Choose a plan to start working'}
              </p>
              {paying && <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 10px' }}>{payingPlan ? `${priceLine(payingPlan, paying.cycle, paying.users)}.` : ''}
                {paying.discount && ` Your discount code ${paying.discount} is checked and taken off when you pay.`}
                {done.access !== 'READ_ONLY' && ` Your ${trialDays} free days are kept: the paid period starts when the trial ends.`}</p>}
              <button type="button" className="btn-primary w-full" style={{ height: '44px' }} data-testid="register-pay-now"
                      onClick={() => router.push(paying ? checkoutHref(paying.plan, paying.cycle, { discount: paying.discount || null, users: paying.users }) : '/settings/subscription')}>
                {paying ? 'Pay now' : 'See the plans'} <ArrowRight size={16} />
              </button>
              {paying && done.access !== 'READ_ONLY' && (
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '8px 0 0' }}>Or explore first — pay any time under Settings → Subscription.</p>
              )}
            </div>
          )}
          {done.trialEndsAt && (
            <p data-testid="register-trial" style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 18px', padding: '10px 12px', borderRadius: '10px',
                        background: done.access === 'READ_ONLY' ? 'rgba(220,38,38,0.08)' : 'var(--bg-surface)', border: '1px solid var(--border)', textAlign: 'left' }}>
              {done.access === 'READ_ONLY'
                ? <>A free trial was already used with these details, so this company opens read-only. Choose a plan under <strong>Settings → Subscription</strong> to start working.</>
                : <>Your <strong>{trialDays}-day free trial</strong> has started — its last day is <strong>{lastDay(done.trialEndsAt)}</strong>. Make and see everything in
                    Finvosmart; downloading, printing and sending documents — and customising invoice designs — come with a plan.</>}
            </p>
          )}
          {/* the service every plan includes, the trial too (the app's Free setup help page) */}
          <div data-testid="register-setup-help" style={{ textAlign: 'left', margin: '0 0 18px', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
            <p style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px' }}>Free: a setup call, and we import your data</p>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '0 0 8px', lineHeight: 1.5 }}>
              Book a call with our team on the day and at the time that suit you — the earliest is the next working day — in English or Hindi.
              Send us your customers, items and balances, and we bring them in for you.
            </p>
            <button type="button" className="btn-secondary w-full" style={{ height: '40px' }} onClick={() => router.push('/setup-help?call=1')}
                    data-testid="register-book-call">
              Book your free setup call <ArrowRight size={15} />
            </button>
          </div>
          {!sectorSaved && sectorCatalog.length > 0 && (
            <div style={{ textAlign: 'left', marginBottom: '16px' }} data-testid="register-sectors">
              <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px' }}>What does your business do?</h2>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '0 0 12px' }}>Choose your sectors: Finvosmart suggests the set-up and invoice design that fit.</p>
              <SectorPicker catalog={sectorCatalog} value={sectors} other={sectorOther} onChange={setSectors} onOther={setSectorOther} />
              <button type="button" className="btn-primary w-full" style={{ height: '44px', marginTop: '14px' }} onClick={saveSectors} disabled={savingSectors}
                      data-testid="register-save-sectors">
                {savingSectors ? 'Saving…' : 'Continue'} <ArrowRight size={16} />
              </button>
            </div>
          )}
          {sectorSaved && (
            <p data-testid="register-sectors-saved" style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 14px', textAlign: 'left' }}>
              Sectors: <strong>{sectorSaved.description}</strong>.
              {sectorSaved.suggestedPacks.length > 0 && <> Suggested set-up: <strong>{sectorSaved.suggestedPacks.map(p => PACK_NAMES[p] ?? p).join(', ')}</strong>.</>}
            </p>
          )}
          <button type="button" className={sectorSaved || !sectorCatalog.length ? 'btn-primary w-full' : 'btn-secondary w-full'} style={{ height: '46px' }}
                  onClick={() => router.push(`/settings/industry?welcome=1${sectorSaved?.suggestedPacks[0] ? `&suggest=${sectorSaved.suggestedPacks[0]}` : ''}`)}
                  data-testid="register-choose-industry">
            {sectorSaved?.suggestedPacks[0] ? `Set up for ${PACK_NAMES[sectorSaved.suggestedPacks[0]] ?? 'your industry'}` : 'Choose your industry'} <ArrowRight size={16} />
          </button>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '10px 0 0' }}>
            Menus, words and extra fields then fit your business.{' '}
            <button type="button" onClick={() => router.push('/dashboard')}
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--gold)', cursor: 'pointer', font: 'inherit', textDecoration: 'underline' }}>
              Go to your dashboard
            </button>
          </p>
        </div>
      </Shell>
    )
  }

  const field = (k: Exclude<Field, 'acceptTerms'>, label: string, opts: { type?: string; placeholder?: string; hint?: string; optional?: boolean; autoComplete?: string; inputMode?: 'text' | 'email' | 'tel' } = {}) => (
    <div style={{ marginBottom: '14px' }}>
      <label htmlFor={`su-${k}`} style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
        {label}{opts.optional && <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}> (optional)</span>}
      </label>
      <input id={`su-${k}`} name={k} className="input" type={opts.type ?? 'text'} value={f[k]} onChange={set(k)}
             placeholder={opts.placeholder} autoComplete={opts.autoComplete} inputMode={opts.inputMode}
             aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `su-${k}-err` : opts.hint ? `su-${k}-hint` : undefined} />
      {errors[k]
        ? <p id={`su-${k}-err`} style={{ fontSize: '12px', color: '#ef4444', marginTop: '5px' }}>{errors[k]}</p>
        : opts.hint && <p id={`su-${k}-hint`} style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '5px' }}>{opts.hint}</p>}
    </div>
  )

  if (me && !anotherCompany) return (
    <Shell>
      <div className="card" style={cardStyle} data-testid="register-signed-in">
        <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>You&apos;re already signed in</h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '18px' }}>
          As {me.fullName}{me.companyName ? <> at <strong>{me.companyName}</strong></> : null}{me.companyCode ? ` (${me.companyCode})` : ''}.{' '}
          {askedPlan && chosenPlan
            ? <>To subscribe to <strong>{chosenPlan.name}</strong> — {priceLine(chosenPlan, cycle)} — pay on your Subscription page: Razorpay opens there.
                {discount ? ` Your discount code ${discount} goes with it.` : ''}</>
            : <>Your plan, the free trial and payments are on your Subscription page.</>}
        </p>
        <Link href={askedPlan ? payHref : '/settings/subscription'} className="btn-primary w-full" data-testid="register-signed-in-pay"
              style={{ height: '46px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', textDecoration: 'none' }}>
          {askedPlan && chosenPlan ? `Continue to payment — ${chosenPlan.name}, billed ${cycle === 'ANNUAL' ? 'yearly' : 'monthly'}` : 'See the plans and pay'}
          <ArrowRight size={16} />
        </Link>
        <Link href="/dashboard" className="btn-secondary w-full" data-testid="register-signed-in-open"
              style={{ height: '42px', marginTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
          Open Finvosmart
        </Link>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '16px', lineHeight: 1.6 }}>
          Setting up another business?{' '}
          <button type="button" onClick={() => setAnotherCompany(true)} data-testid="register-another-company"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--gold)', fontFamily: 'inherit', fontSize: '13px',
                           textDecoration: 'underline', textUnderlineOffset: '2px' }}>
            Start a free trial for it
          </button>{' '}— it gets its own company code, and you&apos;re signed in to it once it&apos;s made.
        </p>
      </div>
    </Shell>
  )

  if (!platform.signupsOpen) return (
    <Shell>
      <div className="card" style={cardStyle} data-testid="signups-paused">
        <PlatformNotice compact />
        <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', margin: '12px 0 8px' }}>Sign-ups are paused</h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '14px' }}>
          {platform.signupsClosedMessage || 'New sign-ups are paused for a short while. Please try again later.'}
        </p>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '18px' }}>
          Write to us at <a href={`mailto:${platform.supportEmail}`} className="text-link" data-testid="signups-paused-email">{platform.supportEmail}</a> and
          we&apos;ll let you know as soon as you can start your trial.
        </p>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Already have an account? <Link href={signInHref} className="text-link">Sign in</Link>
        </p>
      </div>
    </Shell>
  )

  return (
    <Shell>
      <div className="card" style={cardStyle}>
        <ServerNotice />
        <div className="empty:hidden" style={{ marginBottom: '12px' }}><PlatformNotice compact /></div>
        <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>Start your free trial</h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
          {trialDays} days free · No credit card · We import your data free
        </p>
        <p data-testid="register-trial-terms" style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '22px', lineHeight: 1.5 }}>
          Make and see everything during the trial; downloading, printing and sending documents come with a plan. After the {trialDays} days your data
          stays: Finvosmart turns read-only until you choose one. One free trial per business.
        </p>

        {/* Sign up with Google — only where the server has Google sign-in switched on */}
        {google.configured && !g && (
          <div data-testid="google-signup-start" style={{ marginBottom: '18px' }}>
            {google.ready ? (
              <div ref={googleBtnRef} aria-busy={checking} style={{ display: 'flex', justifyContent: 'center', minHeight: '44px', opacity: checking ? 0.6 : 1 }} />
            ) : google.failed ? (
              <p role="status" style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
                Google sign-up couldn’t load — check your connection or browser extensions, or use the form below.
              </p>
            ) : (
              <div className="skeleton" aria-label="Loading Google sign-up" style={{ height: '44px', borderRadius: '6px' }} />
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '18px' }}>
              <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>or sign up with your email</span>
              <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            </div>
          </div>
        )}

        {g && (
          <div data-testid="google-signup" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderRadius: '12px',
                                                     background: 'var(--bg-surface)', border: '1px solid var(--border)', marginBottom: '16px' }}>
            <span aria-hidden="true" style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--gold-muted)', color: 'var(--gold)',
                                             display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>
              {(f.fullName.trim() || g.email).charAt(0).toUpperCase()}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)' }}>Signing up with Google as</span>
              <span data-testid="google-signup-email" style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.email}</span>
            </span>
            <button type="button" className="btn-ghost text-xs" onClick={() => { setG(null); setServerError('') }}>Change</button>
          </div>
        )}
        {g?.hasLogins && (
          <div role="status" data-testid="google-has-login" style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, padding: '10px 12px',
                                                                   borderRadius: '10px', background: 'var(--gold-muted)', border: '1px solid var(--border-strong)', marginBottom: '16px' }}>
            <p style={{ margin: '0 0 8px' }}>This Google account already has a Finvosmart login. Sign in with it — or set up another company below.</p>
            <button type="button" className="btn-secondary h-9 text-sm" onClick={signInInstead}>
              Sign in instead <ArrowRight size={14} />
            </button>
          </div>
        )}

        <form onSubmit={submit} noValidate>
          {field('companyName', 'Business name', { placeholder: 'e.g. Sharma Traders', autoComplete: 'organization' })}
          {field('fullName', 'Your name', { autoComplete: 'name' })}
          {!g && field('email', 'Work email', { type: 'email', inputMode: 'email', autoComplete: 'email' })}
          {field('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', optional: true, placeholder: '+91 98765 43210' })}
          {!g && <div style={{ marginBottom: '14px' }}>
            <label htmlFor="su-password" style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>Password</label>
            <div style={{ position: 'relative' }}>
              <input id="su-password" name="password" className="input" type={showPwd ? 'text' : 'password'} value={f.password} onChange={set('password')}
                     autoComplete="new-password" style={{ paddingRight: '44px' }}
                     aria-invalid={!!errors.password} aria-describedby={errors.password ? 'su-password-err' : 'su-password-hint'} />
              <button type="button" onClick={() => setShowPwd(v => !v)} aria-label={showPwd ? 'Hide password' : 'Show password'}
                      style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '6px' }}>
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password
              ? <p id="su-password-err" style={{ fontSize: '12px', color: '#ef4444', marginTop: '5px' }}>{errors.password}</p>
              : <p id="su-password-hint" style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '5px' }}>At least 8 characters, with a letter and a number</p>}
          </div>}
          {field('gstin', 'GSTIN', { optional: true, placeholder: '27AAPFU0939F1ZV', hint: 'You can add or change this later' })}

          {/* Honeypot: hidden from people and screen readers; bots fill it in and get rejected. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
            <label htmlFor="su-website">Website</label>
            <input id="su-website" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} />
          </div>

          <fieldset data-testid="register-start" style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '12px 14px', margin: '0 0 14px' }}>
            <legend style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', padding: '0 4px' }}>How do you want to start?</legend>
            {([['trial', `${trialDays}-day free trial`, 'Try everything, no card needed. Downloading, printing and sending documents come with a plan.'],
               ['pay', 'Subscribe now', `Pay right after your account is made, and use everything from day one. The ${trialDays} free days are kept.`]] as const).map(([v, title, text]) => (
              <label key={v} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '6px 0', cursor: 'pointer' }}>
                <input type="radio" name="start" value={v} checked={start === v} onChange={() => setStart(v)} data-testid={`register-start-${v}`}
                       style={{ marginTop: '3px', width: '16px', height: '16px', flexShrink: 0, accentColor: 'var(--gold)' }} />
                <span>
                  <span style={{ display: 'block', fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>{title}</span>
                  <span style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>{text}</span>
                </span>
              </label>
            ))}
            {start === 'pay' && (
              <div style={{ marginTop: '8px', display: 'grid', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} role="group" aria-label="Plan">
                  {offered.map(p => (
                    <button key={p.code} type="button" aria-pressed={plan === p.code} onClick={() => setPlan(p.code)} data-plan={p.code}
                            className={plan === p.code ? 'btn-primary' : 'btn-secondary'} style={{ flex: '1 1 0', minWidth: '96px', height: '38px', fontSize: '13px' }}>
                      {p.name}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }} role="group" aria-label="Billing">
                  {(['ANNUAL', 'MONTHLY'] as const).map(c => (
                    <button key={c} type="button" aria-pressed={cycle === c} onClick={() => setCycle(c)} data-cycle={c}
                            className={cycle === c ? 'btn-primary' : 'btn-secondary'} style={{ flex: 1, height: '34px', fontSize: '12.5px' }}>
                      {c === 'ANNUAL' ? (chosenPlan && yearlySaving(chosenPlan) > 0 ? `Yearly (save ${yearlySaving(chosenPlan)}%)` : 'Yearly') : 'Monthly'}
                    </button>
                  ))}
                </div>
                {chosenPlan?.perUser && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Users to pay for
                    <input className="input" type="number" inputMode="numeric" min={1} value={users} data-testid="register-users" style={{ width: '90px', height: '34px' }}
                           onChange={e => setUsers(Math.max(1, Number.parseInt(e.target.value || '1', 10) || 1))} />
                  </label>
                )}
                <input className="input" value={discount} maxLength={24} placeholder="Discount code (optional)" aria-label="Discount code" data-testid="register-discount"
                       style={{ height: '36px', fontFamily: 'var(--font-geist-mono), monospace' }}
                       onChange={e => setDiscount(e.target.value.replace(/\s+/g, '').toUpperCase())} />
                <p data-testid="register-price" style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0 }}>
                  {chosenPlan ? `${chosenPlan.users} · ${priceLine(chosenPlan, cycle, users)}` : ''}. Paid by Razorpay — UPI, cards or net banking.
                  {discount && ' The code is checked and taken off when you pay.'}
                </p>
              </div>
            )}
          </fieldset>

          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, cursor: 'pointer' }}>
              <input type="checkbox" checked={accepted} style={{ marginTop: '3px', width: '16px', height: '16px', flexShrink: 0, accentColor: 'var(--gold)' }}
                     onChange={e => { setAccepted(e.target.checked); if (e.target.checked) setErrors(p => ({ ...p, acceptTerms: undefined })) }}
                     aria-invalid={!!errors.acceptTerms} aria-describedby={errors.acceptTerms ? 'su-terms-err' : undefined} />
              <span>
                I agree to the <Link href="/terms" target="_blank" rel="noopener" style={{ color: 'var(--gold)' }}>Terms of Service</Link> and
                have read the <Link href="/privacy" target="_blank" rel="noopener" style={{ color: 'var(--gold)' }}>Privacy Policy</Link>.
              </span>
            </label>
            {errors.acceptTerms && <p id="su-terms-err" style={{ fontSize: '12px', color: '#ef4444', marginTop: '5px' }}>{errors.acceptTerms}</p>}
          </div>

          {serverError && (
            <div role="alert" style={{ fontSize: '13px', color: '#ef4444', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)',
                                       borderRadius: '10px', padding: '10px 12px', marginBottom: '14px' }}>{serverError}</div>
          )}
          <button type="submit" className="btn-primary w-full" style={{ height: '46px', marginTop: '6px' }} disabled={loading}>
            {loading ? 'Creating your account…' : <>{start === 'pay' ? 'Create my account and pay' : 'Create my account'} <ArrowRight size={16} /></>}
          </button>
          {g && (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '10px', lineHeight: 1.5 }}>
              You’ll sign in with Google — no password needed. You can add one later in Settings → Sign-in &amp; security.
            </p>
          )}
        </form>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', textAlign: 'center', marginTop: '18px' }}>
          Already have an account? <Link href={signInHref} style={{ color: 'var(--gold)', fontWeight: 600, textDecoration: 'none' }} data-testid="register-sign-in">Sign in</Link>
        </p>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '8px', lineHeight: 1.5 }}>
          Joining your company&apos;s existing account? Ask your admin to invite you instead.
        </p>
      </div>
    </Shell>
  )
}
