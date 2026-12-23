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

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePlanFeature } from '@/lib/hooks/useSubscription'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ArrowLeft, Ban, Bell, Copy, CopyPlus, Download, ExternalLink, FileCheck2, Hash, IndianRupee, Mail, Package, Pencil, ReceiptText, Repeat, Send, ShieldPlus, Undo2 } from 'lucide-react'
import { invoicingApi, type InvoiceInput, type PaymentInput, type SendInput } from '@/lib/api/invoicing'
import { crmApi } from '@/lib/api/crm'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/Badge'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { Notice } from '@/components/invoicing/InvoiceForm'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { formatDate, apiError } from '@/lib/utils'
import { DOC_LABEL, PAYMENT_MODES, inr, statusLabel, todayIST } from '@/lib/money'
import { RevisionList } from '@/components/docedit/RevisionList'
import { AddressText } from '@/components/ui/AddressFields'
import { fromText } from '@/lib/address'
import type { CreditDoc, CreditUse, Invoice, InvoicePaymentRecord } from '@/types'
import { DocumentReview } from '@/components/ca/DocumentReview'
import { PdfViewer } from '@/components/pdf/PdfViewer'
import { numberProblem, otherYearIn } from '@/lib/numbering'
import { documentsAllowed, useDocumentsGate } from '@/lib/billing/documentsGate'
import { LoadError } from '@/components/ui/LoadError'
import { listOf } from '@/lib/salesDocs'
import { gstByRate, sgstName } from '@/lib/invoiceMath'

const errText = (e: any, fallback: string) => apiError(e, fallback)

/**
 * A new draft with the same customer, lines (and their links to items) and terms, dated today; a
 * fresh number is given on saving. (A quotation, proforma or challan becomes an invoice on the
 * server instead — see "Convert to invoice" — so the two stay linked.)
 */
function duplicateInvoice(src: Invoice): Promise<Invoice> {
  const lineDiscounts = (src.lineItems ?? []).some(l => Number(l.discountPct) > 0)
  const body: InvoiceInput = {
    invoiceType: src.invoiceType, invoiceDate: todayIST(), dueDate: null, customerId: src.customerId,
    customerName: src.customerName, customerGstin: src.customerGstin,
    // the same addresses, in parts (older documents: as their text)
    ...(src.billing ? { billing: src.billing } : { billingAddress: src.billingAddress }),
    shipSameAsBilling: src.shipSameAsBilling ?? !src.shippingAddress,
    ...(src.shipping ? { shipping: src.shipping } : src.shippingAddress ? { shippingAddress: src.shippingAddress } : {}),
    placeOfSupply: src.placeOfSupply, reverseCharge: !!src.reverseCharge,
    lineItems: (src.lineItems ?? []).map(l => ({ itemId: l.itemId ?? undefined, description: l.description, longDescription: l.longDescription ?? null,
      hsnSacCode: l.hsnSacCode, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, discountPct: l.discountPct ?? 0, gstRate: l.gstRate })),
    paymentTerms: src.paymentTerms, notes: src.notes, terms: src.terms,
    discountAmount: !lineDiscounts && Number(src.discountAmount) > 0 ? src.discountAmount : null,
    roundOff: Number(src.totalAmount) % 1 === 0,
    customerPoNumber: src.customerPoNumber, additionalReference: src.additionalReference,
  }
  return invoicingApi.create(body)
}
const CONVERTIBLE = ['QUOTATION', 'PROFORMA', 'DELIVERY_CHALLAN']
const when = (iso?: string) => iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''
const PAYABLE = ['TAX_INVOICE', 'DEBIT_NOTE', 'OPENING_BALANCE']

