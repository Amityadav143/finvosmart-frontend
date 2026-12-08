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
import PlanGate from '@/components/ui/PlanGate'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { RecurringForm } from '@/components/recurring/RecurringForm'
import { recurringApi } from '@/lib/api/recurring'

export default function EditSchedulePage() {
  return (
    <PermissionGate anyOf={['SUBSCRIPTIONS_ADMIN']} showDenied>
      <PlanGate feature="RECURRING_BILLING"><EditSchedule /></PlanGate>
    </PermissionGate>
  )
}

function EditSchedule() {
  const { id } = useParams<{ id: string }>()
  const q = useQuery({ queryKey: ['recurring-one', id], queryFn: () => recurringApi.get(id) })
  if (q.isError) return <LoadError error={q.error} what="this schedule" onRetry={() => q.refetch()} />
  const s = q.data
  return (
    <div className="space-y-4 max-w-6xl">
      <div>
        <Link href={`/subscriptions/${id}`} className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />{s ? s.scheduleNumber : 'The schedule'}</Link>
        <h1 className="page-title">Edit {s ? s.title : 'schedule'}</h1>
        <p className="page-subtitle">Changes apply from its next invoice; the invoices already made stay as they are</p>
      </div>
      {!s ? <SkeletonCard /> : !s.actions.includes('EDIT')
        ? <div className="card text-sm" role="status">This schedule is {s.statusLabel.toLowerCase()}, so it can’t be changed{s.actions.includes('COPY') ? <> — <Link href={`/subscriptions/new?copy=${s.id}`} className="underline">copy it to a new one</Link></> : ''}.</div>
        : <RecurringForm schedule={s} />}
    </div>
  )
}
