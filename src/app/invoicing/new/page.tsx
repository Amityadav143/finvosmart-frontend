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

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { InvoiceForm, type PresetLine } from '@/components/invoicing/InvoiceForm'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { warrantyApi } from '@/lib/api/warranty'
import { projectsApi } from '@/lib/api/projects'
import { contractsApi } from '@/lib/api/contracts'
import { formatDate } from '@/lib/utils'
import type { InvoiceType } from '@/types'

const TYPES: InvoiceType[] = ['TAX_INVOICE', 'PROFORMA', 'QUOTATION', 'CREDIT_NOTE', 'DEBIT_NOTE', 'DELIVERY_CHALLAN']
const TITLE: Record<string, string> = {
  TAX_INVOICE: 'New invoice', PROFORMA: 'New proforma invoice', QUOTATION: 'New quotation', CREDIT_NOTE: 'New credit note',
  DEBIT_NOTE: 'New debit note', DELIVERY_CHALLAN: 'New delivery challan',
}
/** A record id as it may appear in the address (letters, digits and hyphens). */
const ID_RE = /^[A-Za-z0-9-]{1,64}$/
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const amt = (n: number) => String(Math.round(n * 100) / 100)

/**
 * What a new invoice for a project or contract starts with: its customer, the link, and a line — the milestone billed
 * (what is left of its amount), the approved billable hours between two days at the billing rate, or the contract's
 * instalment. Null while loading; { failed } when it couldn't be read (the invoice is then entered by hand).
 */
function useWorkPreset(params: { get: (key: string) => string | null }) {
  const project = params.get('project'), milestone = params.get('milestone'), contract = params.get('contract')
  const from = params.get('from'), to = params.get('to'), instalment = Number(params.get('instalment') || 0)
  const forProject = !!project && ID_RE.test(project), forContract = !!contract && ID_RE.test(contract)
  const hours = forProject && !!from && !!to && DAY_RE.test(from) && DAY_RE.test(to)
  const p = useQuery({ queryKey: ['project', project], queryFn: () => projectsApi.get(project!), enabled: forProject })
  const t = useQuery({ queryKey: ['billable-time', project, from, to], queryFn: () => projectsApi.billableTime(project!, from!, to!), enabled: hours })
  const c = useQuery({ queryKey: ['contract', contract], queryFn: () => contractsApi.get(contract!), enabled: forContract })
  if (!forProject && !forContract) return { none: true as const }
  if ((forProject && p.isError) || (hours && t.isError) || (forContract && c.isError)) return { failed: true as const }
  if ((forProject && !p.data) || (hours && !t.data) || (forContract && !c.data)) return null
  const lines: PresetLine[] = []
  let customerId: string | undefined, note: string | null = null
  const link = { projectId: p.data?.id ?? null, milestoneId: null as string | null, contractId: c.data?.id ?? p.data?.contractId ?? null }
  if (p.data) {
    customerId = p.data.customerId ?? undefined
    const m = milestone ? p.data.milestones.find(x => x.id === milestone) : undefined
    if (m) {
      link.milestoneId = m.id
      const left = Math.max(0, Number(m.amount ?? 0) - Number(m.billed ?? 0))
      lines.push({ description: `${m.title} — ${p.data.name}`, quantity: '1', unitPrice: m.amount != null ? amt(left) : '' })
      note = `Milestone "${m.title}" of project ${p.data.projectCode}`
    } else if (t.data && Number(t.data.hours) > 0) {
      lines.push({ description: `Services for ${p.data.name}, ${formatDate(t.data.from)} to ${formatDate(t.data.to)}`, quantity: amt(Number(t.data.hours)),
        unit: 'HRS', unitPrice: t.data.rate != null ? amt(Number(t.data.rate)) : '' })
      note = `Approved billable hours on project ${p.data.projectCode}, ${formatDate(t.data.from)} – ${formatDate(t.data.to)}`
    }
  }
  if (c.data) {
    if (!customerId && c.data.partyType === 'CUSTOMER' && c.data.partyId) customerId = c.data.partyId
    const plan = c.data.billing.plan
    const i = instalment > 0 ? plan.find(x => x.no === instalment) : undefined
    if (i && !lines.length) {
      const left = c.data.billing.next?.no === i.no && c.data.billing.nextLeft != null ? Number(c.data.billing.nextLeft) : Number(i.amount)
      lines.push({ description: `${c.data.title} — instalment ${i.no} of ${plan.length} (from ${formatDate(i.due)})`, quantity: '1', unitPrice: amt(left) })
    }
    if (!note) note = `Under contract ${c.data.contractNumber ?? c.data.title}`
  }
  return { customerId, link, lines, note, label: p.data ? `${p.data.name} (${p.data.projectCode})` : c.data ? `${c.data.contractNumber ?? ''} ${c.data.title}`.trim() : '' }
}

function NewInvoice() {
  const params = useSearchParams()
  const t = params.get('type') as InvoiceType | null
  const type = t && TYPES.includes(t) ? t : 'TAX_INVOICE'
  const customer = params.get('customer')
  // a credit note for a customer's warranty claim (approved for credit)
  const claimId = params.get('claim')
  const fromClaim = !!claimId && ID_RE.test(claimId)
  const { data: claim, isLoading: claimLoading, isError: claimError } = useQuery({ queryKey: ['warranty-claim', claimId], queryFn: () => warrantyApi.get(claimId!), enabled: fromClaim })
  // an invoice for a project (a milestone, hours of work) or a contract (an instalment)
  const preset = useWorkPreset(params)
  const work = preset && !('none' in preset) && !('failed' in preset) ? preset : null
  const customerId = claim?.customerId ?? work?.customerId ?? (customer && ID_RE.test(customer) ? customer : undefined)
  return (
    <div className="space-y-4">
      <div>
        <Link href={type === 'QUOTATION' ? '/quotations' : '/invoicing'} className="text-sm inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
          <ArrowLeft size={14} />{type === 'QUOTATION' ? 'Quotations' : 'Invoices'}
        </Link>
        <h1 className="page-title mt-1">{TITLE[type]}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
          {claim ? `For warranty claim ${claim.number} of ${claim.partyName}: the goods at what they paid. Saved as a draft first; issuing it resolves the claim.`
            : claimError ? 'That warranty claim couldn’t be opened — enter the credit note by hand.'
            : work ? `For ${work.label}. Saved as a draft first; it counts toward what has been billed once issued.`
            : preset && 'failed' in preset ? 'That project or contract couldn’t be opened — enter the invoice by hand.'
            : 'Saved as a draft first. GST is worked out from the place of supply; totals match the PDF to the paisa.'}</p>
      </div>
      {(fromClaim && claimLoading) || preset === null ? <SkeletonCard lines={6} />
        : <InvoiceForm defaultType={claim ? 'CREDIT_NOTE' : type} defaultCustomerId={customerId}
            fromClaim={claim && claim.kind === 'CUSTOMER' ? claim : null}
            link={work?.link ?? null} presetLines={work?.lines ?? null} presetNotes={work?.note ?? null} />}
    </div>
  )
}

export default function NewInvoicePage() {
  return <Suspense fallback={null}><NewInvoice /></Suspense>
}