function InvoiceDetail() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const search = useSearchParams()
  const qc = useQueryClient()
  const { can, canAny } = usePermissions()
  const recurring = usePlanFeature('RECURRING_BILLING')     // a Growth feature: "Repeat on a schedule" only where the plan has it
  const [modal, setModal] = useState<'send' | 'pay' | 'cancel' | 'credit' | 'refund' | 'number' | null>(null)
  const [voiding, setVoiding] = useState<InvoicePaymentRecord | null>(null)
  const [removing, setRemoving] = useState<CreditUse | null>(null)
  const [pdf, setPdf] = useState<Blob | null>(null)
  const [pdfFailed, setPdfFailed] = useState(false)

  const { data: inv, isLoading, isError, error: loadError, refetch: reloadList } = useQuery({ queryKey: ['invoice', id], queryFn: () => invoicingApi.get(id) })
  const { data: payments = [] } = useQuery({ queryKey: ['invoice-payments', id], queryFn: () => invoicingApi.payments(id), enabled: !!inv && inv.status !== 'DRAFT' })
  // credit notes settling invoices: used on this invoice, or (for a credit note) where it was used — and what is left to settle with
  const { data: credits } = useQuery({
    queryKey: ['invoice-credits', id], queryFn: () => invoicingApi.credits(id),
    enabled: !!inv && !['DRAFT', 'CANCELLED'].includes(inv.status) && [...PAYABLE, 'CREDIT_NOTE'].includes(inv.invoiceType),
  })

  // the PDF exactly as the customer gets it (refreshes when the invoice changes), drawn on the page by pdf.js
  useEffect(() => {
    if (!inv) return
    let cancelled = false
    setPdfFailed(false)
    invoicingApi.pdf(inv.id).then(blob => { if (!cancelled) setPdf(blob) }).catch(() => { if (!cancelled) { setPdf(null); setPdfFailed(true) } })
    return () => { cancelled = true }
  }, [inv?.id, inv?.status, inv?.outstanding, inv?.totalAmount]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (search.get('send') === '1' && inv && documentsAllowed()) setModal('send') }, [search, inv])

  const refresh = (updated?: Invoice) => {
    if (updated) qc.setQueryData(['invoice', id], updated)
    qc.invalidateQueries({ queryKey: ['invoice', id] })
    qc.invalidateQueries({ queryKey: ['invoice-payments', id] })
    qc.invalidateQueries({ queryKey: ['invoice-credits'] })        // the other document of a use changed too
    qc.invalidateQueries({ queryKey: ['invoice'] })
    qc.invalidateQueries({ queryKey: ['invoices'] })
    qc.invalidateQueries({ queryKey: ['inv-stats'] })
  }

  const issue = useMutation({ mutationFn: () => invoicingApi.issue(id), onSuccess: i => { refresh(i); toast.success(`${i.invoiceNumber} issued`) }, onError: (e: any) => toast.error(errText(e, 'Could not issue the invoice')) })
  const remind = useMutation({ mutationFn: () => invoicingApi.remind(id), onSuccess: r => { refresh(); toast.success(`Reminder emailed to ${r.emailedTo}`) }, onError: (e: any) => toast.error(errText(e, 'Could not send the reminder')) })
  const duplicate = useMutation({
    mutationFn: () => duplicateInvoice(inv!),
    onSuccess: copy => { qc.invalidateQueries({ queryKey: ['invoices'] }); toast.success(`Copied as draft ${copy.invoiceNumber}`); router.push(`/invoicing/${copy.id}/edit`) },
    onError: (e: any) => toast.error(errText(e, 'The invoice could not be copied')),
  })
  const convert = useMutation({
    mutationFn: () => invoicingApi.convert(id),
    onSuccess: made => { qc.invalidateQueries({ queryKey: ['invoices'] }); qc.invalidateQueries({ queryKey: ['quotations'] }); qc.invalidateQueries({ queryKey: ['invoice', id] }); toast.success(`Invoice ${made.invoiceNumber} drafted from ${inv!.invoiceNumber} — check it and issue`); router.push(`/invoicing/${made.id}/edit`) },
    onError: (e: any) => { qc.invalidateQueries({ queryKey: ['invoice', id] }); toast.error(errText(e, 'The invoice could not be drafted')) },
  })
  const rzp = useMutation({ mutationFn: () => invoicingApi.paymentLink(id), onSuccess: url => { navigator.clipboard?.writeText(url).catch(() => {}); toast.success('Card / net-banking link copied'); window.open(url, '_blank', 'noopener') }, onError: (e: any) => toast.error(errText(e, 'Could not create the payment link')) })

  // without a plan, no links go to customers (the server keeps them closed too): the card says so instead
  const linksLocked = useDocumentsGate(g => g.locked)

  if (isLoading) return <SkeletonCard lines={8} />
  if (isError || !inv) return <LoadError error={loadError} what="This invoice" onRetry={() => reloadList()} />

  const issued = !['DRAFT', 'CANCELLED'].includes(inv.status)
  const opening = inv.invoiceType === 'OPENING_BALANCE'
  // What this document did to stock (only tax invoices and credit notes with lines linked to items move it).
  const linked = (inv.lineItems ?? []).filter(l => l.itemId).length
  const credit = inv.invoiceType === 'CREDIT_NOTE'
  const stockNote = !inv.movesStock || linked === 0 || !['TAX_INVOICE', 'CREDIT_NOTE'].includes(inv.invoiceType) ? null
    : inv.status === 'DRAFT' ? `Issuing it ${credit ? 'puts' : 'takes'} ${linked} item${linked === 1 ? '' : 's'} ${credit ? 'back into' : 'out of'} stock`
    : inv.status === 'CANCELLED' ? 'Cancelled — its stock movements were reversed'
    : `${linked} item${linked === 1 ? '' : 's'} ${credit ? 'put back into' : 'taken out of'} stock`
  const payable = PAYABLE.includes(inv.invoiceType) && issued && Number(inv.outstanding) > 0
  const active = payments.filter(p => !p.voided)
  const uses = credits?.uses ?? []
  const usesStanding = uses.filter(u => !u.voided)
  const creditUsed = usesStanding.reduce((t, u) => t + Number(u.amount), 0)
  const refunded = credit ? active.reduce((t, p) => t + Number(p.amount), 0) : 0
  const creditLeft = credit && issued && Number(inv.outstanding) > 0
  const settleWith = credits?.available ?? []
  // a draft's number by those who edit drafts; an issued one's by those who may cancel invoices or edit the books — not a
  // cancelled one, or one with an e-invoice made for its number (the server checks the same, and a locked period)
  const realIrn = !!inv.irn && !/^mock/i.test(inv.irn)
  const renumberable = inv.status !== 'CANCELLED' && !realIrn
    && (inv.status === 'DRAFT' ? can('INVOICE_EDIT') : canAny('INVOICE_DELETE', 'FINANCE_EDIT'))
  const download = async () => {
    if (!documentsAllowed()) return                     // downloads come with a plan: the dialog says so
    try {
      const blob = await invoicingApi.pdf(inv.id, true)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = `${inv.invoiceNumber.replace(/[^A-Za-z0-9-]/g, '_')}.pdf`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) { toast.error(apiError(e, 'The PDF could not be downloaded')) }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href={listOf(inv.invoiceType).href} className="text-sm inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }} data-testid="back-to-list">
            <ArrowLeft size={14} />{listOf(inv.invoiceType).title}</Link>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            <h1 className="page-title font-mono">{inv.invoiceNumber}</h1>
            <StatusBadge status={inv.status} label={statusLabel(inv)} />
            {renumberable && (
              <button className="btn-ghost h-8 text-xs" onClick={() => setModal('number')} data-testid="invoice-change-number"
                      title="Give this document another number — to keep the serial numbers in order">
                <Hash size={13} />Change number</button>
            )}
          </div>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {DOC_LABEL[inv.invoiceType]} · {inv.customerName} · {formatDate(inv.invoiceDate)}{inv.dueDate && !credit ? ` · due ${formatDate(inv.dueDate)}` : ''}
            {inv.customerId && <> · <Link href={`/statements/customer/${inv.customerId}`} style={{ color: 'var(--gold)' }}>customer statement</Link></>}
            {inv.sourceId && inv.sourceNumber && <> · made from {DOC_LABEL[inv.sourceType ?? 'QUOTATION']?.toLowerCase() ?? 'document'} <Link href={`/invoicing/${inv.sourceId}`} style={{ color: 'var(--gold)' }}>{inv.sourceNumber}</Link></>}
          </p>
          {inv.status !== 'CANCELLED' && <div className="mt-2"><DocumentReview type="INVOICE" id={String(id)} /></div>}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button className="btn-secondary h-9" onClick={download}><Download size={15} />PDF</button>
          {inv.acceptedAt && !inv.convertedToId && inv.status !== 'CANCELLED' && (
        <Notice tone="blue">Accepted by <strong>{inv.acceptedBy}</strong> from the quotation link on {when(inv.acceptedAt)}.{can('INVOICE_CREATE') ? ' Convert it to an invoice when you’re ready.' : ''}</Notice>
      )}
      {CONVERTIBLE.includes(inv.invoiceType) && inv.convertedToId && (
            <Link className="btn-primary h-9" href={`/invoicing/${inv.convertedToId}`}><FileCheck2 size={15} />Open invoice {inv.convertedToNumber}</Link>
          )}
          {can('INVOICE_CREATE') && CONVERTIBLE.includes(inv.invoiceType) && !inv.convertedToId && inv.status !== 'CANCELLED' && (
            <button className="btn-primary h-9" disabled={convert.isPending} onClick={() => convert.mutate()} title="A tax invoice draft with the same customer and lines, linked to this document">
              <FileCheck2 size={15} />{convert.isPending ? 'Drafting…' : 'Convert to invoice'}
            </button>
          )}
          {can('INVOICE_CREATE') && !opening && (
            <button className="btn-secondary h-9" disabled={duplicate.isPending} onClick={() => duplicate.mutate()} title="A new draft with the same customer and lines, dated today">
              <CopyPlus size={15} />{duplicate.isPending ? 'Copying…' : 'Duplicate'}
            </button>
          )}
          {inv.invoiceType === 'TAX_INVOICE' && inv.status !== 'CANCELLED' && !inv.recurringInvoiceId && can('INVOICE_CREATE') && can('SUBSCRIPTIONS_ADMIN') && recurring.allowed && (
            <Link className="btn-secondary h-9" href={`/subscriptions/new?from=${inv.id}`} data-testid="invoice-repeat" title="A recurring schedule that raises this invoice again on its days">
              <Repeat size={15} />Repeat on a schedule</Link>
          )}
          {inv.status === 'DRAFT' && can('INVOICE_EDIT') && <button className="btn-secondary h-9" onClick={() => router.push(`/invoicing/${id}/edit`)}><Pencil size={15} />Edit</button>}
          {/* an issued document: changed by those the company allows (Settings → Editing issued documents); others are told why not */}
          {inv.status !== 'DRAFT' && inv.status !== 'CANCELLED' && can('INVOICE_EDIT') && (
            <button className="btn-secondary h-9" data-testid="inv-edit-issued" data-blocked={inv.editBlocked ? 'yes' : 'no'}
              title={inv.editBlocked ?? `Change this ${(DOC_LABEL[inv.invoiceType] ?? 'document').toLowerCase()} — the books, stock and payments follow`}
              onClick={() => inv.editBlocked ? toast(inv.editBlocked, { icon: '🔒', duration: 7000 }) : router.push(`/invoicing/${id}/edit`)}>
              <Pencil size={15} />Edit
            </button>
          )}
          {inv.status === 'DRAFT' && canAny('INVOICE_SEND', 'INVOICE_EDIT') && (
            <button className="btn-secondary h-9" disabled={issue.isPending} onClick={() => issue.mutate()} title="Issue without sending (e.g. handed over in person)">
              <FileCheck2 size={15} />{issue.isPending ? 'Issuing…' : 'Mark as issued'}
            </button>
          )}
          {inv.status !== 'CANCELLED' && can('INVOICE_SEND') && (
            <button className="btn-secondary h-9" onClick={() => { if (documentsAllowed()) setModal('send') }} data-testid="invoice-send"><Send size={15} />{inv.status === 'DRAFT' ? 'Issue and send' : 'Send'}</button>
          )}
          {payable && canAny('INVOICE_EDIT', 'FINANCE_CREATE') && (
            <button className="btn-primary h-9" onClick={() => setModal('pay')}><IndianRupee size={15} />Record payment</button>
          )}
          {payable && settleWith.length > 0 && canAny('INVOICE_EDIT', 'FINANCE_CREATE') && (
            <button className="btn-secondary h-9" onClick={() => setModal('credit')} data-testid="invoice-use-credit"
                    title="Settle with a credit note given to this customer — no money moves">
              <ReceiptText size={15} />Use a credit note</button>
          )}
          {creditLeft && settleWith.length > 0 && canAny('INVOICE_EDIT', 'FINANCE_CREATE') && (
            <button className="btn-primary h-9" onClick={() => setModal('credit')} data-testid="credit-use-on-invoice"
                    title="Settle one of this customer's invoices with the credit left">
              <ReceiptText size={15} />Use on an invoice</button>
          )}
          {creditLeft && canAny('INVOICE_EDIT', 'FINANCE_CREATE') && (
            <button className="btn-secondary h-9" onClick={() => setModal('refund')} data-testid="credit-refund"
                    title="The credit, or part of it, paid back to the customer">
              <Undo2 size={15} />Record a refund</button>
          )}
          {inv.invoiceType === 'TAX_INVOICE' && inv.status !== 'DRAFT' && inv.status !== 'CANCELLED' && can('WARRANTY_CLAIMS') && (
            <Link className="btn-secondary h-9" href={`/warranty/new?invoice=${inv.id}`} data-testid="invoice-claim-warranty"><ShieldPlus size={15} />Warranty claim</Link>
          )}
        </div>
      </div>

      {inv.warning && <Notice tone="amber">{inv.warning}</Notice>}
      {inv.recurringInvoiceId && (
        <p className="text-sm" data-testid="invoice-recurring">
          <Repeat size={14} className="inline -mt-0.5 mr-1" aria-hidden />Raised by recurring schedule {canAny('SUBSCRIPTIONS_VIEW', 'SUBSCRIPTIONS_ADMIN')
            ? <Link href={`/subscriptions/${inv.recurringInvoiceId}`} className="underline font-semibold">{inv.recurringNumber}{inv.recurringTitle ? ` · ${inv.recurringTitle}` : ''}</Link>
            : <b>{inv.recurringNumber}{inv.recurringTitle ? ` · ${inv.recurringTitle}` : ''}</b>}
        </p>
      )}
      {(inv.projectId || inv.contractId) && (
        <p className="text-sm" data-testid="invoice-work">
          {inv.projectId && <>For project {canAny('PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_EDIT', 'PROJECT_MANAGE')
            ? <Link href={`/projects/${inv.projectId}`} className="underline font-semibold">{inv.projectName ?? inv.projectCode}</Link> : <b>{inv.projectName ?? inv.projectCode}</b>}
            {inv.projectMilestoneTitle ? ` — milestone “${inv.projectMilestoneTitle}”` : ''}</>}
          {inv.projectId && inv.contractId && ' · '}
          {inv.contractId && <>Under contract {canAny('CONTRACT_VIEW', 'CONTRACT_MANAGE', 'SETTINGS_COMPANY', 'FINANCE_VIEW', 'PROCUREMENT_VIEW')
            ? <Link href={`/contracts/${inv.contractId}`} className="underline font-semibold">{inv.linkedContractNumber ?? inv.linkedContractTitle}</Link>
            : <b>{inv.linkedContractNumber ?? inv.linkedContractTitle}</b>}</>}
        </p>
      )}
      {inv.warrantyClaimId && <Notice tone="blue">For warranty claim {can('WARRANTY_CLAIMS')
        ? <Link href={`/warranty/${inv.warrantyClaimId}`} className="underline font-semibold">{inv.warrantyClaimNumber}</Link> : <b>{inv.warrantyClaimNumber}</b>}
        {inv.status === 'DRAFT' ? ': issuing it resolves the claim.' : '.'} It moves no stock.</Notice>}
      {inv.status === 'CANCELLED' && <Notice tone="red">Cancelled{inv.cancelledAt ? ` on ${when(inv.cancelledAt)}` : ''}{inv.cancelReason ? ` — ${inv.cancelReason}` : ''}. {opening ? 'The opening balance has been taken out of the books.' : 'The sale has been reversed in the books.'}</Notice>}
      {opening && inv.status !== 'CANCELLED' && <Notice tone="blue">An invoice from before you started using Finvosmart, carried over unpaid. It is in your books as an opening balance — not a sale, no GST — and is collected here like any invoice. Automatic reminders aren't sent for it; email one when you choose.</Notice>}
      {inv.status === 'DRAFT' && <Notice tone="blue">This is a draft: it isn't in your books and the customer can't see it yet. Issue it or send it when ready.</Notice>}
      {CONVERTIBLE.includes(inv.invoiceType) && inv.convertedToId && (
        <Notice tone="blue">Invoiced as <Link href={`/invoicing/${inv.convertedToId}`} className="underline font-semibold">{inv.convertedToNumber}</Link>{inv.convertedToStatus === 'DRAFT' ? ' (still a draft — issue it when ready)' : ''}.</Notice>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 card p-0 overflow-hidden" style={{ minHeight: 560 }}>
          {pdfFailed ? (
            <div className="p-6 text-sm" role="alert" style={{ color: 'var(--text-muted)' }}>The PDF could not be prepared — try Download, or reload the page.</div>
          ) : (
            <div className="p-3 overflow-auto" style={{ background: 'var(--bg-subtle, #eef0f4)', maxHeight: 'min(85vh, 1100px)' }}>
              <PdfViewer data={pdf} title={`${inv.invoiceNumber} PDF`} testId="invoice-pdf" maxWidth={860} />
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="card space-y-2 text-sm">
            <Line label="Total" value={inr(inv.totalAmount)} strong />
            {issued && credit && <>
              <Line label="Used on invoices" value={inr(creditUsed)} testId="credit-used" />
              {refunded > 0 && <Line label="Refunded" value={inr(refunded)} testId="credit-refunded" />}
              {Number(inv.paidAmount) > creditUsed + refunded + 0.004 && <Line label="Refunded at the counter" value={inr(Number(inv.paidAmount) - creditUsed - refunded)} />}
              <Line label="Credit left" value={inr(inv.outstanding)} strong testId="credit-left" />
            </>}
            {issued && !credit && <>
              <Line label="Received" value={inr(Math.max(0, Number(inv.paidAmount) - creditUsed))} />
              {creditUsed > 0 && <Line label="Credit notes used" value={inr(creditUsed)} testId="invoice-credit-used" />}
              <Line label="Balance due" value={inr(inv.outstanding)} strong color={Number(inv.outstanding) > 0 ? undefined : '#16a34a'} />
            </>}
            {opening ? (
              <p className="pt-2 mt-1 text-xs" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}>Carried over as an opening balance — the GST on it was accounted for in your earlier books.</p>
            ) : <div className="pt-2 mt-1 space-y-1" style={{ borderTop: '1px solid var(--border)' }}>
              <Line label="Taxable value" value={inr(inv.taxableAmount)} />
              {inv.reverseCharge && <p className="text-xs pt-1" style={{ color: 'var(--text-muted)' }}>Reverse charge — your customer pays this GST to the government, so it isn't in the total:</p>}
              {/* the GST by rate, as the PDF prints it */}
              <div className="space-y-1" data-testid="invoice-gst-rows">
                {gstByRate((inv.lineItems ?? []).map(l => ({ taxable: l.taxableAmount, gstRate: l.gstRate, cgst: l.cgstAmount, sgst: l.sgstAmount, igst: l.igstAmount })),
                  { taxable: inv.taxableAmount, cgst: inv.cgstAmount, sgst: inv.sgstAmount, igst: inv.igstAmount },
                  Number(inv.igstAmount) > 0 || !!inv.interState, sgstName(inv.placeOfSupply), inr)
                  .map(r => <Line key={r.label} label={r.label} value={inr(r.amount)} strong={r.total} />)}
              </div>
              <Line label="Place of supply" value={inv.placeOfSupplyName ? `${inv.placeOfSupplyName} (${inv.placeOfSupply})` : '—'} />
            </div>}
          </div>

          <div className="card grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-4 text-sm" data-testid="invoice-addresses">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>Bill to</h3>
              <AddressText value={{ name: inv.customerName, ...(inv.billing ?? fromText(inv.billingAddress)), gstin: inv.customerGstin }} testId="bill-to-text" />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>Ship to</h3>
              {/* the goods go to the billing address: it is shown again here, as the PDF prints it */}
              <AddressText testId="ship-to-text" value={inv.shipSameAsBilling !== false && !inv.shipping
                ? { name: inv.customerName, ...(inv.billing ?? fromText(inv.billingAddress)), gstin: inv.customerGstin }
                : { name: inv.shipping?.name || inv.customerName, ...(inv.shipping ?? fromText(inv.shippingAddress)), gstin: inv.shipping?.gstin }} />
            </div>
          </div>

          {issued && inv.payUrl && linksLocked && (
            <div className="card space-y-2" data-testid="pay-link-locked">
              <h3 className="font-semibold text-sm">{credit ? 'Customer\'s view link' : 'Customer\'s view-and-pay link'}</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Sending invoices and links to customers comes with a plan. Once you choose one, you can send this {credit ? 'credit note\'s' : 'invoice\'s'}
                link: your customer opens it to see {credit ? 'the credit note' : 'the invoice and pay you by UPI or bank transfer'}.
              </p>
              <button type="button" className="btn-secondary h-8 text-xs" onClick={() => documentsAllowed()}>Why, and how to get it</button>
            </div>
          )}
          {issued && inv.payUrl && !linksLocked && (
            <div className="card space-y-3">
              <div>
                <h3 className="font-semibold text-sm">{credit ? 'Customer\'s view link' : 'Customer\'s view-and-pay link'}</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{credit
                  ? 'The customer sees this credit note. No login needed.'
                  : 'The customer sees this invoice and pays you by UPI or bank transfer. No login needed.'}</p>
              </div>
              <div className="flex gap-2">
                <input className="input h-9 text-xs font-mono" readOnly value={inv.payUrl} onFocus={e => e.target.select()} aria-label="Pay link" />
                <button className="btn-icon w-9 h-9" aria-label="Copy link" onClick={() => { navigator.clipboard?.writeText(inv.payUrl!); toast.success('Link copied') }}><Copy size={14} /></button>
                <a className="btn-icon w-9 h-9" aria-label="Open link" href={inv.payUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /></a>
              </div>
              <div className="flex gap-2 flex-wrap">
                {payable && can('INVOICE_SEND') && (
                  <button className="btn-secondary h-8 text-xs" disabled={remind.isPending} onClick={() => { if (documentsAllowed()) remind.mutate() }}><Bell size={13} />{remind.isPending ? 'Sending…' : 'Email a reminder now'}</button>
                )}
                {payable && can('INVOICE_SEND') && (
                  <button className="btn-secondary h-8 text-xs" disabled={rzp.isPending} onClick={() => { if (documentsAllowed()) rzp.mutate() }} title="Uses your own Razorpay account (Settings → Company → Payments)">
                    {rzp.isPending ? 'Creating…' : 'Card / net-banking link'}
                  </button>
                )}
              </div>
            </div>
          )}

          {issued && credit && (
            <div className="card" data-testid="credit-note-uses">
              <h3 className="font-semibold text-sm mb-2">Where the credit went</h3>
              {uses.length === 0 && payments.length === 0 && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Not used yet. Use it on one of {inv.customerName}'s invoices{settleWith.length === 0 ? ' (none has a balance due now)' : ''}, or record a refund if the money was paid back.</p>}
              <div className="space-y-2">
                {uses.map(u => <CreditUseRow key={u.id} use={u} other={{ id: u.invoiceId, number: u.invoiceNumber, what: 'Used on' }}
                                            canRemove={can('FINANCE_EDIT')} onRemove={() => setRemoving(u)} />)}
                {payments.map(p => (
                  <div key={p.id} className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--bg-surface)', opacity: p.voided ? 0.6 : 1 }} data-testid="credit-refund-row">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold" style={{ textDecoration: p.voided ? 'line-through' : 'none' }}>{inr(p.amount)}</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatDate(p.paymentDate)} · {PAYMENT_MODES.find(m => m.value === p.mode)?.label ?? p.mode}</span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Refunded to the customer{p.reference ? ` · ref ${p.reference}` : ''}</p>
                    {p.voided
                      ? <p className="text-xs mt-1" style={{ color: '#dc2626' }}>Voided{p.voidReason ? ` — ${p.voidReason}` : ''}</p>
                      : can('FINANCE_EDIT') && <button className="text-xs mt-1 underline" style={{ color: 'var(--text-muted)' }} onClick={() => setVoiding(p)}>Void</button>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {issued && PAYABLE.includes(inv.invoiceType) && (
            <div className="card">
              <h3 className="font-semibold text-sm mb-2">Payments</h3>
              {payments.length === 0 && uses.length === 0 && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No payments recorded yet.</p>}
              <div className="space-y-2">
                {uses.map(u => <CreditUseRow key={u.id} use={u} other={{ id: u.creditNoteId, number: u.creditNoteNumber, what: 'Credit note' }}
                                            canRemove={can('FINANCE_EDIT')} onRemove={() => setRemoving(u)} />)}
                {payments.map(p => (
                  <div key={p.id} className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--bg-surface)', opacity: p.voided ? 0.6 : 1 }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold" style={{ textDecoration: p.voided ? 'line-through' : 'none' }}>{inr(p.amount)}</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatDate(p.paymentDate)} · {PAYMENT_MODES.find(m => m.value === p.mode)?.label ?? p.mode}</span>
                    </div>
                    {Number(p.tdsAmount) > 0 && <p className="text-xs mt-0.5">+ TDS deducted {inr(p.tdsAmount)}</p>}
                    {p.reference && <p className="text-xs mt-0.5 font-mono truncate" style={{ color: 'var(--text-muted)' }}>Ref {p.reference}</p>}
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {p.source === 'BANK' ? 'Matched from bank statement' : p.source === 'RAZORPAY' ? 'Paid online (Razorpay)' : p.source === 'LEGACY' ? 'Marked as paid earlier' : p.source === 'POS' ? 'Paid at the counter' : 'Recorded by hand'}
                    </p>
                    {p.voided
                      ? <p className="text-xs mt-1" style={{ color: '#dc2626' }}>Voided{p.voidReason ? ` — ${p.voidReason}` : ''}</p>
                      : can('FINANCE_EDIT') && <button className="text-xs mt-1 underline" style={{ color: 'var(--text-muted)' }} onClick={() => setVoiding(p)}>Void</button>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card text-sm space-y-1.5">
            <h3 className="font-semibold text-sm mb-1">Activity</h3>
            {inv.sentAt && <p><Mail size={13} className="inline mr-1.5" />Sent {when(inv.sentAt)}</p>}
            {inv.viewedAt && <p>👁 Opened by the customer {when(inv.viewedAt)}</p>}
            {(inv.reminderCount ?? 0) > 0 && <p><Bell size={13} className="inline mr-1.5" />{inv.reminderCount} reminder{inv.reminderCount === 1 ? '' : 's'} sent{inv.lastReminderAt ? `, last ${when(inv.lastReminderAt)}` : ''}</p>}
            {active.length > 0 && <p>₹ {active.length} {credit ? 'refund' : 'payment'}{active.length === 1 ? '' : 's'} {credit ? 'paid' : 'received'}</p>}
            {!inv.sentAt && !inv.viewedAt && !inv.reminderCount && active.length === 0 && !stockNote && <p style={{ color: 'var(--text-muted)' }}>Nothing yet.</p>}
            {stockNote && <p><Package size={13} className="inline mr-1.5" aria-hidden /><Link href="/inventory/stock" className="underline">{stockNote}</Link></p>}
          </div>

          <RevisionList queryKey={['invoice-revisions', id, inv.revision ?? 0]} load={() => invoicingApi.revisions(id)} count={inv.revision ?? 0} />

          {inv.status !== 'CANCELLED' && active.length === 0 && usesStanding.length === 0 && canAny('INVOICE_DELETE', 'FINANCE_EDIT') && (
            <button className="btn-ghost h-9 text-sm w-full" style={{ color: '#dc2626' }} onClick={() => setModal('cancel')}><Ban size={14} />Cancel this {inv.invoiceType === 'TAX_INVOICE' || opening ? 'invoice' : 'document'}</button>
          )}
        </div>
      </div>

      {modal === 'send' && <SendModal inv={inv} onClose={() => { setModal(null); if (search.get('send')) router.replace(`/invoicing/${id}`) }} onDone={i => refresh(i)} />}
      {modal === 'pay' && <PaymentModal inv={inv} onClose={() => setModal(null)} onDone={() => refresh()} />}
      {modal === 'cancel' && <CancelModal inv={inv} onClose={() => setModal(null)} onDone={i => refresh(i)} />}
      {modal === 'number' && <ChangeNumberModal inv={inv} onClose={() => setModal(null)} onDone={i => refresh(i)} />}
      {voiding && <VoidModal payment={voiding} refund={credit} onClose={() => setVoiding(null)} onDone={() => refresh()} />}
      {modal === 'credit' && <UseCreditModal inv={inv} choices={settleWith} onClose={() => setModal(null)} onDone={() => refresh()} />}
      {modal === 'refund' && <RefundModal inv={inv} onClose={() => setModal(null)} onDone={() => refresh()} />}
      {removing && <RemoveCreditModal use={removing} onClose={() => setRemoving(null)} onDone={() => refresh()} />}
    </div>
  )
}

function Line({ label, value, strong, color, testId }: { label: string; value: string; strong?: boolean; color?: string; testId?: string }) {
  return (
    <div className="flex items-center justify-between gap-3" data-testid={testId}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span className={strong ? 'font-mono font-semibold' : 'font-mono'} style={{ color }}>{value}</span>
    </div>
  )
}

function SendModal({ inv, onClose, onDone }: { inv: Invoice; onClose: () => void; onDone: (i: Invoice) => void }) {
  const { data: customer } = useQuery({ queryKey: ['customer', inv.customerId], queryFn: () => crmApi.customers.get(inv.customerId) })
  const [form, setForm] = useState<SendInput>({ email: true, to: '', cc: '', message: '', whatsapp: false, phone: '' })
  const wa = usePlanFeature('WHATSAPP')                // a Growth feature: Starter sends by email
  useEffect(() => { if (customer) setForm(f => ({ ...f, to: f.to || customer.email || '', phone: f.phone || customer.phone || '' })) }, [customer])
  const send = useMutation({
    mutationFn: () => invoicingApi.send(inv.id, { ...form, whatsapp: form.whatsapp && wa.allowed }),
    onSuccess: r => {
      onDone(r.invoice)
      toast.success(r.emailed ? `Emailed to ${r.emailedTo}` : 'Sent')
      if (r.whatsappStatus?.startsWith('NOT_SENT')) toast.error(`WhatsApp: ${r.whatsappStatus.replace('NOT_SENT: ', '')}`)
      onClose()
    },
    onError: (e: any) => toast.error(errText(e, 'The invoice could not be sent')),
  })
  return (
    <Modal open onClose={onClose} title={inv.status === 'DRAFT' ? 'Issue and send' : 'Send to the customer'}
      subtitle={inv.status === 'DRAFT' ? 'Sending issues the invoice: it gets its number in your books and a view-and-pay link.' : undefined}>
      <div className="space-y-4">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.checked }))} />Email with the PDF attached</label>
        {form.email && (
          <div className="grid grid-cols-1 gap-3 pl-6">
            <div><label className="label label-required">To</label><input className="input h-10" type="email" value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))} placeholder="accounts@customer.com" /></div>
            <div><label className="label">Cc</label><input className="input h-10" value={form.cc} onChange={e => setForm(f => ({ ...f, cc: e.target.value }))} placeholder="Separate several with commas" /></div>
            <div><label className="label">Message</label><textarea className="input" rows={3} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Leave empty for the standard message (amount, due date and how to pay)." /></div>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.whatsapp && wa.allowed} disabled={!wa.allowed} onChange={e => setForm(f => ({ ...f, whatsapp: e.target.checked }))} />WhatsApp message</label>
        {!wa.allowed && (
          <p className="pl-6 text-xs" style={{ color: 'var(--text-muted)' }} data-testid="send-whatsapp-plan">
            WhatsApp sending is on the Growth plan. <Link href="/settings/subscription" className="underline">See the plans</Link>
          </p>
        )}
        {form.whatsapp && wa.allowed && (
          <div className="pl-6"><label className="label">WhatsApp number</label><input className="input h-10" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="98765 43210" /></div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          <button className="btn-primary h-10" disabled={send.isPending || (!form.email && !(form.whatsapp && wa.allowed)) || (form.email && !form.to)} onClick={() => send.mutate()}>
            <Send size={15} />{send.isPending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function PaymentModal({ inv, onClose, onDone }: { inv: Invoice; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState<PaymentInput>({ amount: String(inv.outstanding), tdsAmount: '', paymentDate: todayIST(), mode: 'UPI', reference: '', notes: '' })
  const tds = Number(form.tdsAmount || 0), amount = Number(form.amount || 0)
  const left = Math.round((Number(inv.outstanding) - amount - tds) * 100) / 100
  const save = useMutation({
    mutationFn: () => invoicingApi.recordPayment(inv.id, { ...form, tdsAmount: form.tdsAmount || 0 }),
    onSuccess: () => { onDone(); toast.success('Payment recorded'); onClose() },
    onError: (e: any) => toast.error(errText(e, 'The payment could not be recorded')),
  })
  const tdsAt = (pct: number) => {
    const t = Math.round(Number(inv.taxableAmount) * pct / 100)        // TDS is rounded to the rupee (Section 288B)
    setForm(f => ({ ...f, tdsAmount: String(t), amount: String(Math.round((Number(inv.outstanding) - t) * 100) / 100) }))
  }
  return (
    <Modal open onClose={onClose} title="Record a payment" subtitle={`${inv.invoiceNumber} · balance due ${inr(inv.outstanding)}`}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label label-required">Amount received (₹)</label><input className="input h-10 text-right" inputMode="decimal" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} /></div>
          <div><label className="label label-required">Date received</label><input className="input h-10" type="date" max={todayIST()} value={form.paymentDate} onChange={e => setForm(f => ({ ...f, paymentDate: e.target.value }))} /></div>
          <div><label className="label">How</label>
            <select className="input h-10" value={form.mode} onChange={e => setForm(f => ({ ...f, mode: e.target.value }))}>
              {PAYMENT_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select></div>
          <div><label className="label">UTR / cheque / UPI ref.</label><input className="input h-10 font-mono" value={form.reference} maxLength={100} onChange={e => setForm(f => ({ ...f, reference: e.target.value }))} /></div>
        </div>
        <div>
          <label className="label">TDS deducted by the customer (₹)</label>
          <div className="flex gap-2 items-center flex-wrap">
            <input className="input h-10 w-36 text-right" inputMode="decimal" value={form.tdsAmount} placeholder="0" onChange={e => setForm(f => ({ ...f, tdsAmount: e.target.value }))} />
            {[1, 2, 10].map(p => <button key={p} type="button" className="btn-secondary h-8 text-xs" onClick={() => tdsAt(p)}>{p}% of taxable</button>)}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Tax the customer kept under Section 194C/194J etc. It settles the invoice and is booked as TDS receivable — check Form 26AS.</p>
        </div>
        <div><label className="label">Note</label><input className="input h-10" value={form.notes} maxLength={1000} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
        <p className="text-sm" style={{ color: left < 0 ? '#dc2626' : 'var(--text-secondary)' }}>
          {left < 0 ? `That is ${inr(-left)} more than the balance due.` : left === 0 ? 'This settles the invoice in full.' : `${inr(left)} will still be due.`}
        </p>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          <button className="btn-primary h-10" disabled={save.isPending || left < 0 || amount + tds <= 0 || !form.paymentDate} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Record payment'}</button>
        </div>
      </div>
    </Modal>
  )
}

function VoidModal({ payment, refund, onClose, onDone }: { payment: InvoicePaymentRecord; refund?: boolean; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const go = useMutation({
    mutationFn: () => invoicingApi.voidPayment(payment.id, reason),
    onSuccess: () => { onDone(); toast.success(refund ? 'Refund voided' : 'Payment voided'); onClose() },
    onError: (e: any) => toast.error(errText(e, refund ? 'The refund could not be voided' : 'The payment could not be voided')),
  })
  return (
    <Modal open onClose={onClose} title={refund ? 'Void this refund?' : 'Void this payment?'} subtitle={`${inr(payment.amount)} on ${formatDate(payment.paymentDate)}`} size="sm">
      <div className="space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{refund
          ? 'The refund stays on record, marked void, and its entry in the books is reversed. The credit is left to use again.'
          : 'The payment stays on record, marked void, and its entry in the books is reversed. The invoice\'s balance goes back up.'}</p>
        <div><label className="label label-required">Reason</label><input className="input h-10" value={reason} maxLength={500} onChange={e => setReason(e.target.value)} placeholder="e.g. Recorded twice" /></div>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary h-10" onClick={onClose}>Keep it</button>
          <button className="btn-danger h-10" disabled={!reason.trim() || go.isPending} onClick={() => go.mutate()}>{go.isPending ? 'Voiding…' : refund ? 'Void refund' : 'Void payment'}</button>
        </div>
      </div>
    </Modal>
  )
}

/** A credit note used on an invoice — shown on both: on the invoice, which credit note; on the credit note, which invoice. */
function CreditUseRow({ use, other, canRemove, onRemove }: { use: CreditUse; other: { id: string; number: string; what: string }; canRemove: boolean; onRemove: () => void }) {
  return (
    <div className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--bg-surface)', opacity: use.voided ? 0.6 : 1 }} data-testid="credit-use" data-voided={use.voided}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono font-semibold" style={{ textDecoration: use.voided ? 'line-through' : 'none' }}>{inr(use.amount)}</span>
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatDate(use.date)}</span>
      </div>
      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{other.what} <Link href={`/invoicing/${other.id}`} className="underline font-mono">{other.number}</Link> — no money moved</p>
      {use.voided
        ? <p className="text-xs mt-1" style={{ color: '#dc2626' }}>Removed{use.voidReason ? ` — ${use.voidReason}` : ''}</p>
        : canRemove && <button className="text-xs mt-1 underline" style={{ color: 'var(--text-muted)' }} onClick={onRemove} data-testid="credit-remove">Remove</button>}
    </div>
  )
}

/**
 * Settles an invoice with a credit note of the same customer — from the invoice (choose the credit note) or from the
 * credit note (choose the invoice). By default all the credit left, at most the balance due.
 */
function UseCreditModal({ inv, choices, onClose, onDone }: { inv: Invoice; choices: CreditDoc[]; onClose: () => void; onDone: () => void }) {
  const fromNote = inv.invoiceType === 'CREDIT_NOTE'
  const [pick, setPick] = useState(choices[0]?.id ?? '')
  const chosen = choices.find(c => c.id === pick)
  const most = chosen ? Math.min(Number(chosen.left), Number(inv.outstanding)) : 0
  const [amount, setAmount] = useState(String(most))
  const [date, setDate] = useState(todayIST())
  useEffect(() => { setAmount(String(most)) }, [pick]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = Number(amount || 0)
  const save = useMutation({
    mutationFn: () => fromNote
      ? invoicingApi.useCredit(pick, { creditNoteId: inv.id, amount: n, date })
      : invoicingApi.useCredit(inv.id, { creditNoteId: pick, amount: n, date }),
    onSuccess: u => { onDone(); toast.success(`${u.creditNoteNumber} used on ${u.invoiceNumber}`); onClose() },
    onError: (e: any) => toast.error(errText(e, 'The credit note could not be used')),
  })
  return (
    <Modal open onClose={onClose} title={fromNote ? 'Use the credit on an invoice' : 'Use a credit note'}
      subtitle={fromNote ? `${inv.invoiceNumber} · credit left ${inr(inv.outstanding)}` : `${inv.invoiceNumber} · balance due ${inr(inv.outstanding)}`}>
      <div className="space-y-4">
        <div>
          <label className="label label-required">{fromNote ? `${inv.customerName}'s invoice` : `${inv.customerName}'s credit note`}</label>
          <select className="input h-10" value={pick} onChange={e => setPick(e.target.value)} data-testid="credit-pick">
            {choices.map(c => <option key={c.id} value={c.id}>{c.number} · {formatDate(c.date)} · {fromNote ? 'due' : 'left'} {inr(c.left)}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label label-required">Amount (₹)</label>
            <input className="input h-10 text-right" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} data-testid="credit-amount" /></div>
          <div><label className="label label-required">Date</label>
            <input className="input h-10" type="date" max={todayIST()} value={date} onChange={e => setDate(e.target.value)} data-testid="credit-date" /></div>
        </div>
        <p className="text-sm" style={{ color: n > most + 0.004 ? '#dc2626' : 'var(--text-secondary)' }}>
          {n > most + 0.004 ? `At most ${inr(most)} — what is left on the credit note or due on the invoice, whichever is less.`
            : 'No money moves and nothing is posted: the credit note already took the sale back in your books. The invoice\'s balance and reminders follow.'}
        </p>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          <button className="btn-primary h-10" disabled={save.isPending || !pick || n <= 0 || n > most + 0.004 || !date} onClick={() => save.mutate()} data-testid="credit-save">
            {save.isPending ? 'Saving…' : 'Use credit note'}</button>
        </div>
      </div>
    </Modal>
  )
}

/** Money paid back to the customer on a credit note: posted to the books (Dr Sundry Debtors, Cr Bank or Cash in Hand). */
function RefundModal({ inv, onClose, onDone }: { inv: Invoice; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState<PaymentInput>({ amount: String(inv.outstanding), paymentDate: todayIST(), mode: 'NEFT', reference: '', notes: '' })
  const amount = Number(form.amount || 0), left = Math.round((Number(inv.outstanding) - amount) * 100) / 100
  const save = useMutation({
    mutationFn: () => invoicingApi.refund(inv.id, form),
    onSuccess: () => { onDone(); toast.success('Refund recorded'); onClose() },
    onError: (e: any) => toast.error(errText(e, 'The refund could not be recorded')),
  })
  return (
    <Modal open onClose={onClose} title="Record a refund" subtitle={`${inv.invoiceNumber} · credit left ${inr(inv.outstanding)}`}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label label-required">Amount paid back (₹)</label><input className="input h-10 text-right" inputMode="decimal" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} data-testid="refund-amount" /></div>
          <div><label className="label label-required">Date paid</label><input className="input h-10" type="date" max={todayIST()} value={form.paymentDate} onChange={e => setForm(f => ({ ...f, paymentDate: e.target.value }))} /></div>
          <div><label className="label">How</label>
            <select className="input h-10" value={form.mode} onChange={e => setForm(f => ({ ...f, mode: e.target.value }))} data-testid="refund-mode">
              {PAYMENT_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select></div>
          <div><label className="label">UTR / cheque / UPI ref.</label><input className="input h-10 font-mono" value={form.reference} maxLength={100} onChange={e => setForm(f => ({ ...f, reference: e.target.value }))} /></div>
        </div>
        <p className="text-sm" style={{ color: left < 0 ? '#dc2626' : 'var(--text-secondary)' }}>
          {left < 0 ? `That is ${inr(-left)} more than the credit left.` : `Posted to your books: Sundry Debtors against ${form.mode === 'CASH' ? 'Cash in Hand' : 'Bank'}. ${left === 0 ? 'The credit note is then used in full.' : `${inr(left)} of credit stays to use.`}`}
        </p>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          <button className="btn-primary h-10" disabled={save.isPending || left < 0 || amount <= 0 || !form.paymentDate} onClick={() => save.mutate()} data-testid="refund-save">{save.isPending ? 'Saving…' : 'Record refund'}</button>
        </div>
      </div>
    </Modal>
  )
}

function RemoveCreditModal({ use, onClose, onDone }: { use: CreditUse; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const go = useMutation({
    mutationFn: () => invoicingApi.voidCreditUse(use.id, reason),
    onSuccess: () => { onDone(); toast.success(`${use.creditNoteNumber} removed from ${use.invoiceNumber}`); onClose() },
    onError: (e: any) => toast.error(errText(e, 'The credit note could not be removed')),
  })
  return (
    <Modal open onClose={onClose} title="Remove the credit note from the invoice?" subtitle={`${use.creditNoteNumber} · ${inr(use.amount)} on ${use.invoiceNumber}`} size="sm">
      <div className="space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>It stays on record, marked removed. The invoice's balance goes back up, and the credit is left to use again.</p>
        <div><label className="label label-required">Reason</label><input className="input h-10" value={reason} maxLength={500} onChange={e => setReason(e.target.value)} placeholder="e.g. Used on the wrong invoice" data-testid="credit-remove-reason" /></div>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary h-10" onClick={onClose}>Keep it</button>
          <button className="btn-danger h-10" disabled={!reason.trim() || go.isPending} onClick={() => go.mutate()} data-testid="credit-remove-save">{go.isPending ? 'Removing…' : 'Remove'}</button>
        </div>
      </div>
    </Modal>
  )
}

function CancelModal({ inv, onClose, onDone }: { inv: Invoice; onClose: () => void; onDone: (i: Invoice) => void }) {
  const [reason, setReason] = useState('')
  const go = useMutation({
    mutationFn: () => invoicingApi.cancel(inv.id, reason),
    onSuccess: i => { onDone(i); toast.success(`${i.invoiceNumber} cancelled`); onClose() },
    onError: (e: any) => toast.error(errText(e, 'The invoice could not be cancelled')),
  })
  return (
    <Modal open onClose={onClose} title={`Cancel ${inv.invoiceNumber}?`} size="sm">
      <div className="space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {inv.status === 'DRAFT' ? 'The draft is kept, marked cancelled.'
            : inv.invoiceType === 'OPENING_BALANCE' ? 'The invoice is kept, marked cancelled, and its opening balance is taken out of your books (import it again if the amount was wrong).'
            : `The ${inv.invoiceType === 'TAX_INVOICE' ? 'invoice' : 'document'} is kept, marked cancelled, and ${inv.invoiceType === 'CREDIT_NOTE' ? 'the credit is' : 'the sale is'} reversed in your books${inv.movesStock && (inv.lineItems ?? []).some(l => l.itemId) ? (inv.invoiceType === 'CREDIT_NOTE' ? ' (and the returned items come out of stock again)' : ' (and its items go back into stock)') : ''}. If it was reported in GSTR-1 already, issue a ${inv.invoiceType === 'CREDIT_NOTE' ? 'debit' : 'credit'} note instead.`}
        </p>
        <div><label className="label label-required">Reason</label><input className="input h-10" value={reason} maxLength={500} onChange={e => setReason(e.target.value)} placeholder="e.g. Order cancelled by the customer" /></div>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary h-10" onClick={onClose}>Keep it</button>
          <button className="btn-danger h-10" disabled={!reason.trim() || go.isPending} onClick={() => go.mutate()}>{go.isPending ? 'Cancelling…' : 'Cancel invoice'}</button>
        </div>
      </div>
    </Modal>
  )
}

/** Another number for the document, and why: the books and stock movements follow; the change is kept in the audit log. */
function ChangeNumberModal({ inv, onClose, onDone }: { inv: Invoice; onClose: () => void; onDone: (i: Invoice) => void }) {
  const [number, setNumber] = useState(inv.invoiceNumber)
  const [reason, setReason] = useState('')
  const typed = number.trim()
  const opening = inv.invoiceType === 'OPENING_BALANCE'
  const bad = typed === inv.invoiceNumber ? null : opening ? (typed ? null : 'Enter the invoice number.') : numberProblem(typed)
  const otherYear = !opening && inv.financialYear ? otherYearIn(typed, inv.financialYear) : null
  const go = useMutation({
    mutationFn: () => invoicingApi.changeNumber(inv.id, typed, reason.trim()),
    onSuccess: i => { onDone(i); toast.success(`Number changed to ${i.invoiceNumber}`); onClose() },
    onError: (e: any) => toast.error(errText(e, 'The number could not be changed')),
  })
  const issued = inv.status !== 'DRAFT'
  return (
    <Modal open onClose={onClose} title={`Change the number of ${inv.invoiceNumber}`} size="sm">
      <div className="space-y-3" data-testid="change-number">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {issued
            ? 'For keeping your serial numbers in order. The entries in your books and the stock movements for it show the new number; the change and its reason go in the audit log.'
            : 'The draft takes this number instead.'}
        </p>
        <div>
          <label className="label label-required" htmlFor="change-number-value">New number</label>
          <input id="change-number-value" className="input h-10 font-mono" maxLength={30} value={number} onChange={e => setNumber(e.target.value.replace(/\s/g, ''))} />
          {bad && <p className="text-xs mt-1" role="alert" style={{ color: '#b45309' }}>{bad}</p>}
          {!bad && otherYear && <p className="text-xs mt-1" style={{ color: '#b45309' }}>This number names {otherYear}, but the document is in {inv.financialYear}.</p>}
        </div>
        <div>
          <label className="label label-required" htmlFor="change-number-reason">Why</label>
          <input id="change-number-reason" className="input h-10" maxLength={300} value={reason} onChange={e => setReason(e.target.value)}
            placeholder="e.g. Continuing our earlier bill book's numbers" />
        </div>
        {issued && inv.sentAt && (
          <Notice tone="amber">It was sent on {when(inv.sentAt)}: send your customer the corrected copy. An e-way bill made for the old number stays with that number.</Notice>
        )}
        <div className="flex justify-end gap-2">
          <button className="btn-secondary h-10" onClick={onClose}>Keep it</button>
          <button className="btn-primary h-10" data-testid="change-number-save"
            disabled={!typed || typed === inv.invoiceNumber || !!bad || reason.trim().length < 3 || go.isPending} onClick={() => go.mutate()}>
            {go.isPending ? 'Changing…' : 'Change number'}</button>
        </div>
      </div>
    </Modal>
  )
}

export default function InvoiceDetailPage() {
  return <Suspense fallback={<SkeletonCard lines={8} />}><InvoiceDetail /></Suspense>
}
