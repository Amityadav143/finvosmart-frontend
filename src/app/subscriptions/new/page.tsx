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

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import PlanGate from '@/components/ui/PlanGate'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { RecurringForm, type RecurringStart } from '@/components/recurring/RecurringForm'
import { invoicingApi } from '@/lib/api/invoicing'
import { recurringApi } from '@/lib/api/recurring'
import { plusMonths } from '@/lib/recurring'
import { todayIST } from '@/lib/money'
import type { Invoice } from '@/types'
import type { RecurringDetail } from '@/types/recurring'

/** A record id as it may appear in the address (letters, digits and hyphens). */
const ID_RE = /^[A-Za-z0-9-]{1,64}$/

export default function NewSchedulePage() {
  return (
    <PermissionGate anyOf={['SUBSCRIPTIONS_ADMIN']} showDenied>
      <PlanGate feature="RECURRING_BILLING">
        <Suspense fallback={<SkeletonCard />}><NewSchedule /></Suspense>
      </PlanGate>
    </PermissionGate>
  )
}

/** An invoice repeated: its customer and lines, the first new one a month after it (or today, if that has passed). */
function fromInvoice(inv: Invoice): RecurringStart {
  const today = todayIST()
  const next = inv.invoiceDate ? plusMonths(inv.invoiceDate, 1) : today
  const first = inv.lineItems?.[0]?.description
  return {
    title: `${first ? first.slice(0, 120) : 'Invoice'} — ${inv.customerName}`.slice(0, 200),
    customer: { id: inv.customerId, name: inv.customerName, gstin: inv.customerGstin ?? undefined },
    frequency: 'MONTHLY', every: 1, startDate: next > today ? next : today,
    invoice: {
      customerId: inv.customerId, placeOfSupply: inv.placeOfSupply ?? null, reverseCharge: !!inv.reverseCharge,
      lineItems: (inv.lineItems ?? []).map(l => ({ itemId: l.itemId ?? null, description: l.description, longDescription: l.longDescription ?? null,
        hsnSacCode: l.hsnSacCode ?? null, quantity: l.quantity,
        unit: l.unit ?? null, unitPrice: l.unitPrice, discountPct: l.discountPct ?? 0, gstRate: l.gstRate ?? 0 })),
      paymentTerms: inv.paymentTerms ?? null, notes: inv.notes ?? null, terms: inv.terms ?? null,
      discountAmount: inv.discountAmount && Number(inv.discountAmount) > 0 && !inv.lineItems?.some(l => Number(l.discountPct) > 0) ? inv.discountAmount : null,
      customerPoNumber: inv.customerPoNumber ?? null, workOrderNumber: inv.workOrderNumber ?? null, contractNumber: inv.contractNumber ?? null,
      additionalReference: inv.additionalReference ?? null, projectId: inv.projectId ?? null, contractId: inv.contractId ?? null,
    },
  }
}

/** A schedule copied: the same invoice and timing, its first day its next one (or today). */
function fromSchedule(s: RecurringDetail): RecurringStart {
  const today = todayIST()
  return {
    title: `${s.title} (copy)`.slice(0, 200), customer: { id: s.customerId, name: s.customerName, email: s.customerEmail ?? undefined },
    frequency: s.frequency, every: s.every, startDate: s.nextDate && s.nextDate > today ? s.nextDate : today,
    endDate: s.endDate && s.endDate >= today ? s.endDate : null, maxInvoices: s.maxInvoices ?? null, mode: s.mode, emailTo: s.emailTo ?? null,
    invoice: s.invoice,
  }
}

function NewSchedule() {
  const params = useSearchParams()
  const from = params.get('from'), copy = params.get('copy')
  const okFrom = !!from && ID_RE.test(from), okCopy = !!copy && ID_RE.test(copy)
  const inv = useQuery({ queryKey: ['invoice', from], queryFn: () => invoicingApi.get(from!), enabled: okFrom })
  const sch = useQuery({ queryKey: ['recurring-one', copy], queryFn: () => recurringApi.get(copy!), enabled: okCopy })
  const loading = (okFrom && inv.isLoading) || (okCopy && sch.isLoading)
  const start = okFrom && inv.data ? fromInvoice(inv.data) : okCopy && sch.data ? fromSchedule(sch.data) : null
  const failed = (okFrom && inv.isError) || (okCopy && sch.isError)
  return (
    <div className="space-y-4 max-w-6xl">
      <div>
        <Link href="/subscriptions" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />Recurring invoices</Link>
        <h1 className="page-title">New recurring schedule</h1>
        <p className="page-subtitle">{okFrom && inv.data ? `The invoice ${inv.data.invoiceNumber}, repeated` : okCopy && sch.data ? `A copy of ${sch.data.scheduleNumber}` : 'The invoice once, and the days it is made on'}</p>
      </div>
      {failed && <div className="card text-sm" role="alert">That {okFrom ? 'invoice' : 'schedule'} couldn’t be read, so the schedule starts empty.</div>}
      {loading ? <SkeletonCard /> : <RecurringForm key={start ? 'start' : 'blank'} start={start} />}
    </div>
  )
}
