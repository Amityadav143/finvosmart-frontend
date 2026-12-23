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

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { invoicingApi } from '@/lib/api/invoicing'
import { InvoiceForm } from '@/components/invoicing/InvoiceForm'
import { DOC_LABEL } from '@/lib/money'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { LoadError } from '@/components/ui/LoadError'

export default function EditInvoicePage() {
  const { id } = useParams<{ id: string }>()
  const { data: invoice, isLoading, isError, error: loadError, refetch: reloadList } = useQuery({ queryKey: ['invoice', id], queryFn: () => invoicingApi.get(id) })
  const issued = !!invoice && invoice.status !== 'DRAFT'
  const kind = invoice ? (DOC_LABEL[invoice.invoiceType] ?? 'document').toLowerCase() : 'document'
  return (
    <div className="space-y-4">
      <div>
        <Link href={`/invoicing/${id}`} className="text-sm inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft size={14} />Back to the {invoice ? kind : 'document'}</Link>
        <h1 className="page-title mt-1">{issued ? `Change ${kind}` : 'Edit draft'} {invoice?.invoiceNumber ?? ''}</h1>
      </div>
      {isLoading && <SkeletonCard lines={6} />}
      {isError && <LoadError error={loadError} what="This invoice" onRetry={() => reloadList()} />}
      {/* an issued document: for those the company allows (Settings → Editing issued documents); the server says why not */}
      {invoice && issued && invoice.editBlocked && (
        <div className="card text-sm" data-testid="issued-edit-blocked">{invoice.editBlocked}</div>
      )}
      {invoice && issued && !invoice.editBlocked && (
        <div className="card text-sm space-y-1" style={{ borderColor: 'var(--gold)' }} data-testid="issued-edit-notice">
          <p className="font-medium">You’re changing an issued {kind}.</p>
          <p style={{ color: 'var(--text-secondary)' }}>
            When you save, what follows from it is brought in line — the books (its entry is reversed on its own date and posted again),
            stock (by the difference) and what’s been received. The change is kept on the {kind} with who made it and why. Its kind,
            number and financial year stay.
          </p>
        </div>
      )}
      {invoice && (!issued || !invoice.editBlocked) && <InvoiceForm invoice={invoice} />}
    </div>
  )
}
