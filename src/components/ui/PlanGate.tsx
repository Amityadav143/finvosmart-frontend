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
import { useQuery } from '@tanstack/react-query'
import { Lock } from 'lucide-react'
import { billingApi, type PlanFeature } from '@/lib/api/billing'
import { FEATURE_FROM, PLAN_FEATURES, usePlanFeature } from '@/lib/hooks/useSubscription'
import { usersLine } from '@/lib/billing/plans'

/** "Starter", "Starter and Growth", "Starter, Growth and Enterprise". */
const names = (n: string[]) => n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`

/**
 * A page of a plan feature (payroll and HR, projects, the online store, warranty claims; WhatsApp, the GSTR-2B credit
 * check, bank reconciliation, the TDS register, recurring invoices): on a plan that includes it the page itself; on one
 * that doesn't, what the feature does and which plans have it — from the plans on offer (the console keeps them), the
 * built-in ones when they can't be had — instead of a page whose every request the server would refuse (402,
 * PLAN_UPGRADE). The page's own requests start only once it is shown.
 */
export default function PlanGate({ feature, children }: { feature: PlanFeature; children: React.ReactNode }) {
  const { allowed, loading, tierName } = usePlanFeature(feature)
  const offers = useQuery({ queryKey: ['public-plans'], queryFn: billingApi.publicPlans, staleTime: 10 * 60_000, retry: 1, enabled: !loading && !allowed })
  if (loading) return <div className="p-4 md:p-6"><div className="card h-40 animate-pulse" aria-busy="true" /></div>
  if (allowed) return <>{children}</>
  const info = PLAN_FEATURES[feature]
  // the plans on offer with it, in the server's order; the first bought online is the one to move to
  const known = (offers.data?.plans ?? []).filter(p => Array.isArray(p.features))
  const withIt = known.filter(p => p.features!.includes(feature))
  const move = withIt.find(p => p.selfServe) ?? withIt[0]
  const plan = move?.name ?? FEATURE_FROM[feature]
  const room = move ? usersLine(move) : null
  return (
    <div className="p-4 md:p-6 max-w-3xl" data-testid="plan-gate" data-feature={feature} data-plan={move?.code ?? plan.toUpperCase()}>
      <div className="card space-y-3" style={{ borderColor: 'var(--gold)', background: 'rgba(201, 162, 39, 0.07)' }}>
        <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--gold)' }}><Lock size={16} />On the {plan} plan</p>
        <h1 className="text-2xl font-semibold">{info.title}</h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{info.what}</p>
        <p className="text-sm" data-testid="plan-gate-why">
          {withIt.length > 0 ? <>It is part of the {names(withIt.map(p => p.name))} plan{withIt.length > 1 ? 's' : ''}</> : <>It comes with the {plan} plan</>}
          {tierName ? `, and your company is on ${tierName}` : ''}. Moving to {plan} keeps everything you have and adds it
          {room ? <>, with {room.charAt(0).toLowerCase() + room.slice(1)}</> : null}.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href="/settings/subscription" className="btn-primary h-10" data-testid="plan-gate-upgrade">See the plans</Link>
          <Link href="/setup-help" className="btn-secondary h-10">Ask us about it</Link>
        </div>
      </div>
    </div>
  )
}
