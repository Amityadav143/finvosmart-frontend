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
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ClaimForm } from '@/components/expenses/ClaimForm'
import { expensesApi } from '@/lib/api/expenses'

export default function EditClaimPage() {
  return (
    <PermissionGate anyOf={['EXPENSE_SUBMIT', 'EXPENSE_ADMIN']} showDenied><EditClaim /></PermissionGate>
  )
}

function EditClaim() {
  const { id } = useParams<{ id: string }>()
  const q = useQuery({ queryKey: ['claim', id], queryFn: () => expensesApi.get(id) })
  if (q.isError) return <LoadError error={q.error} what="this claim" onRetry={() => q.refetch()} />
  const c = q.data
  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <Link href={`/expense-claims/${id}`} className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />{c ? c.claimNumber : 'The claim'}</Link>
        <h1 className="page-title">Edit {c ? c.title : 'claim'}</h1>
        {c?.status === 'SENT_BACK' && c.decisionNote && <p className="page-subtitle" data-testid="claim-edit-reason">Sent back: {c.decisionNote}</p>}
      </div>
      {!c ? <SkeletonCard /> : !c.actions.includes('EDIT')
        ? <div className="card text-sm" role="status">This claim is {c.statusLabel.toLowerCase()}, so it can’t be changed{c.actions.includes('WITHDRAW') ? ' — withdraw it first' : ''}.</div>
        : <ClaimForm claim={c} />}
    </div>
  )
}
