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

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import { checkoutHref } from '@/lib/billing/plans'
import { useSignedInHere } from '@/lib/auth/signedIn'

/**
 * A plan card's buttons on the pricing page. For visitors: the free trial (sign-up with the plan chosen) and "or
 * subscribe now". For someone already signed in — a trial company back on the pricing page, from a reminder say — the
 * sign-up form is the wrong page (it makes a second company, or refuses their email): the buttons subscribe instead,
 * opening Razorpay for the plan on their Subscription page (billed yearly or monthly, as the price switch shows).
 */
export function PlanActions({ code, cta, featured = false }: { code: string; cta: string; featured?: boolean }) {
  const me = useSignedInHere()
  const trial = `/register?plan=${code.toLowerCase()}`
  const button: CSSProperties = {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
    padding: '13px', borderRadius: '10px', textDecoration: 'none',
    fontWeight: 600, fontSize: '15px', transition: 'opacity 0.2s',
    background: featured ? 'var(--btn-primary-bg)' : 'var(--bg-surface)',
    color: featured ? 'var(--text-on-gold)' : 'var(--text-primary)',
    border: featured ? 'none' : '1px solid var(--border-strong)',
  }
  const under: CSSProperties = { textAlign: 'center', fontSize: '13px', margin: '10px 0 0' }
  const plan = code.toUpperCase()

  if (me) return (
    <div data-plan-actions="signed-in">
      {/* the price switch hides one of the two (globals.css: .price-annual / .price-monthly) */}
      <div className="price-annual">
        <Link href={checkoutHref(plan, 'ANNUAL')} style={button} data-plan-subscribe="ANNUAL">Subscribe — billed yearly <ArrowRight size={15} /></Link>
      </div>
      <div className="price-monthly">
        <Link href={checkoutHref(plan, 'MONTHLY')} style={button} data-plan-subscribe="MONTHLY">Subscribe — billed monthly <ArrowRight size={15} /></Link>
      </div>
      <p style={{ ...under, color: 'var(--text-muted)' }}>
        Signed in{me.companyName ? ` to ${me.companyName}` : ''}: you pay on your <Link href="/settings/subscription" className="text-link">Subscription page</Link>, with Razorpay.
      </p>
    </div>
  )

  return (
    <div data-plan-actions="visitor">
      <Link href={trial} style={button}>{cta} <ArrowRight size={15} /></Link>
      <p style={under}>
        <span className="price-annual"><Link href={`${trial}&cycle=annual&start=pay`} className="text-link">or subscribe now, billed yearly</Link></span>
        <span className="price-monthly"><Link href={`${trial}&cycle=monthly&start=pay`} className="text-link">or subscribe now, billed monthly</Link></span>
      </p>
    </div>
  )
}
